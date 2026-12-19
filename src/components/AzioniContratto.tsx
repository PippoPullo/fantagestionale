"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { chiama, notifica } from "@/lib/azioni";

type Props = {
  contrattoId: number; nome: string; anniResidui: number; giaRinnovato: boolean; inPrestito: boolean;
  quotazione: number; bonus: number; costoSvincolo: number; scadenza: string;
  squadre?: { id: number; nome: string }[]; proprietario?: number; stagione?: number; stagioneFine?: number;
  puoDurata?: boolean; anniAttuali?: number; admin?: boolean; fuoriSerieA?: boolean; rimborsoEstero?: number;
  perConto?: string;   // l'admin agisce sul giocatore di un'altra squadra
};

function Extra(p: Props) {
  const router = useRouter();
  const altre = (p.squadre ?? []).filter((s) => s.id !== p.proprietario);
  const [a, setA] = useState(altre[0]?.id ?? 0);
  const [pct, setPct] = useState(50);
  const [fino, setFino] = useState(p.stagione ?? 0);
  const [riscatto, setRiscatto] = useState<number | null>(null);
  const [durata, setDurata] = useState(p.anniAttuali ?? 1);
  const [conf, setConf] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function fai(chiave: string, fn: string, args: Record<string, unknown>, ok: string) {
    if (conf !== chiave) { setConf(chiave); setMsg(null); return; }
    const r = await chiama<{ id?: number }>(fn, args);
    setConf("");
    if (!r.ok) { setMsg({ ok: false, t: r.errore }); return; }
    if (fn === "proponi_prestito") notifica(r.dati?.id);
    setMsg({ ok: true, t: ok }); router.refresh();
  }
  const b = (k: string, base: string) => `rounded-lg px-3 py-1.5 text-sm font-semibold ${conf === k ? "bg-amber-400 text-slate-950" : base}`;
  const stagioni = p.stagione && p.stagioneFine ? Array.from({ length: p.stagioneFine - p.stagione + 1 }, (_, i) => p.stagione! + i) : [];
  return (
    <>
      {p.puoDurata && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3 text-sm">
          <span>Durata del contratto (preso all&apos;asta, si sceglie una volta):</span>
          <select value={durata} onChange={(e) => { setDurata(+e.target.value); setConf(""); }} className="rounded-lg bg-slate-800 px-2 py-1.5">
            {[1, 2, 3].map((n) => <option key={n} value={n}>{n} {n === 1 ? "anno" : "anni"}</option>)}
          </select>
          <button onClick={() => fai("dur", "scegli_durata", { p_contratto: p.contrattoId, p_anni: durata }, `Durata fissata: ${durata} anni.`)} className={b("dur", "bg-sky-500 text-slate-950")}>{conf === "dur" ? "Confermi?" : "Conferma durata"}</button>
        </div>
      )}
      {!p.inPrestito && !p.fuoriSerieA && altre.length > 0 && stagioni.length > 0 && (
        <div className="space-y-2 border-t border-slate-800 pt-3 text-sm">
          <p className="text-slate-300">Presta {p.nome}</p>
          <div className="flex flex-wrap items-center gap-2">
            <select value={a} onChange={(e) => { setA(+e.target.value); setConf(""); }} className="rounded-lg bg-slate-800 px-2 py-1.5">{altre.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
            <label className="flex items-center gap-1">stipendio a loro <input type="number" min={0} max={100} value={pct} onChange={(e) => { setPct(parseInt(e.target.value || "0", 10)); setConf(""); }} className="w-16 rounded bg-slate-800 px-1 py-1" />%</label>
            <select value={fino} onChange={(e) => { setFino(+e.target.value); setConf(""); }} className="rounded-lg bg-slate-800 px-2 py-1.5">{stagioni.map((x) => <option key={x} value={x}>fino al 30/6/{x + 1}</option>)}</select>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={riscatto !== null} onChange={(e) => { setRiscatto(e.target.checked ? 0 : null); setConf(""); }} /> obbligo di riscatto</label>
            {riscatto !== null && <input type="number" min={0} value={riscatto} onChange={(e) => { setRiscatto(parseInt(e.target.value || "0", 10)); setConf(""); }} className="w-20 rounded bg-slate-800 px-1 py-1" />}
          </div>
          <button onClick={() => fai("pre", "proponi_prestito", { p_contratto: p.contrattoId, p_a_squadra: a, p_percentuale: pct, p_fino: fino, p_riscatto: riscatto }, "Proposta di prestito inviata: la vede l'altra squadra in Mercato.")} className={b("pre", "bg-slate-800 text-sky-300")}>{conf === "pre" ? "Confermi la proposta?" : "Proponi il prestito"}</button>
          <p className="text-xs text-slate-500">Gli anni di contratto restano a te; cassa e salary cap si dividono con la percentuale (art. M4).</p>
        </div>
      )}
      {p.admin && (
        <div className="space-y-2 border-t border-slate-800 pt-3 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Admin · uscita dalla Serie A</p>
          <div className="flex flex-wrap gap-2">
            {!p.fuoriSerieA && <button onClick={() => fai("est", "admin_uscita", { p_contratto: p.contrattoId, p_tipo: "estero" }, "Ceduto all'estero.")} className={b("est", "bg-slate-800")}>{conf === "est" ? "Confermi?" : `Ceduto all'estero (+${p.rimborsoEstero ?? 0})`}</button>}
            <button onClick={() => fai("chi", "admin_uscita", { p_contratto: p.contrattoId, p_tipo: "prestito_chiudi" }, "Contratto chiuso, incassata la quotazione.")} className={b("chi", "bg-slate-800")}>{conf === "chi" ? "Confermi?" : `Prestito fuori Serie A: chiudi (+${p.quotazione})`}</button>
            {!p.fuoriSerieA
              ? <button onClick={() => fai("tie", "admin_uscita", { p_contratto: p.contrattoId, p_tipo: "prestito_tieni" }, "Tenuto: contano solo gli anni.")} className={b("tie", "bg-slate-800")}>{conf === "tie" ? "Confermi?" : "Prestito fuori Serie A: tieni"}</button>
              : <button onClick={() => fai("rie", "admin_uscita", { p_contratto: p.contrattoId, p_tipo: "rientro" }, "Rientrato in Serie A.")} className={b("rie", "bg-slate-800")}>{conf === "rie" ? "Confermi?" : "Rientrato in Serie A"}</button>}
          </div>
          <p className="text-xs text-slate-500">La scelta tra chiudere e tenere la fa la squadra (art. M6.2): l&apos;admin la registra.</p>
        </div>
      )}
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.t}</p>}
    </>
  );
}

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
      {p.perConto ? (
        <p className="rounded-lg bg-amber-500/10 px-2 py-1.5 text-xs text-amber-200">🛠️ Vedi questi pulsanti perché sei <b>admin</b>: agiresti per conto di <b>{p.perConto}</b>. Gli altri allenatori qui non vedono niente, e il database rifiuta comunque operazioni sulle squadre altrui.</p>
      ) : (
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Le tue azioni</p>
      )}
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
      <Extra {...p} />
    </div>
  );
}
