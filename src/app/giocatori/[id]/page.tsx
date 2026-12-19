import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Caricamento, Numero, Ruolo, Scheda } from "@/components/ui";
import AzioniContratto from "@/components/AzioniContratto";
import { utenteCorrente } from "@/lib/sessione";
import { bonusFirma, costoSvincolo } from "@/lib/calcoli";
import {
  contrattiGiocatore, contrattoAttivo, giocatore, regole, squadre, stagioneAttiva, statistiche, quotazioniGiornata, under21Giocatore,
} from "@/lib/dati";

function Grafico({ punti }: { punti: { etichetta: string; valore: number; data: string }[] }) {
  if (punti.length < 2) return <p className="text-sm text-slate-400">Andamento non ancora disponibile.</p>;
  const valori = punti.map((p) => p.valore);
  const max = Math.max(...valori), min = Math.min(...valori);
  const span = Math.max(1, max - min);
  const W = 320, H = 150, L = 8, R = 8, T = 10, B = 22;
  const xy = punti.map((p, i) => [L + (i / (punti.length - 1)) * (W - L - R), T + (1 - (p.valore - min) / span) * (H - T - B)]);
  const ultimo = valori[valori.length - 1], primo = valori[0];
  return (
    <div>
      <div className="mb-3 grid grid-cols-4 gap-2 text-center text-xs">
        {[["Inizio", primo], ["Oggi", ultimo], ["Max", max], ["Min", min]].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-slate-800/60 py-1.5"><div className="text-[10px] uppercase text-slate-400">{k}</div><b className="tabular-nums">{v}</b></div>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
        <polygon points={`${xy[0][0]},${H - B} ${xy.map(([x, y]) => `${x},${y}`).join(" ")} ${xy[xy.length - 1][0]},${H - B}`} fill="#38bdf8" opacity="0.12" />
        <polyline points={xy.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinejoin="round" />
        {xy.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="3" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <title>{`${punti[i].etichetta} · ${punti[i].data}: ${punti[i].valore}`}</title>
            <text x={x} y={H - 6} textAnchor="middle" fontSize="8" fill="#64748b">{punti[i].etichetta}</text>
          </g>
        ))}
      </svg>
      <p className="mt-3 text-xs text-slate-500">Quotazione Mantra dopo ogni giornata di Serie A (fonte fantacalcio.it). Variazione da inizio stagione: <b className={ultimo - primo >= 0 ? "text-emerald-400" : "text-rose-400"}>{ultimo - primo > 0 ? "+" : ""}{ultimo - primo}</b>.</p>
    </div>
  );
}

async function Scheda_({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isFinite(id)) notFound();
  const g = await giocatore(id);
  if (!g) notFound();
  const [stats, storico, contratti, attivo, u21, sq, rg, st, utente] = await Promise.all([
    statistiche(id), quotazioniGiornata(id), contrattiGiocatore(id), contrattoAttivo(id), under21Giocatore(id), squadre(), regole(), stagioneAttiva(), utenteCorrente(),
  ]);
  const prof = utente.profilo;
  const mio = !!(attivo && prof && (prof.ruolo === "admin" || prof.squadra_id === attivo.squadra_id));
  const nomeSq = Object.fromEntries(sq.map((s) => [s.id, s]));
  const s = stats.find((x) => x.stagione_id === st.id);
  const u = u21.find((x) => x.stato === "attivo");

  const punti: { etichetta: string; valore: number; data: string }[] = [];
  if (g.quotazione_iniziale !== null && (!storico.length || storico[0].giornata > 1)) punti.push({ etichetta: "Qi", valore: g.quotazione_iniziale, data: "inizio stagione" });
  for (const p of storico) punti.push({ etichetta: String(p.giornata), valore: p.quotazione, data: `${p.giornata}ª giornata` });
  if (!storico.length) punti.push({ etichetta: "oggi", valore: g.quotazione, data: "oggi" });

  const fmt = (v: number | null | undefined, d = 0) => (v === null || v === undefined ? "–" : Number(v).toFixed(d).replace(".", ","));

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{g.nome}</h1>
          <p className="mt-1 text-sm text-slate-400"><Ruolo ruoli={g.ruoli} /> {g.squadra_a ?? "—"}{g.fuori_lista ? " · non più nel listone" : ""}</p>
        </div>
        <div className="rounded-xl bg-slate-800 px-3 py-2 text-center">
          <div className="text-[10px] uppercase text-slate-400">Quotazione</div>
          <div className="text-2xl font-bold tabular-nums">{g.quotazione}</div>
          {g.quotazione_iniziale !== null && g.quotazione_iniziale !== g.quotazione && (
            <div className={`text-[11px] ${g.quotazione > g.quotazione_iniziale ? "text-emerald-400" : "text-rose-400"}`}>da {g.quotazione_iniziale}</div>
          )}
        </div>
      </div>

      <Scheda titolo="🏟️ Nel nostro fantacalcio">
        {attivo ? (
          <div className="space-y-3 text-sm">
            <p>
              Di <Link className="font-semibold text-sky-300" href={`/squadre/${nomeSq[attivo.squadra_id]?.sigla}`}>{nomeSq[attivo.squadra_id]?.nome}</Link>
              {attivo.in_prestito_a && <> · in prestito a <b>{nomeSq[attivo.in_prestito_a]?.nome}</b> fino al 30/6/{(attivo.prestito_fino ?? st.id) + 1} (paga il {attivo.prestito_percentuale}%)</>}
              {attivo.fuori_serie_a && <> · fuori dalla Serie A, conta solo negli anni</>}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Numero etichetta="Stipendio" valore={attivo.stipendio} />
              <Numero etichetta="Anni rimasti" valore={attivo.anni_residui} tono={attivo.anni_residui === 1 ? "attenzione" : undefined} />
              <Numero etichetta="Scadenza" valore={`30/6/${attivo.stagione_fine + 1}`} />
              <Numero etichetta="Pagato" valore={attivo.prezzo_acquisto || "–"} />
            </div>
            <p className="text-slate-400">
              Quotazione di oggi {g.quotazione} contro stipendio {attivo.stipendio}:{" "}
              <b className={g.quotazione - attivo.stipendio >= 0 ? "text-emerald-400" : "text-rose-400"}>{g.quotazione - attivo.stipendio > 0 ? "+" : ""}{g.quotazione - attivo.stipendio}</b>.
              {attivo.anni_residui === 1 && !attivo.rinnovo_anni && <> Rinnovandolo oggi: stipendio {g.quotazione}, bonus alla firma {bonusFirma(g.quotazione)}.</>}
              {attivo.rinnovo_anni && <> Già rinnovato: {attivo.rinnovo_anni} anni a {attivo.rinnovo_stipendio} dal 1° luglio.</>}
            </p>
            <p className="text-xs text-slate-500">Svincolarlo oggi costerebbe {attivo.invernale ? attivo.stipendio * attivo.anni_residui : costoSvincolo(attivo.stipendio, attivo.anni_residui, st.id)}: gli stipendi che restano da pagare (art. M5).</p>
            {mio && (
              <AzioniContratto contrattoId={attivo.id} nome={g.nome} anniResidui={attivo.anni_residui} giaRinnovato={!!attivo.rinnovo_anni}
                inPrestito={!!attivo.in_prestito_a} quotazione={g.quotazione} bonus={bonusFirma(g.quotazione)}
                costoSvincolo={attivo.invernale ? attivo.stipendio * attivo.anni_residui : costoSvincolo(attivo.stipendio, attivo.anni_residui, st.id)}
                scadenza={`30/6/${attivo.stagione_fine + 1}`}
                squadre={sq.map((x) => ({ id: x.id, nome: x.nome }))} proprietario={attivo.squadra_id} stagione={st.id} stagioneFine={attivo.stagione_fine}
                puoDurata={!!attivo.note?.startsWith("asta del") && !attivo.note.includes("durata scelta") && attivo.stagione_inizio === st.id && Date.now() - new Date(attivo.creato_il).getTime() < 10 * 86400000}
                anniAttuali={attivo.anni_residui} admin={prof?.ruolo === "admin"} fuoriSerieA={attivo.fuori_serie_a}
                perConto={prof?.squadra_id !== attivo.squadra_id ? nomeSq[attivo.squadra_id]?.nome : undefined}
                rimborsoEstero={Math.ceil((attivo.prezzo_acquisto * g.quotazione) / Math.max(1, attivo.stipendio) * (attivo.prima_asta ? 0.5 : 1))} />
            )}
            {!mio && prof?.squadra_id && !attivo.in_prestito_a && (
              <Link href={`/mercato?chiedi=${attivo.id}`} className="inline-block rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950">🔁 Proponi uno scambio per {g.nome}</Link>
            )}
          </div>
        ) : u ? (
          <p className="text-sm">Under 21 di <b>{nomeSq[u.squadra_id]?.nome}</b> · {u.presenze} presenze in formazione (alla 6ª passa in prima squadra).</p>
        ) : (
          <p className="text-sm text-emerald-400">Libero: si può prendere all&apos;asta. Stipendio = quotazione alla firma ({g.quotazione}), bonus alla firma {bonusFirma(g.quotazione)}.</p>
        )}
        {contratti.filter((c) => c.stato !== "attivo").length > 0 && (
          <ul className="mt-3 border-t border-slate-800 pt-2 text-xs text-slate-400">
            {contratti.filter((c) => c.stato !== "attivo").map((c) => (
              <li key={c.id}>{nomeSq[c.squadra_id]?.nome}: stipendio {c.stipendio}, {c.stagione_inizio}/{c.stagione_fine + 1} · {c.stato}</li>
            ))}
          </ul>
        )}
      </Scheda>

      <Scheda titolo={`📊 Statistiche ${st.nome}`}>
        {s ? (
          <div className="grid grid-cols-3 gap-2 text-center text-sm tabular-nums sm:grid-cols-6">
            {[
              ["Presenze", fmt(s.presenze)], ["Media voto", fmt(s.media_voto, 2)], ["Fantamedia", fmt(s.fantamedia, 2)],
              ["Gol", fmt(s.gol)], ["Assist", fmt(s.assist)], ["Amm./Esp.", `${fmt(s.ammonizioni)}/${fmt(s.espulsioni)}`],
              ...(String(g.ruoli).startsWith("Por") ? [["Gol subiti", fmt(s.gol_subiti)], ["Rig. parati", fmt(s.rigori_parati)]] : [["Rigori", `${fmt(s.rigori_segnati)}/${fmt(s.rigori_tirati)}`]]),
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-800/60 px-2 py-2">
                <div className="text-[10px] uppercase text-slate-400">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-slate-400">Nessuna statistica.</p>}
      </Scheda>

      <Scheda titolo="📈 Andamento della quotazione">
        <Grafico punti={punti} />
      </Scheda>

      {g.fc_url && (
        <a href={g.fc_url} target="_blank" rel="noreferrer" className="block rounded-xl bg-slate-800 px-4 py-3 text-center text-sm text-sky-300">
          Scheda completa su fantacalcio.it ↗
        </a>
      )}
      <Link href="/giocatori" className="block text-center text-sm text-sky-300">← tutti i giocatori</Link>
    </>
  );
}

export default function PaginaGiocatore({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-24 pt-5">
      <Suspense fallback={<Caricamento />}>
        <Scheda_ params={params} />
      </Suspense>
    </main>
  );
}
