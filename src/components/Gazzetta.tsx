import Link from "next/link";
import { contratti, operazioni, partite, presidenti, squadre, stagioneAttiva } from "@/lib/dati";
import { generaGiornale, giornateGiocate } from "@/lib/gazzetta";
import type { Operazione } from "@/lib/tipi";

// testo "ufficiale" (vero) delle ultime operazioni eseguite
function comunicato(o: Operazione, nome: Record<number, string>): string | null {
  const d = o.dettagli as Record<string, unknown>;
  const da = nome[o.da_squadra_id ?? 0], a = nome[o.a_squadra_id ?? 0];
  const lista = (x: unknown) => (Array.isArray(x) ? (x as string[]).join(", ") : "");
  switch (o.tipo) {
    case "scambio": return `🔁 ${da} e ${a}: ${lista(d.giocatori_da) || "crediti"} ⇄ ${lista(d.giocatori_a) || "crediti"}`;
    case "acquisto": return `🔨 ${a} si aggiudica ${String(d.giocatore)} all'asta per ${String(d.prezzo)}`;
    case "u21": return `🐣 ${a} prende l'Under 21 ${String(d.giocatore)} per ${String(d.prezzo)}`;
    case "rinnovo": return `✍️ ${da} rinnova ${String(d.giocatore)} per ${String(d.anni)} anni`;
    case "svincolo": return `👋 ${da} svincola ${String(d.giocatore)}`;
    default: return null;
  }
}

export default async function Gazzetta({ giornata, compatta = false }: { giornata?: number; compatta?: boolean }) {
  const [sq, pt, pres, ctt, ops, st] = await Promise.all([squadre(), partite(), presidenti(), contratti(), operazioni(30), stagioneAttiva()]);
  const giocate = giornateGiocate(pt);
  if (!giocate.length) return null;
  const g = giornata && giocate.includes(giornata) ? giornata : giocate[giocate.length - 1];
  const nomePres = new Map(pres.map((p) => [Number(p.squadra_id), p.nomi]));
  const nome = Object.fromEntries(sq.map((s) => [s.id, s.nome])) as Record<number, string>;
  const ufficiale = ops.filter((o) => o.stato === "eseguita").map((o) => comunicato(o, nome)).filter((x): x is string => !!x).slice(0, 5);
  const gz = generaGiornale(
    sq.map((s) => ({ id: s.id, nome: s.nome, presidente: nomePres.get(s.id) ?? "" })),
    pt, g, st?.id ?? 0,
    ctt.filter((c) => !c.in_prestito_a).map((c) => ({ nome: c.nome, squadra_id: c.squadra_id, quotazione: c.quotazione })),
    ufficiale,
  );
  const p = gz.principale;

  return (
    <section className="overflow-hidden rounded-2xl bg-[#f4ecd8] text-slate-900 ring-1 ring-amber-900/30">
      <header className="border-b-2 border-slate-900 px-4 pb-2 pt-3 text-center">
        <p className="font-serif text-2xl font-black italic tracking-tight">Il Gazzetta del Bruco</p>
        <p className="text-[11px] uppercase tracking-widest text-slate-600">{g}ª giornata · edizione straordinaria · notizie quasi vere</p>
      </header>
      <div className="space-y-3 px-4 py-3">
        {p && (
          <article>
            {p.etichetta && <p className="text-[11px] font-bold text-rose-700">{p.etichetta}</p>}
            <h3 className="font-serif text-xl font-black leading-tight">{p.titolo}</h3>
            <p className="text-xs text-slate-600">{p.risultato}</p>
            <p className="mt-1 font-serif text-[15px] leading-snug">{p.testo}</p>
          </article>
        )}
        {!compatta && gz.articoli.map((a, i) => (
          <article key={i} className="border-t border-slate-400/60 pt-2">
            {a.etichetta && <p className="text-[11px] font-bold text-rose-700">{a.etichetta}</p>}
            <h4 className="font-serif text-base font-bold leading-tight">{a.titolo}</h4>
            <p className="text-xs text-slate-600">{a.risultato}</p>
            <p className="font-serif text-sm leading-snug">{a.testo}</p>
          </article>
        ))}
        {compatta && gz.articoli.length > 0 && (
          <ul className="space-y-1 border-t border-slate-400/60 pt-2 font-serif text-sm">
            {gz.articoli.map((a, i) => <li key={i}>• <b>{a.titolo}</b></li>)}
          </ul>
        )}
        <div className="grid gap-3 border-t-2 border-slate-900 pt-2 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider">📊 Classifica e dintorni</p>
            <ul className="mt-1 space-y-1 font-serif text-sm">{[...gz.classifica, ...gz.topFlop].map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider">📻 Radiomercato</p>
            <ul className="mt-1 space-y-1 font-serif text-sm italic">{gz.radiomercato.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
        </div>
        {!compatta && gz.ufficiale.length > 0 && (
          <div className="border-t border-slate-400/60 pt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider">📜 Comunicati ufficiali (questi sono veri)</p>
            <ul className="mt-1 space-y-0.5 text-sm">{gz.ufficiale.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
        )}
        <div className="border-t border-slate-400/60 pt-2">
          <p className="text-[11px] font-bold uppercase tracking-wider">🎤 Hanno detto</p>
          <ul className="mt-1 space-y-0.5 font-serif text-sm">{gz.dichiarazioni.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
        {compatta ? (
          <Link href="/gazzetta" className="block text-center text-sm font-semibold text-sky-800 underline">Leggi il giornale intero e l&apos;archivio →</Link>
        ) : (
          <nav className="flex flex-wrap justify-center gap-1 border-t border-slate-400/60 pt-2 text-xs">
            {giocate.map((x) => (
              <Link key={x} href={`/gazzetta?g=${x}`} className={`rounded px-2 py-0.5 ${x === g ? "bg-slate-900 text-[#f4ecd8]" : "bg-slate-900/10"}`}>{x}ª</Link>
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}
