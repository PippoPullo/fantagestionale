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

type Libero = { id: number; nome: string; ruoli: string; quotazione: number; squadra_a: string | null };

export function Asta({ squadre, giocatori }: { squadre: { id: number; nome: string }[]; giocatori: Libero[] }) {
  const router = useRouter();
  const [cerca, setCerca] = useState("");
  const [g, setG] = useState<Libero | null>(null);
  const [sq, setSq] = useState(squadre[0]?.id ?? 0);
  const [prezzo, setPrezzo] = useState(1);
  const [anni, setAnni] = useState(1);
  const [u21, setU21] = useState(false);
  const [conf, setConf] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const trovati = cerca.length >= 2 ? giocatori.filter((x) => x.nome.toLowerCase().includes(cerca.toLowerCase())).slice(0, 8) : [];
  return (
    <div className="space-y-2 text-sm">
      {g ? (
        <p className="flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2">
          <span><b>{g.nome}</b> <span className="text-xs text-slate-400">{g.ruoli} · {g.squadra_a ?? ""} · quotazione {g.quotazione}</span></span>
          <button onClick={() => { setG(null); setConf(false); }} className="text-xs text-sky-300">cambia</button>
        </p>
      ) : (
        <div>
          <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="cerca il giocatore (almeno 2 lettere)" className="w-full rounded-lg bg-slate-800 px-3 py-2" />
          {trovati.length > 0 && (
            <ul className="mt-1 divide-y divide-slate-800 rounded-lg border border-slate-800">
              {trovati.map((x) => (
                <li key={x.id}><button onClick={() => { setG(x); setCerca(""); }} className="w-full px-3 py-1.5 text-left">{x.nome} <span className="text-xs text-slate-500">{x.ruoli} · {x.squadra_a ?? ""} · {x.quotazione}</span></button></li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <select value={sq} onChange={(e) => { setSq(+e.target.value); setConf(false); }} className="flex-1 rounded-lg bg-slate-800 px-2 py-2">{squadre.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
        <label className="flex items-center gap-1">prezzo <input type="number" min={0} value={prezzo} onChange={(e) => { setPrezzo(parseInt(e.target.value || "0", 10)); setConf(false); }} className="w-20 rounded-lg bg-slate-800 px-2 py-2 tabular-nums" /></label>
        {!u21 && (
          <select value={anni} onChange={(e) => { setAnni(+e.target.value); setConf(false); }} className="rounded-lg bg-slate-800 px-2 py-2">
            <option value={1}>1 anno</option><option value={2}>2 anni</option><option value={3}>3 anni</option>
          </select>
        )}
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={u21} onChange={(e) => { setU21(e.target.checked); setConf(false); }} /> asta U21</label>
      </div>
      <button disabled={!g} onClick={async () => {
        if (!g) return;
        if (!conf) { setConf(true); return; }
        const r = await chiama<{ cassa?: number; budget_rimasto?: number }>("admin_asta", { p_giocatore: g.id, p_squadra: sq, p_prezzo: prezzo, p_anni: anni, p_u21: u21 });
        setConf(false);
        if (!r.ok) { setMsg(r.errore); return; }
        setMsg(u21 ? `✓ ${g.nome} nella rosa U21 (budget U21 rimasto ${r.dati.budget_rimasto})` : `✓ ${g.nome} firmato (cassa ora ${r.dati.cassa})`);
        setG(null); setPrezzo(1); setAnni(1); router.refresh();
      }} className={`rounded-lg px-3 py-2 font-semibold disabled:opacity-40 ${conf ? "bg-amber-400 text-slate-950" : "bg-sky-500 text-slate-950"}`}>
        {conf ? `Confermi ${g?.nome} a ${prezzo}?` : "Registra l'acquisto"}
      </button>
      {msg && <p className="text-xs text-amber-300">{msg}</p>}
    </div>
  );
}

type Passo = { chiave: string; data: string; descrizione: string; eseguita: boolean; dovuta: boolean } | undefined;

export function FineStagione({ chiusura, apertura }: { chiusura: Passo; apertura: Passo }) {
  const router = useRouter();
  const [conf, setConf] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const passo = (p: Passo, fn: string, testo: string, prima?: boolean) => {
    if (!p) return null;
    const stato = p.eseguita ? "✓ fatta" : !p.dovuta ? `dal ${new Date(p.data).toLocaleDateString("it-IT")}` : prima === false ? "prima la chiusura" : "";
    return (
      <div className="flex items-center justify-between gap-2 py-2">
        <div><p className="font-semibold">{testo}</p><p className="text-xs text-slate-400">{p.descrizione}</p></div>
        {stato ? <span className="shrink-0 text-xs text-slate-400">{stato}</span> : (
          <button onClick={async () => {
            if (conf !== fn) { setConf(fn); return; }
            const r = await chiama<Record<string, unknown>>(fn, {});
            setConf(null); setMsg(r.ok ? `✓ ${JSON.stringify(r.dati)}` : r.errore); router.refresh();
          }} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold ${conf === fn ? "bg-amber-400 text-slate-950" : "bg-sky-500 text-slate-950"}`}>
            {conf === fn ? "Confermi? Non si torna indietro" : "Esegui"}
          </button>
        )}
      </div>
    );
  };
  return (
    <div className="divide-y divide-slate-800 text-sm">
      {passo(chiusura, "chiusura_30_giugno", "30 giugno")}
      {passo(apertura, "apertura_1_luglio", "1° luglio", chiusura?.eseguita)}
      <p className="pt-2 text-xs text-slate-500">Ogni passo si esegue una sola volta. Chi resta con la cassa negativa al 30 giugno perde d&apos;ufficio il giocatore più quotato (incassa metà del prezzo diviso gli anni di contratto) finché non torna in positivo, e prende 3 punti di penalità. Il 1° luglio i contratti scaduti si chiudono, i rinnovi partono e gli anni residui scendono di 1.</p>
      {msg && <p className="pt-1 text-xs text-amber-300">{msg}</p>}
    </div>
  );
}

export function ProvaPosta({ attiva }: { attiva: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="text-sm">
      <p className={attiva ? "text-emerald-400" : "text-amber-300"}>{attiva ? "✓ Notifiche attive: partono dalla tua Gmail a ogni proposta, risposta e votazione, e la copia va subito nel Cestino." : "Notifiche spente: mancano POSTA_UTENTE e POSTA_PASSWORD su Vercel (la tua Gmail e la sua password per le app)."}</p>
      {attiva && (
        <button onClick={async () => {
          setMsg("invio…");
          const r = await fetch("/api/notifica/prova", { method: "POST" }).then((x) => x.json()).catch(() => ({ ok: false, errore: "errore di rete" }));
          setMsg(r.ok ? "Inviata: controlla la tua casella ✓" : r.errore);
        }} className="mt-2 rounded-lg bg-sky-500 px-3 py-2 font-semibold text-slate-950">📬 Mandami una mail di prova</button>
      )}
      {msg && <p className="mt-1 text-xs text-amber-300">{msg}</p>}
    </div>
  );
}

export function Stadio({ squadre, costi }: { squadre: { id: number; nome: string; livello: string }[]; costi: Record<string, number> }) {
  const router = useRouter();
  const LIV = ["Nessuno", "Piccolo", "Medio", "Grande"];
  const [sq, setSq] = useState(squadre[0]?.id ?? 0);
  const att = squadre.find((x) => x.id === sq)?.livello ?? "Nessuno";
  const possibili = LIV.slice(LIV.indexOf(att) + 1);
  const [liv, setLiv] = useState(possibili[0] ?? "");
  const [conf, setConf] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const costo = (costi[liv] ?? 0) - (costi[att] ?? 0);
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <select value={sq} onChange={(e) => { setSq(+e.target.value); setConf(false); const a = squadre.find((x) => x.id === +e.target.value)?.livello ?? "Nessuno"; setLiv(LIV[LIV.indexOf(a) + 1] ?? ""); }} className="flex-1 rounded-lg bg-slate-800 px-2 py-2">
          {squadre.map((s) => <option key={s.id} value={s.id}>{s.nome} ({s.livello})</option>)}
        </select>
        {possibili.length ? (
          <select value={liv} onChange={(e) => { setLiv(e.target.value); setConf(false); }} className="rounded-lg bg-slate-800 px-2 py-2">{possibili.map((l) => <option key={l} value={l}>{l}</option>)}</select>
        ) : <span className="text-xs text-slate-400">già al massimo</span>}
      </div>
      {possibili.length > 0 && (
        <button onClick={async () => {
          if (!conf) { setConf(true); return; }
          const r = await chiama("admin_stadio", { p_squadra: sq, p_livello: liv });
          setConf(false); setMsg(r.ok ? "Stadio potenziato ✓" : r.errore); router.refresh();
        }} className={`rounded-lg px-3 py-2 font-semibold ${conf ? "bg-amber-400 text-slate-950" : "bg-sky-500 text-slate-950"}`}>{conf ? `Confermi? Paga ${costo}` : `Porta a ${liv} (costa ${costo})`}</button>
      )}
      {msg && <p className="text-xs text-amber-300">{msg}</p>}
    </div>
  );
}

export function Penalita({ squadre }: { squadre: { id: number; nome: string }[] }) {
  const router = useRouter();
  const [sq, setSq] = useState(squadre[0]?.id ?? 0);
  const [punti, setPunti] = useState(1);
  const [motivo, setMotivo] = useState("");
  const [conf, setConf] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-2">
        <select value={sq} onChange={(e) => { setSq(+e.target.value); setConf(false); }} className="flex-1 rounded-lg bg-slate-800 px-2 py-2">{squadre.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
        <input type="number" value={punti} onChange={(e) => { setPunti(parseInt(e.target.value || "0", 10)); setConf(false); }} className="w-20 rounded-lg bg-slate-800 px-2 py-2 tabular-nums" />
      </div>
      <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="motivo (es. quota pagata in ritardo, decisione dei partecipanti)" className="w-full rounded-lg bg-slate-800 px-3 py-2" />
      <button onClick={async () => {
        if (!conf) { setConf(true); return; }
        const r = await chiama("admin_penalita", { p_squadra: sq, p_punti: punti, p_motivo: motivo });
        setConf(false); setMsg(r.ok ? "Registrata ✓" : r.errore); if (r.ok) { setMotivo(""); router.refresh(); }
      }} className={`rounded-lg px-3 py-2 font-semibold ${conf ? "bg-amber-400 text-slate-950" : "bg-sky-500 text-slate-950"}`}>{conf ? `Confermi ${punti} punti?` : "Registra"}</button>
      {msg && <span className="ml-2 text-xs text-amber-300">{msg}</span>}
    </div>
  );
}
