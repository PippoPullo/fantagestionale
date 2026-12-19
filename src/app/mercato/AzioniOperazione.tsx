"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { chiama, notifica } from "@/lib/azioni";

export default function AzioniOperazione({ id, ruolo, tipo = "scambio" }: { id: number; ruolo: "ricevente" | "proponente" | "admin_voto"; tipo?: "scambio" | "prestito" }) {
  const rispondi = tipo === "prestito" ? "rispondi_prestito" : "rispondi_scambio";
  const ritira = tipo === "prestito" ? "ritira_prestito" : "ritira_scambio";
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [conf, setConf] = useState("");
  const [fp, setFp] = useState(0);
  const [attesa, setAttesa] = useState(false);

  async function fai(chiave: string, fn: string, args: Record<string, unknown>, ok: string) {
    if (conf !== chiave) { setConf(chiave); return; }
    setAttesa(true);
    const r = await chiama<{ stato?: string }>(fn, args);
    setAttesa(false); setConf("");
    if (!r.ok) { setMsg(r.errore); return; }
    notifica(id);
    setMsg(r.dati?.stato === "in_votazione" ? "Accettato: ora serve il voto degli altri, poi l'admin registra l'esito." : ok);
    router.refresh();
  }
  const b = (attivo: boolean, colore: string) => `rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${attivo ? "bg-amber-400 text-slate-950" : colore}`;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {ruolo === "ricevente" && (<>
        <button disabled={attesa} onClick={() => fai("si", rispondi, { p_op: id, p_accetta: true }, tipo === "prestito" ? "Prestito attivo ✓" : "Scambio eseguito ✓")} className={b(conf === "si", "bg-emerald-500 text-slate-950")}>{conf === "si" ? "Confermi?" : "Accetta"}</button>
        <button disabled={attesa} onClick={() => fai("no", rispondi, { p_op: id, p_accetta: false }, "Rifiutato")} className={b(conf === "no", "bg-slate-800 text-rose-300")}>{conf === "no" ? "Confermi?" : "Rifiuta"}</button>
      </>)}
      {ruolo === "proponente" && (
        <button disabled={attesa} onClick={() => fai("rit", ritira, { p_op: id }, "Proposta ritirata")} className={b(conf === "rit", "bg-slate-800 text-slate-300")}>{conf === "rit" ? "Confermi?" : "Ritira"}</button>
      )}
      {ruolo === "admin_voto" && (<>
        <button disabled={attesa} onClick={() => fai("ap", "esito_votazione", { p_op: id, p_esito: "approvato", p_fondo_perduto: 0 }, "Approvato ed eseguito")} className={b(conf === "ap", "bg-emerald-500 text-slate-950")}>{conf === "ap" ? "Confermi?" : "Approvato"}</button>
        <button disabled={attesa} onClick={() => fai("re", "esito_votazione", { p_op: id, p_esito: "respinto", p_fondo_perduto: 0 }, "Respinto")} className={b(conf === "re", "bg-slate-800 text-rose-300")}>{conf === "re" ? "Confermi?" : "Respinto"}</button>
        <span className="text-xs text-slate-400">Parità: fondo perduto</span>
        <input type="number" min={0} value={fp} onChange={(e) => setFp(parseInt(e.target.value || "0", 10))} className="w-16 rounded bg-slate-800 px-1 py-1 text-xs" />
        <button disabled={attesa || fp <= 0} onClick={() => fai("pa", "esito_votazione", { p_op: id, p_esito: "parita", p_fondo_perduto: fp }, "Parità: eseguito con fondo perduto")} className={b(conf === "pa", "bg-sky-500 text-slate-950")}>{conf === "pa" ? "Confermi?" : "Parità"}</button>
      </>)}
      {msg && <span className="w-full text-xs text-amber-300">{msg}</span>}
    </div>
  );
}
