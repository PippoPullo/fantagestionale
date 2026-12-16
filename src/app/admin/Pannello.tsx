"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { chiama } from "@/lib/azioni";

export function EseguiScadenze({ dovute }: { dovute: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [conf, setConf] = useState(false);
  if (!dovute) return <p className="text-xs text-slate-500">Niente da eseguire oggi: il sito le fa da solo ogni mattina quando arriva la data.</p>;
  return (
    <div className="mt-2">
      <button onClick={async () => {
        if (!conf) { setConf(true); return; }
        const r = await chiama<{ eseguite: string[] }>("esegui_scadenze_dovute", {});
        setConf(false); setMsg(r.ok ? `Eseguite: ${r.dati.eseguite.join(", ") || "nessuna"}` : r.errore); router.refresh();
      }} className={`rounded-lg px-3 py-2 text-sm font-semibold ${conf ? "bg-amber-400 text-slate-950" : "bg-sky-500 text-slate-950"}`}>
        {conf ? "Confermi?" : `Esegui ora (${dovute})`}
      </button>
      {msg && <p className="mt-1 text-xs text-amber-300">{msg}</p>}
    </div>
  );
}

export function Correzione({ squadre }: { squadre: { id: number; nome: string }[] }) {
  const router = useRouter();
  const [sq, setSq] = useState(squadre[0]?.id ?? 0);
  const [imp, setImp] = useState(0);
  const [motivo, setMotivo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [conf, setConf] = useState(false);
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-2">
        <select value={sq} onChange={(e) => setSq(+e.target.value)} className="flex-1 rounded-lg bg-slate-800 px-2 py-2">{squadre.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
        <input type="number" value={imp} onChange={(e) => { setImp(parseInt(e.target.value || "0", 10)); setConf(false); }} className="w-24 rounded-lg bg-slate-800 px-2 py-2 tabular-nums" />
      </div>
      <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="motivo (es. multa, premio, errore import)" className="w-full rounded-lg bg-slate-800 px-3 py-2" />
      <button onClick={async () => {
        if (!conf) { setConf(true); return; }
        const r = await chiama("admin_movimento", { p_squadra: sq, p_importo: imp, p_descrizione: motivo });
        setConf(false); setMsg(r.ok ? "Registrato ✓" : r.errore); if (r.ok) { setImp(0); setMotivo(""); router.refresh(); }
      }} className={`rounded-lg px-3 py-2 font-semibold ${conf ? "bg-amber-400 text-slate-950" : "bg-sky-500 text-slate-950"}`}>
        {conf ? `Confermi ${imp > 0 ? "+" : ""}${imp}?` : "Registra"}
      </button>
      {msg && <span className="ml-2 text-xs text-amber-300">{msg}</span>}
    </div>
  );
}

export function Storna({ id }: { id: number }) {
  const router = useRouter();
  const [conf, setConf] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="shrink-0">
      <button onClick={async () => {
        if (!conf) { setConf(true); return; }
        const r = await chiama("admin_storno", { p_movimento: id, p_motivo: "" });
        setConf(false); setMsg(r.ok ? "stornato" : r.errore); router.refresh();
      }} className={`rounded px-2 py-1 text-[11px] ${conf ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-300"}`}>{conf ? "Confermi?" : "Storna"}</button>
      {msg && <span className="ml-1 text-[11px] text-amber-300">{msg}</span>}
    </span>
  );
}
