"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { chiama } from "@/lib/azioni";

type Props = {
  contrattoId: number; nome: string; anniResidui: number; giaRinnovato: boolean; inPrestito: boolean;
  quotazione: number; bonus: number; costoSvincolo: number; scadenza: string;
};

export default function AzioniContratto(p: Props) {
  const router = useRouter();
  const [anni, setAnni] = useState(2);
  const [conferma, setConferma] = useState<"" | "rinnovo" | "svincolo">("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [attesa, setAttesa] = useState(false);
  const puoRinnovare = p.anniResidui === 1 && !p.giaRinnovato;

  async function esegui(tipo: "rinnovo" | "svincolo") {
    if (conferma !== tipo) { setConferma(tipo); setMsg(null); return; }
    setAttesa(true);
    const r = tipo === "rinnovo"
      ? await chiama("rinnova", { p_contratto: p.contrattoId, p_anni: anni })
      : await chiama("svincola", { p_contratto: p.contrattoId });
    setAttesa(false); setConferma("");
    if (!r.ok) { setMsg({ ok: false, t: r.errore }); return; }
    setMsg({ ok: true, t: tipo === "rinnovo" ? `Rinnovato: ${anni} anni a ${p.quotazione} dal 1° luglio, pagati ${p.bonus} di bonus.` : `Svincolato: pagati ${p.costoSvincolo} crediti.` });
    router.refresh();
  }

  const btn = "rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50";
  return (
    <div className="space-y-3 rounded-xl border border-slate-700 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Le tue azioni</p>
      {puoRinnovare ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Rinnova per</span>
          <select value={anni} onChange={(e) => { setAnni(+e.target.value); setConferma(""); }} className="rounded-lg bg-slate-800 px-2 py-1.5">
            {[1, 2, 3].map((n) => <option key={n} value={n}>{n} {n === 1 ? "anno" : "anni"}</option>)}
          </select>
          <span className="text-slate-400">stipendio {p.quotazione}, bonus {p.bonus} subito</span>
          <button disabled={attesa} onClick={() => esegui("rinnovo")} className={`${btn} ${conferma === "rinnovo" ? "bg-amber-400 text-slate-950" : "bg-sky-500 text-slate-950"}`}>
            {conferma === "rinnovo" ? "Confermi il rinnovo?" : "Rinnova"}
          </button>
        </div>
      ) : (
        <p className="text-xs text-slate-500">{p.giaRinnovato ? "Già rinnovato." : `Rinnovo possibile solo nell'ultimo anno (scade il ${p.scadenza}).`}</p>
      )}
      {p.inPrestito ? (
        <p className="text-xs text-slate-500">In prestito: non si può svincolare.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-400">Svincolo: paghi subito {p.costoSvincolo} (stipendio che resta)</span>
          <button disabled={attesa} onClick={() => esegui("svincolo")} className={`${btn} ${conferma === "svincolo" ? "bg-rose-500 text-white" : "bg-slate-800 text-rose-300"}`}>
            {conferma === "svincolo" ? `Sì, svincola ${p.nome}` : "Svincola"}
          </button>
          {conferma && <button onClick={() => setConferma("")} className="text-xs text-slate-400 underline">annulla</button>}
        </div>
      )}
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.t}</p>}
    </div>
  );
}
