import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Caricamento, Numero, Pagina, Ruolo, Scheda } from "@/components/ui";
import { luxuryTax, ordineRuolo, STADI } from "@/lib/calcoli";
import { cassaGiorno, classifica, contratti, giocatori, movimenti, regole, squadre, stagioneAttiva } from "@/lib/dati";
import GraficoCassa from "@/components/GraficoCassa";
import AzioniU21 from "@/components/AzioniU21";
import { utenteCorrente } from "@/lib/sessione";
import { leggi } from "@/lib/db";
import type { Under21 } from "@/lib/tipi";

async function Dettaglio({ params }: { params: Promise<{ sigla: string }> }) {
  const { sigla } = await params;
  const tutte = await squadre();
  const s = tutte.find((x) => x.sigla.toLowerCase() === sigla.toLowerCase());
  if (!s) notFound();
  const [rg, st, cl, propri, inPrestito, mov, u21, gioc, andamento] = await Promise.all([
    regole(), stagioneAttiva(), classifica(), contratti(s.id),
    contratti().then((c) => c.filter((x) => x.in_prestito_a === s.id)),
    movimenti(s.id), leggi<Under21>("under21", { eq: { squadra_id: s.id } }).then((l) => l.filter((x) => x.stato !== "svincolato")), giocatori(), cassaGiorno(s.id),
  ]);
  const { profilo } = await utenteCorrente();
  const admin = profilo?.ruolo === "admin";
  const miaSq = admin || profilo?.squadra_id === s.id;
  const conContratto = new Set(propri.map((c) => c.giocatore_id));
  const nomeSq = Object.fromEntries(tutte.map((t) => [t.id, t.nome]));
  const nomeG = Object.fromEntries(gioc.map((g) => [g.id, g]));
  const pos = cl.findIndex((r) => r.squadra_id === s.id) + 1;
  const monte = Number(s.monte_ingaggi);
  const lux = luxuryTax(monte, rg.salary_cap, rg.luxury_pct, rg.luxury_min);
  const rosa = [...propri, ...inPrestito].sort((a, b) => ordineRuolo(a.ruoli) - ordineRuolo(b.ruoli) || a.nome.localeCompare(b.nome));
  const portieri = rosa.filter((c) => ordineRuolo(c.ruoli) === 0 && c.squadra_in_campo === s.id).length;
  const inCampo = rosa.filter((c) => c.squadra_in_campo === s.id && !c.fuori_serie_a).length;
  const scadono = propri.filter((c) => c.anni_residui === 1 && !c.rinnovo_anni);

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{s.nome}</h1>
        <p className="text-sm text-slate-400">{pos}° in classifica · 🏟️ {s.stadio_nome} · {s.stadio_livello} ({STADI[s.stadio_livello]})</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Numero etichetta="Cassa" valore={`${s.cassa} M`} tono={s.cassa < 0 ? "male" : undefined} />
        <Numero etichetta={`Stipendi / ${rg.salary_cap}`} valore={Math.round(monte)} tono={monte > rg.salary_cap ? "attenzione" : "ok"} />
        <Numero etichetta={`Anni / ${rg.monte_anni}`} valore={s.anni_contratto} tono={s.anni_contratto > rg.monte_anni ? "male" : undefined} />
        <Numero etichetta="Luxury stimata" valore={lux || "–"} tono={lux ? "attenzione" : undefined} />
      </div>

      {scadono.length > 0 && (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          ⏳ Scadono il 30 giugno {st.id + 1}: {scadono.map((c) => c.nome).join(", ")}. Si possono rinnovare (bonus alla firma = 10% del nuovo stipendio).
        </p>
      )}

      <Scheda titolo={`📋 Rosa (${inCampo} in campo · ${portieri} portieri)`}>
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-1 text-left">Ruolo</th><th className="px-1 text-left">Giocatore</th>
                <th className="px-1 text-right">Stip.</th><th className="px-1 text-right">Anni</th>
                <th className="px-1 text-right">Quot.</th><th className="px-1 text-right">Var.</th>
              </tr>
            </thead>
            <tbody>
              {rosa.map((c) => {
                const varia = c.quotazione - c.stipendio;
                const note: string[] = [];
                if (c.in_prestito_a && c.squadra_id === s.id) note.push(`in prestito a ${nomeSq[c.in_prestito_a]} (paga il ${c.prestito_percentuale}%)`);
                if (c.in_prestito_a === s.id) note.push(`in prestito da ${nomeSq[c.squadra_id]} (paghi il ${c.prestito_percentuale}%)`);
                if (c.fuori_serie_a) note.push("fuori dalla Serie A: conta solo negli anni");
                if (c.rinnovo_anni) note.push(`rinnovato: ${c.rinnovo_anni} ${c.rinnovo_anni === 1 ? "anno" : "anni"} a ${c.rinnovo_stipendio} dal 1/7`);
                if (c.prezzo_acquisto) note.push(`pagato ${c.prezzo_acquisto}`);
                return (
                  <tr key={c.id} className={`border-t border-slate-800 ${c.fuori_serie_a || (c.in_prestito_a && c.squadra_id === s.id) ? "opacity-60" : ""}`}>
                    <td className="px-1 py-1.5"><Ruolo ruoli={c.ruoli} /></td>
                    <td className="px-1">
                      <Link href={`/giocatori/${c.giocatore_id}`} className="font-medium hover:text-sky-300">{c.nome}</Link>
                      <div className="text-[11px] text-slate-400">{[c.squadra_a, ...note].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className="px-1 text-right">{c.stipendio}</td>
                    <td className={`px-1 text-right ${c.anni_residui === 1 && !c.rinnovo_anni ? "font-bold text-amber-300" : ""}`}>{c.anni_residui}</td>
                    <td className="px-1 text-right">{c.quotazione}</td>
                    <td className={`px-1 text-right ${varia > 0 ? "text-emerald-400" : varia < 0 ? "text-rose-400" : "text-slate-500"}`}>{varia > 0 ? `+${varia}` : varia}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-400">Stip. = stipendio del contratto (quotazione alla firma) · Anni = anni rimasti, compreso questo · Var. = quotazione di oggi − stipendio.</p>
      </Scheda>

      <Scheda titolo={`👶 Under 21 (${u21.length})`}>
        {u21.length === 0 ? <p className="text-sm text-slate-400">Nessun Under 21.</p> : (
          <ul className="divide-y divide-slate-800 text-sm">
            {u21.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-1 py-1.5">
                <Link href={`/giocatori/${u.giocatore_id}`}><Ruolo ruoli={nomeG[u.giocatore_id]?.ruoli ?? ""} /> {nomeG[u.giocatore_id]?.nome}</Link>
                <span className={`tabular-nums ${u.stato === "promosso" ? "text-emerald-400" : u.presenze >= 5 ? "text-amber-300" : "text-slate-400"}`}>
                  {u.stato === "promosso" ? (conContratto.has(u.giocatore_id) ? "promosso · sotto contratto" : "promosso: contratto entro il 30/6") : `${u.presenze} presenze`}
                </span>
                {(miaSq || admin) && <AzioniU21 id={u.id} stato={u.stato} mio={miaSq} admin={admin} contratto={conContratto.has(u.giocatore_id)} quotazione={nomeG[u.giocatore_id]?.quotazione ?? 0} />}
              </li>
            ))}
          </ul>
        )}
        {s.u21_disponibile != null && <p className="mt-2 text-sm">Budget U21 disponibile: <b className="tabular-nums">{s.u21_disponibile}</b> (30 a stagione, cumulabile)</p>}
        <p className="mt-2 text-xs text-slate-400">Non pesano sugli stipendi. Alla 6ª presenza in formazione passano in prima squadra (contratto entro il 30 giugno).</p>
      </Scheda>

      <Link href="/simulatore" className="block rounded-xl bg-slate-800 px-4 py-3 text-center text-sm text-sky-300">🧮 Cosa succede se… prova svincoli, cessioni e acquisti</Link>

      <Scheda titolo="📈 Andamento della cassa">
        <GraficoCassa punti={andamento.map((p) => ({ giorno: p.giorno, cassa: p.cassa }))} />
      </Scheda>

      <Scheda titolo="💰 Movimenti di cassa">
        <ul className="divide-y divide-slate-800 text-sm">
          {mov.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-3 py-1.5">
              <span>
                <span className="block">{m.descrizione}</span>
                <span className="text-[11px] text-slate-500">{new Date(m.creato_il).toLocaleDateString("it-IT")}</span>
              </span>
              <span className={`shrink-0 font-semibold tabular-nums ${m.importo >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{m.importo > 0 ? `+${m.importo}` : m.importo}</span>
            </li>
          ))}
        </ul>
      </Scheda>
      <Link href="/squadre" className="block text-center text-sm text-sky-300">← tutte le squadre</Link>
    </>
  );
}

export default function PaginaSquadra({ params }: { params: Promise<{ sigla: string }> }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-24 pt-5">
      <Suspense fallback={<Caricamento />}>
        <Dettaglio params={params} />
      </Suspense>
    </main>
  );
}
