import Link from "next/link";
import { Suspense } from "react";
import { Caricamento, Pagina } from "@/components/ui";
import { luxuryTax, STADI } from "@/lib/calcoli";
import { classifica, regole, squadre } from "@/lib/dati";

export const metadata = { title: "Squadre" };

async function Elenco() {
  const [sq, rg, cl] = await Promise.all([squadre(), regole(), classifica()]);
  const pos = Object.fromEntries(cl.map((r, i) => [r.squadra_id, i + 1]));
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {sq.sort((a, b) => pos[a.id] - pos[b.id]).map((s) => {
        const monte = Math.round(Number(s.monte_ingaggi));
        const lux = luxuryTax(monte, rg.salary_cap, rg.luxury_pct, rg.luxury_min);
        return (
          <li key={s.id}>
            <Link href={`/squadre/${s.sigla}`} className="block rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800 hover:ring-sky-700">
              <div className="flex items-baseline justify-between">
                <span className="text-lg font-semibold">{s.nome}</span>
                <span className="text-sm text-slate-400">{pos[s.id]}°</span>
              </div>
              <div className="mt-1 text-xs text-slate-400">🏟️ {s.stadio_nome} · {s.stadio_livello} ({STADI[s.stadio_livello]})</div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm tabular-nums">
                <div><div className="text-[10px] uppercase text-slate-400">Cassa</div><div className={s.cassa < 0 ? "text-rose-400" : ""}>{s.cassa}</div></div>
                <div><div className="text-[10px] uppercase text-slate-400">Stipendi</div><div className={monte > rg.salary_cap ? "text-amber-300" : ""}>{monte}/{rg.salary_cap}</div></div>
                <div><div className="text-[10px] uppercase text-slate-400">Anni</div><div>{s.anni_contratto}/{rg.monte_anni}</div></div>
              </div>
              {lux > 0 && <div className="mt-2 text-xs text-amber-300">Sopra il tetto: luxury tax stimata {lux}</div>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function Pagine() {
  return (
    <Pagina titolo="🛡️ Squadre">
      <Suspense fallback={<Caricamento />}>
        <Elenco />
      </Suspense>
    </Pagina>
  );
}
