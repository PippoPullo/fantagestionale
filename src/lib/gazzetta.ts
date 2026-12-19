// IL GAZZETTA DEL BRUCO – giornale satirico della lega (traduzione di gazzetta.py).
// Tutto parte dai dati veri (risultati, classifica, rose, operazioni). Gli articoli sono inventati ma
// deterministici: la stessa giornata dà sempre lo stesso giornale, giornate diverse danno testi diversi.
// Per aggiungere rivalità o cambiare i testi basta modificare le liste qui sotto.

import { gol } from "@/lib/calcoli";

// ---------------------------------------------------------------- RIVALITÀ
// Parole cercate (senza maiuscole) nei nomi dei presidenti e nel nome della squadra.
export const RIVALITA: [string, string, "fratelli" | "derby" | "sfotto", string][] = [
  ["duccio", "dario", "fratelli", "Derby di Casa Nasoni"],
  ["filippo", "vittorio", "derby", "Derby delle Arance"],
  ["francesco", "enrico", "sfotto", "Derby degli Sfottò"],   // Pascarella – Ioseffi
  ["francesco", "vittorio", "sfotto", "Derby del Bar"],      // Pascarella – Minghi
];

// ---------------------------------------------------------------- caso deterministico
function rng(...chiavi: (string | number)[]) {
  let h = 2166136261;
  for (const ch of chiavi.join("|")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  const random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {
    random,
    scegli: <T,>(l: T[]): T => l[Math.floor(random() * l.length)],
    campione: <T,>(l: T[], k: number): T[] => { const c = [...l]; const out: T[] = []; while (out.length < k && c.length) out.push(c.splice(Math.floor(random() * c.length), 1)[0]); return out; },
  };
}

const fmt = (m: string, kw: Record<string, string | number>) => m.replace(/\{(\w+)\}/g, (x, k) => (k in kw ? String(kw[k]) : x));
const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ","));

// ---------------------------------------------------------------- MODELLI DI TESTO
const TITOLI_MANITA = [
  "MANITA! {v} travolge {p}: {gv}-{gp} e notte fonda per {pp}",
  "CINQUE SCHIAFFI: {v} cala la manita, {pp} chiede il rinvio per nebbia",
];
const TITOLI_GOLEADA = [
  "{v} SHOW: {gv}-{gp} a {p}, {pp} cerca un posto dove nascondersi",
  "UMILIAZIONE TOTALE: {v} ne fa {gv}, {p} non pervenuto",
  "{gv}-{gp}! {pv} gongola, {pp} spegne il telefono",
  "Goleada di {v}: {gv}-{gp} a {p} e tutti a casa",
];
const TITOLI_NETTA = [
  "{v} non fa prigionieri: {gv}-{gp} a {p}",
  "Lezione di calcio di {pv}: {p} battuto {gv}-{gp}",
  "{v} passeggia, {p} affonda: finisce {gv}-{gp}",
  "Dominio {v}: {sv} punti e {p} spazzato via",
];
const TITOLI_MISURA = [
  "{v} di corto muso: {gv}-{gp} a {p} e tre punti d'oro",
  "Brivido finale: {v} supera {p} {gv}-{gp}",
  "Mezzo punto di fantacalcio decide tutto: {v} batte {p}",
  "{v} soffre ma vince: {p} recrimina sul bonus mancato",
];
const TITOLI_PARI = [
  "{a} e {b} si annullano: {ga}-{gb} e nessuno sorride",
  "Pari e patta tra {a} e {b}, {pa} e {pb} si guardano in cagnesco",
  "{ga}-{gb} tra {a} e {b}: un punto a testa e tante polemiche",
];
const TITOLI_ZERO = [
  "Che noia! {a} e {b} non segnano: 0-0 da sbadigli",
  "Zero tiri, zero emozioni: {a}-{b} finisce a reti bianche",
];
const CRONACA_NETTA = [
  "{pv} schiera la formazione giusta e raccoglie {sv} punti contro i {sp} di {p}. Per {pp} una domenica da dimenticare.",
  "Partita mai in discussione: {v} chiude con {sv} punti, {p} si ferma a {sp}. In tribuna {pp} sbuffa e controlla le probabili della prossima.",
  "{sv} a {sp}: i numeri non mentono. {pv} si gode la vittoria, {pp} si gode... il panorama.",
  "Vittoria pesante per {v}. Il presidente {pv} a fine gara: 'Il mercato ha pagato, chi parlava ora tace'.",
  "Dominio dall'inizio alla fine: {v} a quota {sv}, {p} affonda a {sp}. {pp} parla già di 'rivoluzione a gennaio', ma è la terza volta quest'anno.",
];
const CRONACA_MISURA = [
  "{v} trova i bonus quando servono e porta a casa i tre punti ({sv} a {sp}). {pp} recrimina su un voto di troppo.",
  "{p} parte bene ma si spegne alla distanza: {sv} a {sp} per {v}. Da segnalare il silenzio stampa di {pp}.",
  "Decide un dettaglio: {sv} a {sp}. {pv} esulta, {pp} chiede la moviola sui voti in pagella.",
  "Vittoria sofferta di {v}, che la spunta {sv} a {sp}. {pp}: 'Ci è mancato solo un assist'.",
];
const CRONACA_PARI = [
  "{sa} contro {sb}: tanto equilibrio e poche emozioni. {pa} e {pb} si stringono la mano, ma nessuno dei due ci crede davvero.",
  "Un punto a testa che non accontenta nessuno. {pa} parla di 'arbitraggio del fantacalcio scandaloso', {pb} di 'sfortuna cronica'.",
  "Pareggio giusto, dicono i più. Non la pensano così né {pa} né {pb}, già al telefono per chiedere chiarimenti sui voti.",
];
const RIV: Record<string, { vince: string[]; pari: string[] }> = {
  fratelli: {
    vince: [
      "Il pranzo della domenica a casa Nasoni sarà più silenzioso del solito: {pv} ha battuto il fratello {pp}. La mamma, interpellata, si è rifiutata di commentare.",
      "Sangue del mio sangue, punti miei: {pv} vince il {rivalita} e si guadagna il diritto di scegliere il canale della TV per una settimana.",
      "Il {rivalita} va a {pv}. {pp} medita vendetta e, secondo fonti di famiglia, avrebbe nascosto il telecomando.",
    ],
    pari: ["Pari nel {rivalita}: a casa Nasoni nessuno vince, ma tutti litigano lo stesso. Pace armata fino alla prossima sfida."],
  },
  derby: {
    vince: [
      "Il {rivalita} è di {pv}! Le arance di {pp} restano sull'albero e in città c'è già chi parla di spremuta amara.",
      "{pv} conquista il {rivalita} e si prende la città: per {pp} sarà una settimana difficile al bar.",
      "Spremuta per {pv}: il {rivalita} si colora dei suoi colori. {pp} promette 'la rivincita sarà sanguinosa'.",
    ],
    pari: ["Il {rivalita} finisce in parità: le arance restano a metà, la rivalità resta tutta intera."],
  },
  sfotto: {
    vince: [
      "Nel gruppo WhatsApp sono già partiti i meme: {pv} vince il {rivalita} e {pp} dovrà sopportare una settimana di prese in giro.",
      "{pv} batte l'amico-nemico {pp} e annuncia: 'Ho già preparato lo screenshot della classifica, lo mando ogni ora'.",
      "Amici sì, ma fino a un certo punto: {pv} si prende il {rivalita} e {pp} fa finta di non aver visto i messaggi.",
    ],
    pari: ["Pari nel {rivalita}: nessuno può sfottere nessuno, e la cosa è insopportabile per entrambi."],
  },
};
const STRISCIA_VITTORIE = [
  "{s} vola: è la {n}ª vittoria di fila. Qualcuno lo fermi!",
  "Inarrestabile {s}: {n} successi consecutivi e il presidente {p} non entra più dalla porta.",
];
const STRISCIA_SCONFITTE = [
  "Crisi nera per {s}: {n} sconfitte di fila. Si parla già di ritiro punitivo.",
  "{s} non vince più: {n} ko consecutivi. {p} smentisce l'esonero di sé stesso.",
];
const CAPOLISTA = [
  "{s} comanda la classifica con {pt} punti: {p} si sente già con la coppa in mano.",
  "In vetta c'è sempre {s} ({pt} punti). Gli inseguitori sperano in un passo falso.",
  "{s} capolista a quota {pt}: ma attenzione, la stagione è lunga e le casse sono vuote.",
];
const FONDO = [
  "In fondo alla classifica {s} sogna almeno il paracadute: magra consolazione, ma sono crediti.",
  "{s} ultimo con {pt} punti. Il paracadute si avvicina, la dignità si allontana.",
];
const RADIOMERCATO = [
  "Secondo indiscrezioni (totalmente inventate), {acq} avrebbe messo gli occhi su {gioc} di {prop}. Il prezzo? 'Fuori mercato', giura {pprop}.",
  "Clamoroso dal nostro inviato: {pacq} avrebbe chiamato {pprop} alle 2 di notte per {gioc}. Risposta: 'Non è in vendita, e vai a dormire'.",
  "Radiomercato: {gioc} sarebbe scontento a {prop}. {pacq} è pronto a farsi avanti, il salary cap un po' meno.",
  "Voci di corridoio: {prop} potrebbe sacrificare {gioc} per sistemare il bilancio. In fila ci sarebbe già {acq}.",
  "Pazza idea di {pacq}: scambiare mezza rosa per {gioc}. {pprop} ride, ma intanto ascolta.",
  "Dalla segreteria di {prop} trapela un 'mai dire mai' su {gioc}. {acq} prepara la valigetta coi crediti.",
];
const DICHIARAZIONI = [
  "'Questa squadra è costruita per vincere, anche se la classifica dice il contrario.' ({p}, {s})",
  "'I voti di questa giornata? Una vergogna, chiederò spiegazioni.' ({p}, {s})",
  "'Il mercato di gennaio? Siamo coperti. Più o meno.' ({p}, {s})",
  "'Io non guardo la classifica. La guardo solo quando sono primo.' ({p}, {s})",
  "'Lo stadio nuovo arriverà. Prima o poi. Forse.' ({p}, {s})",
  "'Il salary cap è un concetto, non un limite.' ({p}, {s})",
];

// ---------------------------------------------------------------- dati in ingresso
export type SquadraG = { id: number; nome: string; presidente: string };
export type PartitaG = { giornata: number; casa_id: number; ospite_id: number; punti_casa: number | null; punti_ospite: number | null };
export type GiocatoreG = { nome: string; squadra_id: number; quotazione: number };

export type Articolo = { titolo: string; testo: string; etichetta: string | null; risultato: string; peso: number };
export type Giornale = {
  giornata: number; principale: Articolo | null; articoli: Articolo[]; classifica: string[]; topFlop: string[];
  radiomercato: string[]; ufficiale: string[]; dichiarazioni: string[];
};

function trovaRivalita(a: SquadraG, b: SquadraG) {
  const ka = `${a.presidente} ${a.nome}`.toLowerCase(), kb = `${b.presidente} ${b.nome}`.toLowerCase();
  for (const [x, y, tipo, nome] of RIVALITA) if ((ka.includes(x) && kb.includes(y)) || (ka.includes(y) && kb.includes(x))) return { tipo, nome };
  return null;
}

type Riga = { giornata: number; sq: number; avv: number; fatti: number; subiti: number; pt: number };
function righe(partite: PartitaG[]): Riga[] {
  const out: Riga[] = [];
  for (const p of partite) {
    if (p.punti_casa === null || p.punti_ospite === null) continue;
    const gc = gol(p.punti_casa), go = gol(p.punti_ospite);
    out.push({ giornata: p.giornata, sq: p.casa_id, avv: p.ospite_id, fatti: Number(p.punti_casa), subiti: Number(p.punti_ospite), pt: gc > go ? 3 : gc === go ? 1 : 0 });
    out.push({ giornata: p.giornata, sq: p.ospite_id, avv: p.casa_id, fatti: Number(p.punti_ospite), subiti: Number(p.punti_casa), pt: go > gc ? 3 : gc === go ? 1 : 0 });
  }
  return out;
}

function classificaFino(squadre: SquadraG[], r: Riga[], fino: number) {
  const t = new Map(squadre.map((s) => [s.id, { id: s.id, pt: 0, tot: 0 }]));
  for (const x of r) if (x.giornata <= fino && t.has(x.sq)) { t.get(x.sq)!.pt += x.pt; t.get(x.sq)!.tot += x.fatti; }
  return [...t.values()].sort((a, b) => b.pt - a.pt || b.tot - a.tot);
}

function striscia(id: number, r: Riga[], fino: number): ["V" | "S" | "N" | null, number] {
  const mie = r.filter((x) => x.sq === id && x.giornata <= fino).sort((a, b) => b.giornata - a.giornata);
  let tipo: "V" | "S" | "N" | null = null, n = 0;
  for (const x of mie) {
    const t = x.pt === 3 ? "V" : x.pt === 0 ? "S" : "N";
    if (tipo === null) tipo = t;
    if (t !== tipo || t === "N") break;
    n++;
  }
  return [tipo, n];
}

export function giornateGiocate(partite: PartitaG[]): number[] {
  return [...new Set(partite.filter((p) => p.punti_casa !== null).map((p) => p.giornata))].sort((a, b) => a - b);
}

export function generaGiornale(squadre: SquadraG[], partite: PartitaG[], giornata: number, stagione: number,
                               giocatori: GiocatoreG[] = [], ufficiale: string[] = []): Giornale {
  const R = rng(stagione, giornata);
  const tmap = new Map(squadre.map((s) => [s.id, s]));
  const pres = (s: SquadraG) => s.presidente || "il presidente";
  const r = righe(partite);
  const articoli: Articolo[] = [];

  for (const p of partite.filter((x) => x.giornata === giornata && x.punti_casa !== null && x.punti_ospite !== null)) {
    const ta = tmap.get(p.casa_id), tb = tmap.get(p.ospite_id);
    if (!ta || !tb) continue;
    const sa = Number(p.punti_casa), sb = Number(p.punti_ospite);
    const ga = gol(sa), gb = gol(sb);
    const riv = trovaRivalita(ta, tb);
    const peso = Math.abs(ga - gb) * 2 + (sa + sb) / 50 + (riv ? 10 : 0) + R.random();
    let titolo: string, testo: string;
    if (ga !== gb) {
      const [v, pr] = ga > gb ? [ta, tb] : [tb, ta];
      const gv = Math.max(ga, gb), gp = Math.min(ga, gb);
      const [sv, sp] = ga > gb ? [sa, sb] : [sb, sa];
      const kw = { v: v.nome, p: pr.nome, pv: pres(v), pp: pres(pr), gv, gp, sv: num(sv), sp: num(sp), rivalita: riv?.nome ?? "" };
      const diff = gv - gp;
      const pool = gv >= 5 && diff >= 3 ? TITOLI_MANITA : diff >= 3 ? TITOLI_GOLEADA : diff === 2 ? TITOLI_NETTA : TITOLI_MISURA;
      titolo = fmt(R.scegli(pool), kw);
      testo = fmt(R.scegli(diff >= 2 ? CRONACA_NETTA : CRONACA_MISURA), kw);
      if (riv) testo = fmt(R.scegli(RIV[riv.tipo].vince), kw) + " " + testo;
    } else {
      const kw = { a: ta.nome, b: tb.nome, pa: pres(ta), pb: pres(tb), ga, gb, sa: num(sa), sb: num(sb), rivalita: riv?.nome ?? "" };
      titolo = fmt(R.scegli(ga === 0 ? TITOLI_ZERO : TITOLI_PARI), kw);
      testo = fmt(R.scegli(CRONACA_PARI), kw);
      if (riv) testo = fmt(R.scegli(RIV[riv.tipo].pari), kw) + " " + testo;
    }
    articoli.push({ titolo, testo, peso, etichetta: riv ? `⚔️ ${riv.nome.toUpperCase()}` : null, risultato: `${ta.nome} ${ga}-${gb} ${tb.nome} (${num(sa)} - ${num(sb)})` });
  }
  articoli.sort((a, b) => b.peso - a.peso);

  // classifica e strisce
  const box: string[] = [];
  const ora = classificaFino(squadre, r, giornata);
  const prima = giornata > 1 ? classificaFino(squadre, r, giornata - 1) : [];
  if (ora.length) {
    const top = tmap.get(ora[0].id)!;
    box.push(fmt(R.scegli(CAPOLISTA), { s: top.nome, p: pres(top), pt: ora[0].pt }));
    const last = tmap.get(ora[ora.length - 1].id)!;
    if (ora.length > 3) box.push(fmt(R.scegli(FONDO), { s: last.nome, p: pres(last), pt: ora[ora.length - 1].pt }));
    if (prima.length && prima.some((x) => x.pt > 0)) {
      const posPrima = new Map(prima.map((x, i) => [x.id, i]));
      const salti = ora.map((x, i) => [(posPrima.get(x.id) ?? i) - i, x.id] as [number, number]);
      const su = salti.reduce((a, b) => (b[0] > a[0] ? b : a)), giu = salti.reduce((a, b) => (b[0] < a[0] ? b : a));
      if (su[0] >= 2) box.push(`📈 Balzo di ${tmap.get(su[1])!.nome}: +${su[0]} posizioni in classifica.`);
      if (giu[0] <= -2) box.push(`📉 Scivolone di ${tmap.get(giu[1])!.nome}: ${giu[0]} posizioni.`);
    }
  }
  for (const s of squadre) {
    const [tipo, n] = striscia(s.id, r, giornata);
    if (n >= 3 && tipo === "V") box.push(fmt(R.scegli(STRISCIA_VITTORIE), { s: s.nome, p: pres(s), n }));
    else if (n >= 3 && tipo === "S") box.push(fmt(R.scegli(STRISCIA_SCONFITTE), { s: s.nome, p: pres(s), n }));
  }

  // top e flop
  const diGiornata = r.filter((x) => x.giornata === giornata && tmap.has(x.sq));
  const topFlop: string[] = [];
  if (diGiornata.length) {
    const best = diGiornata.reduce((a, b) => (b.fatti > a.fatti ? b : a)), worst = diGiornata.reduce((a, b) => (b.fatti < a.fatti ? b : a));
    topFlop.push(`🔝 Miglior punteggio: ${tmap.get(best.sq)!.nome} con ${num(best.fatti)}`);
    topFlop.push(`🥶 Peggior punteggio: ${tmap.get(worst.sq)!.nome} con ${num(worst.fatti)}`);
  }

  // radiomercato: voci inventate su giocatori veri
  const pregiati = giocatori.filter((g) => tmap.has(g.squadra_id)).sort((a, b) => b.quotazione - a.quotazione).slice(0, 30);
  const voci: string[] = [];
  if (pregiati.length && squadre.length > 1) {
    for (let i = 0; i < Math.min(3, pregiati.length); i++) {
      const g = R.scegli(pregiati);
      const prop = tmap.get(g.squadra_id)!;
      const acq = R.scegli(squadre.filter((s) => s.id !== prop.id));
      voci.push(fmt(R.scegli(RADIOMERCATO), { gioc: g.nome, prop: prop.nome, pprop: pres(prop), acq: acq.nome, pacq: pres(acq) }));
    }
  }

  const dichiarazioni = R.campione(squadre, 2).map((s) => fmt(R.scegli(DICHIARAZIONI), { p: pres(s), s: s.nome }));

  return {
    giornata, principale: articoli[0] ?? null, articoli: articoli.slice(1), classifica: box, topFlop,
    radiomercato: [...new Set(voci)], ufficiale, dichiarazioni,
  };
}
