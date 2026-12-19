"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { chiama } from "@/lib/azioni";

// Azioni su un Under 21: l'admin segna le presenze, l'allenatore svincola o mette sotto contratto il promosso.
export default function AzioniU21({ id, stato, mio, admin, contratto, quotazione }: {
  id: number; stato: string; mio: boolean; admin: boolean; contratto: boolean; quotazione: number;
}) {
  const router = useRouter();
  const [anni, setAnni] = useState(2);
  const [conf, setConf] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  async function fai(k: string, fn: string, args: Record<string, unknown>, ok: string, conferma = true) {
    if (conferma && conf !== k) { setConf(k); return; }
    const r = await chiama(fn, args);
    setConf(""); setMsg(r.ok ? ok : r.errore); router.refresh();
  }
  const b = (k: string, base = "bg-slate-800") => `rounded px-2 py-1 text-xs ${conf === k ? "bg-amber-400 text-slate-950" : base}`;
  return (
    <span className="flex flex-wrap items-center justify-end gap-1">
      {admin && stato === "attivo" && <>
        <button onClick={() => fai("m", "admin_u21_presenza", { p_u21: id, p_delta: -1 }, "−1", false)} className={b("m")}>−1</button>
        <button onClick={() => fai("p", "admin_u21_presenza", { p_u21: id, p_delta: 1 }, "+1 presenza", false)} className={b("p")}>+1 presenza</button>
      </>}
      {mio && stato === "promosso" && !contratto && <>
        <select value={anni} onChange={(e) => setAnni(+e.target.value)} className="rounded bg-slate-800 px-1 py-1 text-xs">{[1, 2, 3].map((n) => <option key={n} value={n}>{n}a</option>)}</select>
        <button onClick={() => fai("c", "contratto_u21", { p_u21: id, p_anni: anni }, "Contratto firmato ✓")} className={b("c", "bg-sky-500 text-slate-950")}>{conf === "c" ? "Confermi?" : `Contratto (stip. ${quotazione})`}</button>
      </>}
      {mio && !contratto && (
        <button onClick={() => fai("s", "svincola_u21", { p_u21: id }, "Svincolato")} className={b("s", "bg-slate-800 text-rose-300")}>{conf === "s" ? "Confermi?" : "Svincola"}</button>
      )}
      {msg && <span className="w-full text-right text-[11px] text-amber-300">{msg}</span>}
    </span>
  );
}
