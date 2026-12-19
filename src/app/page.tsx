import Link from "next/link";
import { Suspense } from "react";
import { Caricamento, LinkSquadra, Pagina, Scheda } from "@/components/ui";
import { gol, luxuryTax } from "@/lib/calcoli";
import { classifica, partite, regole, squadre, stagioneAttiva } from "@/lib/dati";
import Gazzetta from "@/components/Gazzetta";

async function Contenuto() {
  const [cl, pt, sq, rg, st] = await Promise.all([classifica(), partite(), squadre(), regole(), stagioneAttiva()]);
  const nome = Object.fromEntries(sq.map((s) => [s.id, s]));
  const giocate = pt.filter((p) => p.punti_casa !== null);
  const ultima = giocate.length ? Math.max(...giocate.map((p) => p.giornata)) : 0;
  const prossima = pt.find((p) => p.punti_casa === null)?.giornata;

  const Partite = ({ g }: { g: number }) => (
    <ul className="divide-y divide-slate-800">
      {pt.filter((p) => p.giornata === g).map((p) => (
        <li key={p.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2 text-sm">
          <span className="truncate text-right">{nome[p.casa_id]?.nome}</span>
          <span className="min-w-14 rounded-md bg-slate-800 px-2 py-0.5 text-center font-semibold tabular-nums">
            {p.punti_casa === null ? "–" : `${gol(p.punti_casa)} - ${gol(p.punti_ospite)}`}
          </span>
          <span className="truncate">{nome[p.ospite_id]?.nome}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <Gazzetta compatta />

      <Scheda titolo="🏆 Classifica" azione={<span className="text-xs text-slate-400">{ultima} giornate giocate</span>}>
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-1 text-left">#</th><th className="px-1 text-left">Squadra</th>
                <th className="px-1">Pt</th><th className="hidden px-1 sm:table-cell">G</th><th className="px-1">V</th><th className="px-1">N</th><th className="px-1">P</th>
                <th className="hidden px-1 sm:table-cell">GF</th><th className="hidden px-1 sm:table-cell">GS</th><th className="px-1">DR</th><th className="hidden px-1 text-right sm:table-cell">Fanta</th>
              </tr>
            </thead>
            <tbody>
              {cl.map((r, i) => (
                <tr key={r.squadra_id} className="border-t border-slate-800 text-center">
                  <td className="px-1 py-1.5 text-left text-slate-400">{i + 1}</td>
                  <td className="px-1 text-left"><LinkSquadra sigla={r.sigla} nome={r.nome} /></td>
                  <td className="px-1 font-bold">{r.punti}{r.penalita ? <sup className="text-rose-400">-{r.penalita}</sup> : null}</td>
                  <td className="hidden px-1 sm:table-cell">{r.g}</td><td className="px-1">{r.v}</td><td className="px-1">{r.n}</td><td className="px-1">{r.p}</td>
                  <td className="hidden px-1 sm:table-cell">{r.gf}</td><td className="hidden px-1 sm:table-cell">{r.gs}</td><td className="px-1">{r.dr > 0 ? `+${r.dr}` : r.dr}</td>
                  <td className="hidden px-1 text-right text-slate-300 sm:table-cell">{Number(r.fanta_totali).toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Scheda>

      <div className="grid gap-5 sm:grid-cols-2">
        {prossima && (
          <Scheda titolo={`📅 Prossima: ${prossima}ª giornata`}>
            <Partite g={prossima} />
          </Scheda>
        )}
        {ultima > 0 && (
          <Scheda titolo={`✅ Ultima: ${ultima}ª giornata`} azione={<Link href="/calendario" className="text-xs text-sky-300">tutte →</Link>}>
            <Partite g={ultima} />
          </Scheda>
        )}
      </div>

      <Scheda titolo="💰 Conti delle squadre" azione={<span className="text-xs text-slate-400">tetto {rg.salary_cap} · anni {rg.monte_anni}</span>}>
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-[11px] uppercase text-slate-400">
              <tr><th className="px-1 text-left">Squadra</th><th className="px-1 text-right">Cassa</th><th className="px-1 text-right">Stipendi</th><th className="px-1 text-right">Luxury</th><th className="px-1 text-right">Anni</th></tr>
            </thead>
            <tbody>
              {sq.map((s) => {
                const lux = luxuryTax(Number(s.monte_ingaggi), rg.salary_cap, rg.luxury_pct, rg.luxury_min);
                return (
                  <tr key={s.id} className="border-t border-slate-800">
                    <td className="px-1 py-1.5"><LinkSquadra sigla={s.sigla} nome={s.nome} /></td>
                    <td className={`px-1 text-right ${s.cassa < 0 ? "text-rose-400" : ""}`}>{s.cassa}</td>
                    <td className={`px-1 text-right ${Number(s.monte_ingaggi) > rg.salary_cap ? "text-amber-300" : ""}`}>{Math.round(Number(s.monte_ingaggi))}</td>
                    <td className="px-1 text-right">{lux ? <span className="text-amber-300">{lux}</span> : "–"}</td>
                    <td className={`px-1 text-right ${s.anni_contratto > rg.monte_anni ? "text-rose-400" : ""}`}>{s.anni_contratto}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-400">Luxury = stima se il 30 giugno la rosa fosse questa (50% di quanto si supera il tetto, minimo 10).</p>
      </Scheda>
      <p className="text-center text-xs text-slate-500">Stagione {st?.nome} · <a href="/regolamento" className="text-sky-300 underline">📖 Regolamento</a></p>
    </>
  );
}

export default function Home() {
  return (
    <Pagina titolo="⚽ FantaBrucone" sotto="Fanta a Contratti · Mantra">
      <Suspense fallback={<Caricamento />}>
        <Contenuto />
      </Suspense>
    </Pagina>
  );
}
