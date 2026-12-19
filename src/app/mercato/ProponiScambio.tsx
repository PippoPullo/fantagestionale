"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { chiama, notifica } from "@/lib/azioni";

export type Riga = { id: number; nome: string; ruoli: string; quotazione: number; stipendio: number; anni: number; squadra_id: number };
type Squadra = { id: number; nome: string };
type Anteprima = { valore_da: number; valore_a: number; differenza: number; automatico: boolean };

export default function ProponiScambio({ mia, squadre, contratti, chiedi }: { mia: number; squadre: Squadra[]; contratti: Riga[]; chiedi?: number }) {
  const router = useRouter();
  const iniziale = chiedi ? contratti.find((c) => c.id === chiedi) : undefined;
  const [altra, setAltra] = useState<number>(iniziale?.squadra_id ?? squadre.find((s) => s.id !== mia)?.id ?? 0);
  const [miei, setMiei] = useState<number[]>([]);
  const [suoi, setSuoi] = useState<number[]>(iniziale ? [iniziale.id] : []);
  const [cong, setCong] = useState(0);
  const [nota, setNota] = useState("");
  const [rate, setRate] = useState(1);
  const [ant, setAnt] = useState<Anteprima | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fatto, setFatto] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);

  const rosaMia = useMemo(() => contratti.filter((c) => c.squadra_id === mia), [contratti, mia]);
  const rosaAltra = useMemo(() => contratti.filter((c) => c.squadra_id === altra), [contratti, altra]);

  useEffect(() => {
    if (!miei.length && !suoi.length) { setAnt(null); setErr(null); return; }
    const t = setTimeout(async () => {
      const r = await chiama<Anteprima>("anteprima_scambio", { p_a_squadra: altra, p_miei: miei, p_suoi: suoi, p_conguaglio: cong });
      if (r.ok) { setAnt(r.dati); setErr(null); } else { setAnt(null); setErr(r.errore); }
    }, 350);
    return () => clearTimeout(t);
  }, [altra, miei, suoi, cong]);

  const toggle = (lista: number[], set: (v: number[]) => void, id: number) => set(lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);

  async function invia() {
    setAttesa(true);
    const r = await chiama<{ id?: number }>("proponi_scambio", { p_a_squadra: altra, p_miei: miei, p_suoi: suoi, p_conguaglio: cong, p_nota: nota, p_rate: cong === 0 ? 1 : rate });
    setAttesa(false);
    if (!r.ok) { setErr(r.errore); return; }
    notifica(r.dati?.id);
    setFatto("Proposta inviata: la vede l'altra squadra in Mercato."); setMiei([]); setSuoi([]); setCong(0); setNota(""); setRate(1);
    router.refresh();
  }

  const Lista = ({ righe, sel, onTog }: { righe: Riga[]; sel: number[]; onTog: (id: number) => void }) => (
    <ul className="max-h-64 divide-y divide-slate-800 overflow-y-auto rounded-lg border border-slate-800 text-sm">
      {righe.sort((a, b) => b.quotazione - a.quotazione).map((c) => (
        <li key={c.id}>
          <label className={`flex cursor-pointer items-center gap-2 px-2 py-1.5 ${sel.includes(c.id) ? "bg-sky-950" : ""}`}>
            <input type="checkbox" checked={sel.includes(c.id)} onChange={() => onTog(c.id)} />
            <span className="flex-1 truncate">{c.nome} <span className="text-[11px] text-slate-500">{c.ruoli}</span></span>
            <span className="text-xs tabular-nums text-slate-400">val {c.quotazione} · stip {c.stipendio} · {c.anni}a</span>
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <span>Con</span>
        <select value={altra} onChange={(e) => { setAltra(+e.target.value); setSuoi([]); }} className="flex-1 rounded-lg bg-slate-800 px-2 py-2">
          {squadre.filter((s) => s.id !== mia).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><p className="mb-1 text-xs font-semibold text-slate-400">DAI</p><Lista righe={rosaMia} sel={miei} onTog={(id) => toggle(miei, setMiei, id)} /></div>
        <div><p className="mb-1 text-xs font-semibold text-slate-400">CHIEDI</p><Lista righe={rosaAltra} sel={suoi} onTog={(id) => toggle(suoi, setSuoi, id)} /></div>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        Conguaglio in crediti
        <input type="number" value={cong} onChange={(e) => setCong(parseInt(e.target.value || "0", 10))} className="w-24 rounded-lg bg-slate-800 px-2 py-1.5 tabular-nums" />
        <span className="text-xs text-slate-500">positivo = lo paghi tu, negativo = lo ricevi</span>
      </label>
      {cong !== 0 && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Pagamento
          <select value={rate} onChange={(e) => setRate(+e.target.value)} className="rounded-lg bg-slate-800 px-2 py-1.5">
            <option value={1}>tutto subito</option>
            <option value={2}>in 2 rate</option>
            <option value={4}>in 4 rate</option>
            <option value={6}>in 6 rate</option>
          </select>
          {rate > 1 && (
            <span className="text-xs text-slate-500">
              1ª rata subito ({Math.floor(Math.abs(cong) / rate) + (Math.abs(cong) % rate)}), poi {rate - 1} da {Math.floor(Math.abs(cong) / rate)} alle prossime tranche (1/10, 1/1, 1/4, 30/6)
            </span>
          )}
        </label>
      )}
      <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="nota per l'altra squadra (facoltativa)" className="w-full rounded-lg bg-slate-800 px-3 py-2 text-sm" />
      {ant && (
        <p className={`rounded-lg px-3 py-2 text-sm ${ant.automatico ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>
          Valore che dai {ant.valore_da + Math.max(cong, 0)} · che ricevi {ant.valore_a + Math.max(-cong, 0)} · differenza <b>{ant.differenza}</b>.{" "}
          {ant.automatico ? "Entro 10: se accettano è subito valido." : "Oltre 10: dopo l'accettazione serve il voto degli altri (art. M3.2)."}
        </p>
      )}
      {err && <p className="text-sm text-rose-400">{err}</p>}
      {fatto && <p className="text-sm text-emerald-400">{fatto}</p>}
      <button disabled={attesa || !ant} onClick={invia} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-40">
        {attesa ? "Invio…" : "Invia la proposta"}
      </button>
    </div>
  );
}
