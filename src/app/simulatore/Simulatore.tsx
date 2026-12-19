"use client";
import { useMemo, useState } from "react";

// Simulatore "cosa succede se": tutto si calcola nel browser, nessuna scrittura nel database.
// Le regole sono le stesse del sito (bonus alla firma, costo svincolo, luxury tax, 55 anni, rate stipendi).

type Sq = { id: number; nome: string; cassa: number; monte: number; anni: number; stadio: string };
type Ct = { id: number; giocatore_id: number; nome: string; ruoli: string; squadra_id: number; in_prestito_a: number | null; pct: number;
  stipendio: number; quotazione: number; anni: number; anni_residui: number; rinnovato: boolean; invernale: boolean; fuori: boolean };
type Lib = { id: number; nome: string; ruoli: string; quotazione: number };
type Rata = { paga_id: number; riceve_id: number; importo: number; scadenza: string };

type Mossa =
  | { k: "svincola"; c: Ct }
  | { k: "cedi"; c: Ct; crediti: number }
  | { k: "asta"; g: Lib; prezzo: number; anni: number }
  | { k: "prendi"; c: Ct; crediti: number }
  | { k: "rinnova"; c: Ct; anni: number };

const bonus = (stip: number) => { const r = stip % 10, b = Math.floor(stip / 10); return Math.max(1, r > 5 ? b + 1 : b); };
const meta = (x: number) => Math.ceil(x / 2);

export default function Simulatore({ squadre, contratti, liberi, regole, stagione, rate, fatte, mia }: {
  squadre: Sq[]; contratti: Ct[]; liberi: Lib[]; regole: Record<string, number>; stagione: number; rate: Rata[]; fatte: string[]; mia: number | null;
}) {
  const [sqId, setSqId] = useState<number>(mia ?? squadre[0]?.id ?? 0);
  const [mosse, setMosse] = useState<Mossa[]>([]);
  const [cerca, setCerca] = useState("");
  const [prezzo, setPrezzo] = useState(10);
  const [anniAsta, setAnniAsta] = useState(2);
  const [crediti, setCrediti] = useState(0);

  const sq = squadre.find((s) => s.id === sqId)!;
  const oggi = new Date();
  const rata1Passata = fatte.includes("rata1_feb") || oggi >= new Date(stagione + 1, 1, 1);
  const cap = regole.salary_cap ?? 380, maxAnni = regole.monte_anni ?? 55, tranche = regole.tranche ?? 120;
  const tranchePrima30 = ["tranche_gen", "tranche_apr"].filter((k) => !fatte.includes(k)).length + 1; // + quella del 30 giugno
  const manut = sq?.stadio && sq.stadio !== "Nessuno" ? regole[`stadio_${sq.stadio.toLowerCase()}_manut`] ?? 0 : 0;
  const fine = new Date(stagione + 1, 5, 30);

  const rosa = useMemo(() => contratti.filter((c) => c.squadra_id === sqId || c.in_prestito_a === sqId), [contratti, sqId]);
  const toccati = new Set(mosse.flatMap((m) => ("c" in m ? [m.c.id] : [])));

  // quota di stipendio che pesa sulla squadra (prestiti divisi in percentuale)
  const quota = (c: Ct) => (c.fuori ? 0 : c.in_prestito_a === sqId ? (c.stipendio * c.pct) / 100 : c.in_prestito_a ? (c.stipendio * (100 - c.pct)) / 100 : c.stipendio);

  function calcola(lista: Mossa[]) {
    let cassa = sq.cassa, monte = sq.monte, anni = sq.anni, stipDaPagare = 0;
    const via = new Set<number>();
    for (const m of lista) {
      if (m.k === "svincola") {
        const costo = Math.max(0, m.c.stipendio * m.c.anni_residui - (rata1Passata && !m.c.invernale ? meta(m.c.stipendio) : 0));
        cassa -= costo; monte -= quota(m.c); anni -= m.c.anni; via.add(m.c.id);
      } else if (m.k === "cedi") {
        cassa += m.crediti; monte -= quota(m.c); anni -= m.c.anni; via.add(m.c.id);
      } else if (m.k === "asta") {
        cassa -= m.prezzo + bonus(m.g.quotazione); monte += m.g.quotazione; anni += m.anni;
        stipDaPagare += (rata1Passata ? 0 : meta(m.g.quotazione)) + meta(m.g.quotazione);
      } else if (m.k === "prendi") {
        cassa -= m.crediti; monte += m.c.stipendio; anni += m.c.anni;
        stipDaPagare += (rata1Passata || m.c.invernale ? 0 : meta(m.c.stipendio)) + meta(m.c.stipendio);
      } else if (m.k === "rinnova") {
        cassa -= bonus(m.c.quotazione); anni += m.anni;
      }
    }
    // stipendi ancora da pagare in stagione per chi resta in rosa
    for (const c of rosa) {
      if (via.has(c.id) || c.fuori) continue;
      const q = c.in_prestito_a === sqId ? c.pct / 100 : c.in_prestito_a ? (100 - c.pct) / 100 : 1;
      stipDaPagare += Math.round(((rata1Passata || c.invernale ? 0 : meta(c.stipendio)) + meta(c.stipendio)) * q);
    }
    const rateNette = rate.filter((r) => new Date(r.scadenza) <= fine).reduce((t, r) => t + (r.riceve_id === sqId ? r.importo : r.paga_id === sqId ? -r.importo : 0), 0);
    const lux = monte > cap ? Math.max(regole.luxury_min ?? 10, Math.ceil(((monte - cap) * (regole.luxury_pct ?? 50)) / 100 - 1e-9)) : 0;
    const al30 = cassa + tranche * tranchePrima30 - stipDaPagare - manut - lux + rateNette;
    return { cassa, monte, anni, lux, al30, stipDaPagare };
  }
  const prima = calcola([]);
  const dopo = calcola(mosse);

  const aggiungi = (m: Mossa) => { setMosse([...mosse, m]); setCerca(""); setCrediti(0); };
  const togli = (i: number) => setMosse(mosse.filter((_, j) => j !== i));

  const trovatiLiberi = cerca.length >= 2 ? liberi.filter((g) => g.nome.toLowerCase().includes(cerca.toLowerCase())).slice(0, 6) : [];
  const trovatiAltri = cerca.length >= 2 ? contratti.filter((c) => c.squadra_id !== sqId && c.in_prestito_a !== sqId && !toccati.has(c.id) && c.nome.toLowerCase().includes(cerca.toLowerCase())).slice(0, 6) : [];
  const nomeSq = Object.fromEntries(squadre.map((s) => [s.id, s.nome]));

  const riga = (t: string, a: number, b: number, male?: boolean, unita = "") => (
    <tr key={t} className="border-t border-slate-800">
      <td className="py-1.5 pr-2">{t}</td>
      <td className="px-2 text-right tabular-nums text-slate-400">{Math.round(a)}{unita}</td>
      <td className={`px-2 text-right font-semibold tabular-nums ${male ? "text-rose-400" : b !== a ? "text-sky-300" : ""}`}>{Math.round(b)}{unita}</td>
      <td className={`pl-2 text-right text-xs tabular-nums ${b - a > 0 ? "text-emerald-400" : b - a < 0 ? "text-rose-400" : "text-slate-600"}`}>{b !== a ? `${b - a > 0 ? "+" : ""}${Math.round(b - a)}` : "–"}</td>
    </tr>
  );

  const avvisi: string[] = [];
  if (dopo.cassa < 0) avvisi.push("Cassa negativa: mercato bloccato finché non torni in positivo (art. E5.5). L'ultima mossa non si potrebbe fare.");
  if (dopo.anni > maxAnni) avvisi.push(`Monte contratti oltre ${maxAnni} anni: l'app bloccherebbe l'operazione.`);
  if (dopo.al30 < 0) avvisi.push("Al 30 giugno la cassa stimata va sotto zero: scatterebbero gli svincoli d'ufficio e 3 punti di penalità.");
  if (dopo.lux > 0) avvisi.push(`Sopra il salary cap: luxury tax stimata ${dopo.lux} al 30 giugno.`);

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm">
        Squadra
        <select value={sqId} onChange={(e) => { setSqId(+e.target.value); setMosse([]); }} className="flex-1 rounded-lg bg-slate-800 px-2 py-2">
          {squadre.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
      </label>

      <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase text-slate-400"><tr><th className="text-left"></th><th className="px-2 text-right">oggi</th><th className="px-2 text-right">dopo</th><th className="pl-2 text-right">diff</th></tr></thead>
          <tbody>
            {riga("Cassa", prima.cassa, dopo.cassa, dopo.cassa < 0)}
            {riga(`Stipendi (cap ${cap})`, prima.monte, dopo.monte, dopo.monte > cap)}
            {riga("Luxury tax stimata", prima.lux, dopo.lux)}
            {riga(`Anni di contratto (max ${maxAnni})`, prima.anni, dopo.anni, dopo.anni > maxAnni)}
            {riga("Cassa stimata al 30 giugno", prima.al30, dopo.al30, dopo.al30 < 0)}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-slate-500">Stima al 30 giugno = cassa + tranche che restano − stipendi ancora da pagare − manutenzione stadio − luxury tax ± rate dei conguagli. Non conta aste e mercato futuri.</p>
        {avvisi.length > 0 && <ul className="mt-2 space-y-1 text-xs text-amber-300">{avvisi.map((a, i) => <li key={i}>⚠️ {a}</li>)}</ul>}
      </section>

      {mosse.length > 0 && (
        <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
          <p className="mb-1 text-xs font-semibold text-slate-400">LE TUE MOSSE</p>
          <ul className="divide-y divide-slate-800 text-sm">
            {mosse.map((m, i) => (
              <li key={i} className="flex items-center justify-between py-1.5">
                <span>
                  {m.k === "svincola" && `👋 Svincoli ${m.c.nome}`}
                  {m.k === "cedi" && `➡️ Cedi ${m.c.nome}${m.crediti ? ` per ${m.crediti} crediti` : ""}`}
                  {m.k === "asta" && `🔨 Compri all'asta ${m.g.nome} a ${m.prezzo} (${m.anni} anni, stipendio ${m.g.quotazione})`}
                  {m.k === "prendi" && `⬅️ Prendi ${m.c.nome} da ${nomeSq[m.c.squadra_id]}${m.crediti ? ` pagando ${m.crediti}` : ""}`}
                  {m.k === "rinnova" && `✍️ Rinnovi ${m.c.nome} per ${m.anni} anni (bonus ${bonus(m.c.quotazione)})`}
                </span>
                <button onClick={() => togli(i)} className="px-2 text-slate-400">✕</button>
              </li>
            ))}
          </ul>
          <button onClick={() => setMosse([])} className="mt-2 text-xs text-sky-300">Ricomincia</button>
        </section>
      )}

      <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
        <p className="mb-2 text-xs font-semibold text-slate-400">LA TUA ROSA: SVINCOLA, CEDI O RINNOVA</p>
        <label className="mb-2 flex items-center gap-2 text-xs text-slate-400">Crediti per le cessioni/acquisti
          <input type="number" min={0} value={crediti} onChange={(e) => setCrediti(parseInt(e.target.value || "0", 10))} className="w-20 rounded bg-slate-800 px-2 py-1 tabular-nums text-slate-100" />
        </label>
        <ul className="max-h-80 divide-y divide-slate-800 overflow-y-auto text-sm">
          {rosa.filter((c) => !toccati.has(c.id)).sort((a, b) => b.stipendio - a.stipendio).map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-1 py-1.5">
              <span className="min-w-0 flex-1 truncate">{c.nome} <span className="text-[11px] text-slate-500">stip {c.stipendio} · {c.anni}a{c.in_prestito_a ? " · prestito" : ""}</span></span>
              {!c.in_prestito_a && c.squadra_id === sqId && <>
                <button onClick={() => aggiungi({ k: "svincola", c })} className="rounded bg-slate-800 px-2 py-1 text-xs">Svincola</button>
                <button onClick={() => aggiungi({ k: "cedi", c, crediti })} className="rounded bg-slate-800 px-2 py-1 text-xs">Cedi</button>
                {c.anni_residui === 1 && !c.rinnovato && [1, 2, 3].map((n) => (
                  <button key={n} onClick={() => aggiungi({ k: "rinnova", c, anni: n })} className="rounded bg-slate-800 px-2 py-1 text-xs">+{n}a</button>
                ))}
              </>}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
        <p className="mb-2 text-xs font-semibold text-slate-400">AGGIUNGI UN GIOCATORE</p>
        <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="cerca (almeno 2 lettere)" className="w-full rounded-lg bg-slate-800 px-3 py-2 text-sm" />
        {trovatiLiberi.length > 0 && (
          <div className="mt-2">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              Svincolati, all&apos;asta: prezzo <input type="number" min={0} value={prezzo} onChange={(e) => setPrezzo(parseInt(e.target.value || "0", 10))} className="w-16 rounded bg-slate-800 px-1 py-0.5 text-slate-100" />
              <select value={anniAsta} onChange={(e) => setAnniAsta(+e.target.value)} className="rounded bg-slate-800 px-1 py-0.5 text-slate-100"><option value={1}>1 anno</option><option value={2}>2 anni</option><option value={3}>3 anni</option></select>
            </div>
            <ul className="divide-y divide-slate-800 text-sm">
              {trovatiLiberi.map((g) => (
                <li key={g.id}><button onClick={() => aggiungi({ k: "asta", g, prezzo, anni: anniAsta })} className="w-full py-1.5 text-left">🔨 {g.nome} <span className="text-xs text-slate-500">{g.ruoli} · stipendio {g.quotazione}</span></button></li>
              ))}
            </ul>
          </div>
        )}
        {trovatiAltri.length > 0 && (
          <div className="mt-2">
            <p className="mb-1 text-xs text-slate-400">Di altre squadre, in scambio (paghi i crediti indicati sopra):</p>
            <ul className="divide-y divide-slate-800 text-sm">
              {trovatiAltri.map((c) => (
                <li key={c.id}><button onClick={() => aggiungi({ k: "prendi", c, crediti })} className="w-full py-1.5 text-left">⬅️ {c.nome} <span className="text-xs text-slate-500">{nomeSq[c.squadra_id]} · stip {c.stipendio} · {c.anni}a</span></button></li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
