import Link from "next/link";
import { Suspense } from "react";
import { Caricamento, Scheda } from "@/components/ui";
import { contratti, operazioni, squadre } from "@/lib/dati";
import { utenteCorrente } from "@/lib/sessione";
import type { Operazione } from "@/lib/tipi";
import ProponiScambio from "./ProponiScambio";
import AzioniOperazione from "./AzioniOperazione";

export const metadata = { title: "Mercato" };

const STATI: Record<string, string> = {
  proposta: "in attesa di risposta", in_votazione: "in votazione", eseguita: "eseguito", rifiutata: "rifiutato", ritirata: "ritirato", accettata: "accettato",
};

function Descrizione({ o, nome }: { o: Operazione; nome: Record<number, string> }) {
  const d = o.dettagli as Record<string, unknown>;
  const elenco = (x: unknown) => (Array.isArray(x) && x.length ? (x as string[]).join(", ") : "nessuno");
  if (o.tipo === "scambio") {
    const cong = Number(d.conguaglio ?? 0);
    return (
      <div className="text-sm">
        <p><b>{nome[o.da_squadra_id ?? 0]}</b> → <b>{nome[o.a_squadra_id ?? 0]}</b></p>
        <p className="text-slate-300">Dà: {elenco(d.giocatori_da)}{cong > 0 ? ` + ${cong} crediti` : ""}</p>
        <p className="text-slate-300">Chiede: {elenco(d.giocatori_a)}{cong < 0 ? ` + ${-cong} crediti` : ""}</p>
        <p className="text-xs text-slate-500">Differenza di valore {String(d.differenza ?? "–")}{cong !== 0 && Number(d.rate ?? 1) > 1 ? ` · conguaglio in ${String(d.rate)} rate` : ""}{d.nota ? ` · “${String(d.nota)}”` : ""}</p>
      </div>
    );
  }
  if (o.tipo === "rinnovo") return <p className="text-sm"><b>{nome[o.da_squadra_id ?? 0]}</b> rinnova {String(d.giocatore)}: {String(d.anni)} anni a {String(d.stipendio)} (bonus {String(d.bonus)})</p>;
  if (o.tipo === "svincolo") return <p className="text-sm"><b>{nome[o.da_squadra_id ?? 0]}</b> svincola {String(d.giocatore)} (paga {String(d.costo)})</p>;
  if (o.tipo === "prestito") {
    const sq = (x: number | null) => nome[x ?? 0];
    return (
      <div className="text-sm">
        <p><b>{sq(o.da_squadra_id)}</b> presta <b>{String(d.giocatore)}</b> a <b>{sq(o.a_squadra_id)}</b></p>
        <p className="text-xs text-slate-400">Fino al 30/6/{Number(d.fino) + 1} · {String(d.percentuale)}% dello stipendio ({String(d.stipendio)}) a chi lo riceve{d.riscatto !== null && d.riscatto !== undefined ? ` · obbligo di riscatto a ${String(d.riscatto)}` : ""}</p>
      </div>
    );
  }
  if (o.tipo === "estero") {
    const t = String(d.tipo);
    const txt = t === "estero" ? `cede all'estero ${String(d.giocatore)} (+${String(d.importo)})` : t === "prestito_chiudi" ? `chiude il contratto di ${String(d.giocatore)}, in prestito fuori dalla Serie A (+${String(d.importo)})` : t === "prestito_tieni" ? `tiene ${String(d.giocatore)}, in prestito fuori dalla Serie A` : `riaccoglie ${String(d.giocatore)} dal prestito fuori dalla Serie A`;
    return <p className="text-sm"><b>{nome[o.da_squadra_id ?? 0]}</b> {txt}</p>;
  }
  if (o.tipo === "stadio") return <p className="text-sm"><b>{nome[o.a_squadra_id ?? 0]}</b> porta lo stadio da {String(d.da)} a {String(d.a)} (paga {String(d.costo)})</p>;
  if (o.tipo === "acquisto") return <p className="text-sm"><b>{nome[o.a_squadra_id ?? 0]}</b> compra all&apos;asta {String(d.giocatore)} a {String(d.prezzo)} ({String(d.anni)} anni, stipendio {String(d.stipendio)})</p>;
  if (o.tipo === "u21") return d.contratto
    ? <p className="text-sm"><b>{nome[o.da_squadra_id ?? 0]}</b> mette sotto contratto l&apos;U21 promosso {String(d.giocatore)}: {String(d.anni)} anni a {String(d.stipendio)}</p>
    : <p className="text-sm"><b>{nome[o.a_squadra_id ?? 0]}</b> prende all&apos;asta U21 {String(d.giocatore)} a {String(d.prezzo)}</p>;
  return <p className="text-sm">{o.tipo}</p>;
}

async function Contenuto({ searchParams }: { searchParams: Promise<{ chiedi?: string }> }) {
  const [{ chiedi }, sq, ctt, ops, { profilo }] = await Promise.all([searchParams, squadre(), contratti(), operazioni(), utenteCorrente()]);
  const nome = Object.fromEntries(sq.map((s) => [s.id, s.nome])) as Record<number, string>;
  const mia = profilo?.squadra_id ?? null;
  const admin = profilo?.ruolo === "admin";
  const aperte = ops.filter((o) => (o.tipo === "scambio" || o.tipo === "prestito") && (o.stato === "proposta" || o.stato === "in_votazione"));
  const storico = ops.filter((o) => !aperte.includes(o)).slice(0, 30);
  const righe = ctt.filter((c) => !c.in_prestito_a).map((c) => ({
    id: c.id, nome: c.nome, ruoli: c.ruoli, quotazione: c.quotazione, stipendio: c.stipendio, anni: c.anni_residui, squadra_id: c.squadra_id,
  }));

  return (
    <>
      <Scheda titolo={`🔁 Proposte aperte (${aperte.length})`}>
        {aperte.length ? (
          <ul className="divide-y divide-slate-800">
            {aperte.map((o) => (
              <li key={o.id} className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <Descrizione o={o} nome={nome} />
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${o.stato === "in_votazione" ? "bg-amber-900 text-amber-200" : "bg-slate-800 text-slate-300"}`}>{STATI[o.stato]}</span>
                </div>
                {o.stato === "proposta" && mia === o.a_squadra_id && <AzioniOperazione id={o.id} ruolo="ricevente" tipo={o.tipo === "prestito" ? "prestito" : "scambio"} />}
                {mia === o.da_squadra_id && (o.stato === "proposta" || o.tipo === "scambio") && <AzioniOperazione id={o.id} ruolo="proponente" tipo={o.tipo === "prestito" ? "prestito" : "scambio"} />}
                {o.stato === "in_votazione" && admin && <AzioniOperazione id={o.id} ruolo="admin_voto" />}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-400">Nessuna proposta in corso.</p>}
      </Scheda>

      <Link href="/simulatore" className="block rounded-xl bg-slate-800 px-4 py-3 text-center text-sm text-sky-300">🧮 Prima di proporre: prova i conti nel simulatore “cosa succede se”</Link>

      <Scheda titolo="➕ Nuova proposta di scambio">
        {mia ? (
          <ProponiScambio mia={mia} squadre={sq.map((s) => ({ id: s.id, nome: s.nome }))} contratti={righe} chiedi={chiedi ? Number(chiedi) : undefined} />
        ) : (
          <p className="text-sm text-slate-400">Per proporre scambi devi <Link href="/accedi" className="text-sky-300 underline">entrare</Link> come allenatore.</p>
        )}
        <p className="mt-3 text-xs text-slate-500">Valido da solo se la differenza di valore (quotazioni attuali + conguaglio) è al massimo 10; oltre, decide la maggioranza degli altri. Il conguaglio si può pagare in 2, 4 o 6 rate alle date delle tranche. I prestiti si propongono dalla scheda del giocatore. Bloccati: chi ha la cassa negativa non può ricevere giocatori, e nessuno può superare 55 anni di contratto. Rinnovi e svincoli si fanno dalla scheda del giocatore.</p>
      </Scheda>

      <Scheda titolo="🗂️ Storico">
        {storico.length ? (
          <ul className="divide-y divide-slate-800">
            {storico.map((o) => (
              <li key={o.id} className="flex items-start justify-between gap-2 py-2">
                <Descrizione o={o} nome={nome} />
                <span className="shrink-0 text-right text-[11px] text-slate-500">{STATI[o.stato] ?? o.stato}<br />{new Date(o.creato_il).toLocaleDateString("it-IT", { day: "2-digit", month: "short" })}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-400">Ancora nessuna operazione.</p>}
      </Scheda>
    </>
  );
}

export default function Mercato({ searchParams }: { searchParams: Promise<{ chiedi?: string }> }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-24 pt-5">
      <h1 className="text-2xl font-bold">🔁 Mercato</h1>
      <Suspense fallback={<Caricamento />}><Contenuto searchParams={searchParams} /></Suspense>
    </main>
  );
}
