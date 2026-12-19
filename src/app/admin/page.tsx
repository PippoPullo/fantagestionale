import Link from "next/link";
import { Suspense } from "react";
import { Caricamento, Scheda } from "@/components/ui";
import { leggi } from "@/lib/db";
import { squadre } from "@/lib/dati";
import { utenteCorrente } from "@/lib/sessione";
import { clientAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";
import type { Movimento } from "@/lib/tipi";
import { Asta, Correzione, EseguiScadenze, FineStagione, Penalita, ProvaPosta, Stadio, Storna } from "./Pannello";
import { regole } from "@/lib/dati";
import { postaAttiva } from "@/lib/posta";
import { giocatori } from "@/lib/dati";

export const metadata = { title: "Pannello admin" };

type Scad = { chiave: string; data: string; descrizione: string; eseguita: boolean; dovuta: boolean };
type Reg = { id: number; user_id: string | null; azione: string; creato_il: string };

async function Contenuto() {
  const { profilo } = await utenteCorrente();
  if (profilo?.ruolo !== "admin") return <p className="text-sm text-slate-400">Pagina riservata all&apos;admin.</p>;
  const admin = clientAdmin();
  const [rg, sq, gioc, liberi, mov, reg, { data: scad }, utenti] = await Promise.all([
    regole(),
    squadre(),
    giocatori(),
    leggi<{ giocatore_id: number }>("contratti", { eq: { stato: "attivo" } }),
    leggi<Movimento & { storno_di: number | null }>("movimenti", { order: [["creato_il", false]], limit: 40 }),
    leggi<Reg>("registro", { order: [["creato_il", false]], limit: 40 }),
    supabase.rpc("scadenze_calendario"),
    admin ? admin.auth.admin.listUsers({ perPage: 200 }) : Promise.resolve({ data: { users: [] } }),
  ]);
  const nome = Object.fromEntries(sq.map((s) => [s.id, s.nome]));
  const email = Object.fromEntries((utenti.data?.users ?? []).map((u) => [u.id, u.email ?? ""]));
  const stornati = new Set(mov.filter((m) => m.storno_di).map((m) => m.storno_di));
  const sc = (scad ?? []) as Scad[];
  const FINE = ["chiusura_30giu", "apertura_1lug"];
  const presi = new Set(liberi.map((c) => c.giocatore_id));
  const svincolati = gioc.filter((g) => !presi.has(g.id)).map((g) => ({ id: g.id, nome: g.nome, ruoli: g.ruoli, quotazione: g.quotazione, squadra_a: g.squadra_a }));
  const fmt = (d: string) => new Date(d).toLocaleString("it-IT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <Scheda titolo="📅 Scadenze della stagione">
        <ul className="divide-y divide-slate-800 text-sm">
          {sc.map((s) => (
            <li key={s.chiave} className="flex items-center justify-between py-1.5">
              <span>{new Date(s.data).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" })} · {s.descrizione}</span>
              <span className={`text-xs ${s.eseguita ? "text-emerald-400" : s.dovuta ? "text-amber-300" : "text-slate-500"}`}>{s.eseguita ? "✓ fatta" : s.dovuta ? "da fare" : "in arrivo"}</span>
            </li>
          ))}
        </ul>
        <EseguiScadenze dovute={sc.filter((s) => s.dovuta && !s.eseguita && !FINE.includes(s.chiave)).length} />
        <p className="mt-2 text-xs text-slate-500">Tranche, rata del 1° febbraio e rate dei conguagli partono da sole ogni mattina. I due passi di fine stagione si fanno col pulsante qui sotto.</p>
      </Scheda>

      <Scheda titolo="🔨 Esito dell'asta">
        <p className="mb-2 text-xs text-slate-400">Dopo ogni asta dal vivo: giocatore, squadra, prezzo e anni. Escono subito prezzo e bonus alla firma (10% dello stipendio); lo stipendio è la quotazione di oggi. Se la squadra ha la cassa negativa o supererebbe 55 anni l&apos;app blocca: si passa al secondo offerente.</p>
        <Asta squadre={sq.map((s) => ({ id: s.id, nome: s.nome }))} giocatori={svincolati} />
      </Scheda>

      <Scheda titolo="🏁 Fine stagione">
        <FineStagione
          chiusura={sc.find((s) => s.chiave === "chiusura_30giu")}
          apertura={sc.find((s) => s.chiave === "apertura_1lug")}
        />
      </Scheda>

      <Scheda titolo="🗳️ Scambi in votazione"><p className="text-sm">L&apos;esito si registra nella pagina <Link href="/mercato" className="text-sky-300 underline">Mercato</Link>, sotto la proposta.</p></Scheda>

      <Scheda titolo="🏟️ Potenziamento stadio">
        <p className="mb-2 text-xs text-slate-400">Deciso fuori dall&apos;app: si sale di livello pagando la differenza tra i costi (art. S2.3).</p>
        <Stadio squadre={sq.map((s) => ({ id: s.id, nome: s.nome, livello: s.stadio_livello }))} costi={{ Nessuno: 0, Piccolo: rg.stadio_piccolo_costo, Medio: rg.stadio_medio_costo, Grande: rg.stadio_grande_costo }} />
      </Scheda>

      <Scheda titolo="⚖️ Penalità in punti">
        <p className="mb-2 text-xs text-slate-400">Punti tolti in classifica (es. quota in ritardo, casi decisi dai partecipanti). Un numero negativo li restituisce.</p>
        <Penalita squadre={sq.map((s) => ({ id: s.id, nome: s.nome }))} />
      </Scheda>

      <Scheda titolo="✏️ Correzione di cassa">
        <p className="mb-2 text-xs text-slate-400">Positivo = entrata, negativo = uscita. Resta nello storico con il motivo.</p>
        <Correzione squadre={sq.map((s) => ({ id: s.id, nome: s.nome }))} />
      </Scheda>

      <Scheda titolo="💶 Ultimi movimenti">
        <ul className="divide-y divide-slate-800 text-sm">
          {mov.map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-1.5">
              <span className={`w-12 shrink-0 text-right tabular-nums ${m.importo >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{m.importo > 0 ? "+" : ""}{m.importo}</span>
              <span className="min-w-0 flex-1 truncate">{nome[m.squadra_id]} · {m.descrizione}</span>
              <span className="shrink-0 text-[11px] text-slate-500">{fmt(m.creato_il)}</span>
              {!m.storno_di && !stornati.has(m.id) && <Storna id={m.id} />}
            </li>
          ))}
        </ul>
      </Scheda>

      <Scheda titolo="📒 Registro attività">
        <ul className="divide-y divide-slate-800 text-xs">
          {reg.map((r) => (
            <li key={r.id} className="flex gap-2 py-1"><span className="shrink-0 text-slate-500">{fmt(r.creato_il)}</span><span className="flex-1">{r.azione}</span><span className="shrink-0 text-slate-500">{r.user_id ? email[r.user_id]?.split("@")[0] : "sistema"}</span></li>
          ))}
        </ul>
      </Scheda>

      <Scheda titolo="📧 Notifiche email">
        <ProvaPosta attiva={postaAttiva()} />
      </Scheda>

      <Scheda titolo="💾 Esporta e inviti">
        <div className="flex flex-wrap gap-2">
          <a href="/api/export" className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950">⬇️ Scarica tutto in Excel</a>
          <Link href="/area" className="rounded-lg bg-slate-800 px-3 py-2 text-sm">✉️ Inviti</Link>
        </div>
        <p className="mt-2 text-xs text-slate-500">Il file Excel contiene squadre, classifica, rose, movimenti e operazioni: vale anche come copia di sicurezza.</p>
      </Scheda>
    </>
  );
}

export default function Admin() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-24 pt-5">
      <h1 className="text-2xl font-bold">🛠️ Pannello admin</h1>
      <Suspense fallback={<Caricamento />}><Contenuto /></Suspense>
    </main>
  );
}
