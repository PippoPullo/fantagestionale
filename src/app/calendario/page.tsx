import { Suspense } from "react";
import { Caricamento, Pagina, Scheda } from "@/components/ui";
import { gol } from "@/lib/calcoli";
import { partite, squadre } from "@/lib/dati";

export const metadata = { title: "Calendario" };

async function Elenco() {
  const [pt, sq] = await Promise.all([partite(), squadre()]);
  const nome = Object.fromEntries(sq.map((s) => [s.id, s.nome]));
  const giornate = [...new Set(pt.map((p) => p.giornata))].sort((a, b) => a - b);
  const prossima = pt.find((p) => p.punti_casa === null)?.giornata;
  return (
    <div className="space-y-4">
      {giornate.map((g) => {
        const lista = pt.filter((p) => p.giornata === g);
        return (
          <Scheda key={g} titolo={`${g}ª giornata${g === prossima ? " · prossima" : ""}`} azione={<span className="text-xs text-slate-400">{lista[0]?.giornata_a}ª di Serie A</span>}>
            <ul className="divide-y divide-slate-800">
              {lista.map((p) => (
                <li key={p.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5 text-sm">
                  <span className="truncate text-right">{nome[p.casa_id]}{p.punti_casa !== null && <span className="ml-1 text-[11px] text-slate-500">{Number(p.punti_casa).toFixed(1)}</span>}</span>
                  <span className="min-w-14 rounded-md bg-slate-800 px-2 py-0.5 text-center font-semibold tabular-nums">
                    {p.punti_casa === null ? "–" : `${gol(p.punti_casa)} - ${gol(p.punti_ospite)}`}
                  </span>
                  <span className="truncate">{p.punti_ospite !== null && <span className="mr-1 text-[11px] text-slate-500">{Number(p.punti_ospite).toFixed(1)}</span>}{nome[p.ospite_id]}</span>
                </li>
              ))}
            </ul>
          </Scheda>
        );
      })}
    </div>
  );
}

export default function PaginaCalendario() {
  return (
    <Pagina titolo="📅 Calendario e risultati" sotto="Punteggi da Leghe Fantacalcio. Gol: primo a 66 punti, poi uno ogni 4.">
      <Suspense fallback={<Caricamento />}>
        <Elenco />
      </Suspense>
    </Pagina>
  );
}
