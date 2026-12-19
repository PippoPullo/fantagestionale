import { NextResponse } from "next/server";
import { clientAdmin } from "@/lib/admin";
import { utenteCorrente } from "@/lib/sessione";
import { inviaPosta, postaAttiva } from "@/lib/posta";

// Dopo un'operazione di mercato il sito chiama questa pagina con il numero dell'operazione.
// Il server rilegge l'operazione dal database (non si fida di quello che arriva dal browser),
// decide chi avvisare in base al suo stato e manda la mail una volta sola.
export async function POST(req: Request) {
  const { profilo } = await utenteCorrente();
  if (!profilo) return NextResponse.json({ ok: false, errore: "Non collegato" }, { status: 401 });
  if (!postaAttiva()) return NextResponse.json({ ok: true, inviata: false, motivo: "posta non configurata" });
  const admin = clientAdmin();
  if (!admin) return NextResponse.json({ ok: false }, { status: 500 });

  const { op } = (await req.json().catch(() => ({}))) as { op?: number };
  if (!op) return NextResponse.json({ ok: false }, { status: 400 });
  const { data: o } = await admin.from("operazioni").select("*").eq("id", op).maybeSingle();
  if (!o || (o.tipo !== "scambio" && o.tipo !== "prestito")) return NextResponse.json({ ok: true, inviata: false });

  // una volta sola per operazione + stato
  const { error: doppio } = await admin.from("notifiche_inviate").insert({ operazione_id: op, stato: o.stato });
  if (doppio) return NextResponse.json({ ok: true, inviata: false, motivo: "già inviata" });

  const [{ data: sq }, { data: inv }] = await Promise.all([
    admin.from("squadre").select("id, nome"),
    admin.from("inviti").select("email, squadra_id, ruolo"),
  ]);
  const nome = Object.fromEntries((sq ?? []).map((s) => [s.id, s.nome])) as Record<number, string>;
  const di = (ids: number[]) => (inv ?? []).filter((i) => ids.includes(i.squadra_id)).map((i) => i.email as string);
  const d = o.dettagli as Record<string, unknown>;
  const lista = (x: unknown) => (Array.isArray(x) && x.length ? (x as string[]).join(", ") : "nessun giocatore");
  const cong = Number(d.conguaglio ?? 0), rate = Number(d.rate ?? 1);
  const crediti = cong ? `\nConguaglio: ${Math.abs(cong)} crediti pagati da ${cong > 0 ? nome[o.da_squadra_id] : nome[o.a_squadra_id]}${rate > 1 ? ` in ${rate} rate` : ""}.` : "";
  const prestito = o.tipo === "prestito";
  const riepilogo = prestito
    ? `${nome[o.da_squadra_id]} presta ${String(d.giocatore)} a ${nome[o.a_squadra_id]} fino al 30/6/${Number(d.fino) + 1}, con il ${String(d.percentuale)}% dello stipendio a carico di chi lo riceve${d.riscatto !== null && d.riscatto !== undefined ? ` e obbligo di riscatto a ${String(d.riscatto)}` : ""}.`
    : `${nome[o.da_squadra_id]} dà: ${lista(d.giocatori_da)}\n${nome[o.a_squadra_id]} dà: ${lista(d.giocatori_a)}${crediti}`;
  const cosa = prestito ? "prestito" : "scambio";

  let a: string[] = [], oggetto = "", testo = "";
  switch (o.stato) {
    case "proposta":
      a = di([o.a_squadra_id]);
      oggetto = `🔁 Proposta di ${cosa} da ${nome[o.da_squadra_id]}`;
      testo = `${nome[o.da_squadra_id]} ti propone un ${cosa}:\n\n${riepilogo}${d.nota ? `\n\nNota: “${String(d.nota)}”` : ""}\n\nPuoi accettare o rifiutare nella pagina Mercato.`;
      break;
    case "in_votazione":
      a = [...new Set([...(inv ?? []).filter((i) => ![o.da_squadra_id, o.a_squadra_id].includes(i.squadra_id) || i.ruolo === "admin").map((i) => i.email as string)])];
      oggetto = `🗳️ Scambio da votare: ${nome[o.da_squadra_id]} – ${nome[o.a_squadra_id]}`;
      testo = `Lo scambio è stato accettato ma la differenza di valore è ${String(d.differenza)} (oltre 10): serve il voto degli altri partecipanti.\n\n${riepilogo}\n\nVotate nel gruppo; poi l'admin registra l'esito.`;
      break;
    case "eseguita":
      a = di([o.da_squadra_id, o.a_squadra_id]);
      oggetto = `✅ ${prestito ? "Prestito" : "Scambio"} fatto: ${nome[o.da_squadra_id]} – ${nome[o.a_squadra_id]}`;
      testo = `${prestito ? "Il prestito è attivo" : "Lo scambio è stato eseguito"}:\n\n${riepilogo}`;
      break;
    case "rifiutata":
      a = di([o.da_squadra_id]);
      oggetto = `❌ ${prestito ? "Prestito" : "Scambio"} rifiutato da ${nome[o.a_squadra_id]}`;
      testo = `${d.esito === "respinto" ? "Il voto ha respinto lo scambio" : `${nome[o.a_squadra_id]} ha rifiutato la proposta`}:\n\n${riepilogo}`;
      break;
    case "ritirata":
      a = di([o.a_squadra_id]);
      oggetto = `↩️ ${nome[o.da_squadra_id]} ha ritirato la proposta di ${cosa}`;
      testo = `La proposta è stata ritirata:\n\n${riepilogo}`;
      break;
  }
  try {
    const inviata = await inviaPosta(a, oggetto, testo);
    await admin.from("notifiche_inviate").update({ destinatari: a.length }).eq("operazione_id", op).eq("stato", o.stato);
    return NextResponse.json({ ok: true, inviata });
  } catch (e) {
    await admin.from("notifiche_inviate").delete().eq("operazione_id", op).eq("stato", o.stato);
    return NextResponse.json({ ok: false, errore: String(e) }, { status: 500 });
  }
}
