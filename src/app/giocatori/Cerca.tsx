"use client";
import Link from "next/link";
import { useMemo, useState } from "react";

export type RigaGiocatore = {
  id: number; nome: string; ruoli: string; squadra_a: string | null; quotazione: number;
  fanta: string | null; sigla: string | null; stipendio: number | null; anni: number | null; u21: boolean;
};

const RUOLI = ["Por", "Dc", "Dd", "Ds", "B", "E", "M", "C", "W", "T", "A", "Pc"];

export function Cerca({ righe }: { righe: RigaGiocatore[] }) {
  const [testo, setTesto] = useState("");
  const [ruolo, setRuolo] = useState("");
  const [stato, setStato] = useState<"tutti" | "liberi" | "presi">("liberi");
  const filtrate = useMemo(() => {
    const t = testo.trim().toLowerCase();
    return righe
      .filter((r) => !t || r.nome.toLowerCase().includes(t) || (r.squadra_a ?? "").toLowerCase().includes(t) || (r.fanta ?? "").toLowerCase().includes(t))
      .filter((r) => !ruolo || r.ruoli.split("/").includes(ruolo))
      .filter((r) => stato === "tutti" || (stato === "liberi" ? !r.fanta : !!r.fanta))
      .sort((a, b) => b.quotazione - a.quotazione)
      .slice(0, 150);
  }, [righe, testo, ruolo, stato]);

  return (
    <div className="space-y-3">
      <input value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Cerca nome, squadra di A o fantasquadra…"
        className="w-full rounded-xl bg-slate-900 px-3 py-2 text-sm ring-1 ring-slate-700 outline-none focus:ring-sky-600" />
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(["tutti", "liberi", "presi"] as const).map((s) => (
          <button key={s} onClick={() => setStato(s)} className={`rounded-full px-3 py-1 ${stato === s ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}>{s}</button>
        ))}
        <span className="mx-1 text-slate-600">|</span>
        {RUOLI.map((r) => (
          <button key={r} onClick={() => setRuolo(ruolo === r ? "" : r)} className={`rounded-full px-2.5 py-1 ${ruolo === r ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}>{r}</button>
        ))}
      </div>
      <p className="text-xs text-slate-400">{filtrate.length === 150 ? "Primi 150 risultati" : `${filtrate.length} giocatori`}</p>
      <ul className="divide-y divide-slate-800 rounded-2xl bg-slate-900 px-3 ring-1 ring-slate-800">
        {filtrate.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <div className="min-w-0">
              <Link href={`/giocatori/${r.id}`} className="block truncate font-medium hover:text-sky-300">{r.nome} <span className="text-[11px] text-slate-400">{r.ruoli}</span></Link>
              <div className="truncate text-[11px] text-slate-400">
                {r.squadra_a ?? "—"} · {r.fanta ? (
                  <Link href={`/squadre/${r.sigla}`} className="text-sky-300">{r.fanta}{r.u21 ? " (U21)" : ""}</Link>
                ) : <span className="text-emerald-400">libero</span>}
                {r.stipendio !== null && ` · stip. ${r.stipendio}, ${r.anni} ${r.anni === 1 ? "anno" : "anni"}`}
              </div>
            </div>
            <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 font-semibold tabular-nums">{r.quotazione}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
