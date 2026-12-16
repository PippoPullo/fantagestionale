import Link from "next/link";
import type { ReactNode } from "react";
import { coloreRuolo } from "@/lib/calcoli";

export function Pagina({ titolo, sotto, children }: { titolo: string; sotto?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-24 pt-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{titolo}</h1>
        {sotto && <p className="mt-1 text-sm text-slate-400">{sotto}</p>}
      </header>
      {children}
    </main>
  );
}

export function Scheda({ titolo, children, azione }: { titolo?: string; children: ReactNode; azione?: ReactNode }) {
  return (
    <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
      {(titolo || azione) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {titolo && <h2 className="font-semibold text-slate-200">{titolo}</h2>}
          {azione}
        </div>
      )}
      {children}
    </section>
  );
}

export function Numero({ etichetta, valore, tono }: { etichetta: string; valore: ReactNode; tono?: "ok" | "male" | "attenzione" }) {
  const c = tono === "male" ? "text-rose-400" : tono === "attenzione" ? "text-amber-300" : tono === "ok" ? "text-emerald-400" : "text-slate-100";
  return (
    <div className="rounded-xl bg-slate-800/60 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-slate-400">{etichetta}</div>
      <div className={`text-lg font-semibold tabular-nums ${c}`}>{valore}</div>
    </div>
  );
}

export function Ruolo({ ruoli }: { ruoli: string }) {
  return (
    <span className={`inline-block min-w-9 rounded px-1.5 py-0.5 text-center text-[10px] font-bold text-white ${coloreRuolo(ruoli)}`}>
      {ruoli || "?"}
    </span>
  );
}

export function LinkSquadra({ sigla, nome }: { sigla: string; nome: string }) {
  return (
    <Link href={`/squadre/${sigla}`} className="font-medium text-sky-300 hover:underline">
      {nome}
    </Link>
  );
}

export function Caricamento() {
  return <p className="animate-pulse text-sm text-slate-400">Carico i dati…</p>;
}
