"use client";
import { useState } from "react";

type Riga = { email: string; nome: string | null; squadra: string; entrato: boolean };

export default function Inviti({ righe }: { righe: Riga[] }) {
  const [stato, setStato] = useState<Record<string, string>>({});
  const [link, setLink] = useState<Record<string, string>>({});

  const [conf, setConf] = useState<string | null>(null);

  // primo tocco: chiede conferma; secondo tocco: la mail con il link personale parte davvero
  async function manda(r: Riga) {
    if (conf !== r.email) { setConf(r.email); return; }
    setConf(null);
    setStato((s) => ({ ...s, [r.email]: "Invio…" }));
    const res = await fetch("/api/admin/link", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: r.email, invia: true }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.inviata) { setStato((s) => ({ ...s, [r.email]: j.errore || "Errore" })); return; }
    setLink((l) => ({ ...l, [r.email]: j.link }));
    setStato((s) => ({ ...s, [r.email]: "✓ Mail mandata" }));
  }

  return (
    <ul className="divide-y divide-slate-800 text-sm">
      {righe.map((r) => (
        <li key={r.email} className="flex flex-wrap items-center gap-2 py-2">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{r.nome || r.email} <span className="text-xs text-slate-400">· {r.squadra}</span></div>
            <div className="truncate text-xs text-slate-500">{r.email} {r.entrato ? "· ✅ già entrato" : ""}</div>
          </div>
          <button onClick={() => manda(r)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-950 ${conf === r.email ? "bg-amber-400" : "bg-sky-500"}`}>{conf === r.email ? `Mando a ${r.nome || r.email}?` : "✉️ Manda il link"}</button>
          {link[r.email] && (
            <button onClick={() => navigator.clipboard.writeText(link[r.email])} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs">Copia link</button>
          )}
          {stato[r.email] && <span className="w-full text-xs text-amber-300">{stato[r.email]}</span>}
        </li>
      ))}
    </ul>
  );
}
