// IL GAZZETTA DEL BRUCO – giornale satirico della lega (nato da gazzetta.py di Filippo).
// Tutto parte dai dati veri (risultati, classifica, rose, operazioni). Gli articoli sono inventati ma
// deterministici: la stessa giornata dà sempre lo stesso giornale, giornate diverse danno testi diversi.
//
// COME SI SCRIVONO I TESTI
//   {v} {p}      squadra vincente / perdente          {a} {b}   le due squadre di un pareggio
//   {pv} {pp}    presidenti di vincente / perdente     {pa} {pb} presidenti del pareggio
//   {gv} {gp} {sv} {sp} {ga} {gb} {sa} {sb}  gol e punteggi       {rivalita} nome della sfida
//   {pv:ha/hanno}  singolare / plurale secondo il numero di allenatori di quella squadra
//                  (es. "{pv} {pv:gongola/gongolano}" → "Dario gongola", "Federico e Guido gongolano")
// Per aggiungere rivalità o testi basta modificare le liste qui sotto.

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

type Kw = Record<string, string | number>;
/** Riempie i segnaposto; {x:sing/plur} sceglie la forma secondo `plurali[x]`. */
function fmt(m: string, kw: Kw, plurali: Record<string, boolean> = {}) {
  return m
    .replace(/\{(\w+):([^/{}]*)\/([^{}]*)\}/g, (_x, k, sing, plur) => (plurali[k] ? plur : sing))
    .replace(/\{(\w+)\}/g, (x, k) => (k in kw ? String(kw[k]) : x));
}
const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ","));

// ================================================================ TITOLI
const TITOLI_MANITA = [
  "MANITA! {v} travolge {p}: {gv}-{gp} e notte fonda per {pp}",
  "CINQUE SCHIAFFI: {v} cala la manita, {pp} {pp:chiede/chiedono} il rinvio per nebbia",
  "{gv} GOL! A {p} servirà il pallottoliere, a {pp} uno psicologo",
  "Tennis a {p}: {v} chiude {gv}-{gp} e {pp} {pp:sta/stanno} ancora raccogliendo i palloni",
  "{v} DA RECORD: {gv} reti, {p} chiede asilo politico al Subbuteo",
];
const TITOLI_GOLEADA = [
  "{v} SHOW: {gv}-{gp} a {p}, {pp} {pp:cerca/cercano} un posto dove nascondersi",
  "UMILIAZIONE TOTALE: {v} ne fa {gv}, {p} non pervenuto",
  "{gv}-{gp}! {pv} {pv:gongola/gongolano}, {pp} {pp:spegne/spengono} il telefono",
  "Goleada di {v}: {gv}-{gp} a {p} e tutti a casa",
  "{p} affonda come il Titanic, ma senza l'orchestra: {v} vince {gv}-{gp}",
  "Pioggia di gol su {p}: {pp} {pp:apre/aprono} l'ombrello, troppo tardi",
  "{v} senza pietà: {gv}-{gp}, a {p} resta solo la maglia (sudata degli altri)",
];
const TITOLI_NETTA = [
  "{v} non fa prigionieri: {gv}-{gp} a {p}",
  "Lezione di calcio di {pv}: {p} battuto {gv}-{gp}",
  "{v} passeggia, {p} affonda: finisce {gv}-{gp}",
  "{v} comanda, {p} esegue: {gv}-{gp} senza discussioni",
  "Pratica sbrigata: {v} timbra il cartellino contro {p}",
  "{pv} {pv:mette/mettono} in fila {p} come le formiche: {gv}-{gp}",
  "Due gol di distanza e un abisso di idee: {v} batte {p}",
];
const TITOLI_MISURA = [
  "{v} di corto muso: {gv}-{gp} a {p} e tre punti d'oro",
  "Brivido finale: {v} supera {p} {gv}-{gp}",
  "{v} soffre ma vince: {p} recrimina sul bonus mancato",
  "Cinismo {v}: un gol in più e {pp} {pp:torna/tornano} a casa a mani vuote",
  "{pv} {pv:gioca/giocano} col cronometro: {gv}-{gp} e tutti a letto",
  "Corsaro {v}: {p} ci prova ma resta a secco di punti",
  "{v} la porta a casa coi denti, {pp} {pp:mastica/masticano} amaro",
  "Tre punti sporchi ma pesanti per {v}: {p} si lecca le ferite",
  "{p} ci crede fino all'ultimo voto, ma {v} non trema",
  "Il catenaccio di {pv} funziona: {gv}-{gp} a {p}",
  "{v} vince senza incantare, {pp} {pp:perde/perdono} senza capire",
  "Scacco matto di {pv}: {p} ko {gv}-{gp}",
  "Basta un gol di scarto a {v}: {pp} già sul piede di guerra",
  "{v} vince col minimo sindacale, {p} sciopera lo stesso",
  "Un gol vale tre punti: {pv} {pv:ripassa/ripassano} la matematica, {pp} il regolamento",
];
const TITOLI_FOTOFINISH = [
  "FOTOFINISH! {v} batte {p} per {scarto} punti di fantacalcio",
  "Al centesimo: {sv} contro {sp}, {pp} {pp:vorrebbe/vorrebbero} il VAR sui voti",
  "{pp} {pp:perde/perdono} per {scarto} punti e {pp:invoca/invocano} la revisione della pagella",
  "Decide il millimetro: {v} {sv}, {p} {sp}. Qualcuno porti i sali a {pp}",
  "{scarto} punti di scarto: a {p} è mancato un ammonito in meno, o un cervello in più",
];
const TITOLI_BEFFA = [
  "BEFFA! {p} fa {sp} punti e perde lo stesso",
  "{pp} {pp:fa/fanno} la partita della vita ({sp}) e {pp:torna/tornano} a casa con zero punti",
  "Ingiustizia fantacalcistica: {p} da {sp} punti battuto da {v}",
  "{sp} punti e nemmeno un pareggio: per {pp} è una congiura",
  "Il fantacalcio è crudele: {p} gioca bene, {v} vince meglio",
];
const TITOLI_SGAMBETTO = [
  "SGAMBETTO! {v} fa lo sgambetto a {p}, che sta più in alto in classifica",
  "Davide batte Golia: {v} piega la quotata {p}",
  "La classifica non conta: {v} manda al tappeto {p}",
  "Colpo grosso di {pv}: {p} cade contro chi sta sotto",
  "Ribaltone: gli ultimi diventano primi (per una sera), {p} ci rimane male",
];
const TITOLI_BRUTTA = [
  "{v} vince con {sv} punti: brutta, sporca e cattiva",
  "Vittoria da 6 politico per {v}: {p} riesce a fare peggio",
  "Si gioca male in due, vince {v}: {pp} {pp:recrimina/recriminano} sul nulla",
  "Partita da dimenticare, risultato da ricordare: {v} ringrazia",
];
const TITOLI_PARI = [
  "{a} e {b} si annullano: {ga}-{gb} e nessuno sorride",
  "Pari e patta tra {a} e {b}: {pa} da una parte, {pb} dall'altra, sguardi in cagnesco",
  "{ga}-{gb} tra {a} e {b}: un punto a testa e tante polemiche",
  "Pareggio col freno a mano tra {a} e {b}",
  "{a} e {b} si dividono la posta (e il malumore)",
  "Né carne né pesce: {a}-{b} finisce {ga}-{gb}",
  "Pace armata tra {a} e {b}: la guerra è solo rimandata",
];
const TITOLI_SPETTACOLO = [
  "SPETTACOLO! {a} e {b} danno vita a un {ga}-{gb} pirotecnico",
  "Gol a grappoli e nessun vincitore: {a}-{b} {ga}-{gb}",
  "Difese in vacanza: {ga}-{gb} tra {a} e {b}, i portieri chiedono le ferie",
];
const TITOLI_ZERO = [
  "Che noia! {a} e {b} non segnano: 0-0 da sbadigli",
  "Zero tiri, zero emozioni: {a}-{b} finisce a reti bianche",
  "0-0 tra {a} e {b}: il pubblico chiede il rimborso, ma era gratis",
];

// ================================================================ CRONACHE
const CRONACA_NETTA = [
  "{pv} {pv:schiera/schierano} la formazione giusta e {pv:raccoglie/raccolgono} {sv} punti contro i {sp} di {p}. Per {pp} una domenica da dimenticare.",
  "Partita mai in discussione: {v} chiude con {sv} punti, {p} si ferma a {sp}. In tribuna {pp} {pp:sbuffa/sbuffano} e {pp:controlla/controllano} le probabili della prossima.",
  "{sv} a {sp}: i numeri non mentono. {pv} si {pv:gode/godono} la vittoria, {pp} si {pp:gode/godono}... il panorama.",
  "Vittoria pesante per {v}. {pv:Il presidente/I presidenti} {pv} a fine gara: 'Il mercato ha pagato, chi parlava ora tace'.",
  "Dominio dall'inizio alla fine: {v} a quota {sv}, {p} affonda a {sp}. {pp} {pp:parla/parlano} già di 'rivoluzione a gennaio', ma è la terza volta quest'anno.",
  "Al fischio finale {pp} {pp:esce/escono} dal gruppo WhatsApp, poi {pp:rientra/rientrano} per controllare se qualcuno se n'è accorto. {v} intanto festeggia con {sv} punti.",
  "{p} ({sp}) non ha mai visto palla. {pv} {pv:commenta/commentano}: 'Abbiamo rispettato l'avversario'. Traduzione: l'hanno asfaltato con educazione.",
];
const CRONACA_MISURA = [
  "{v} trova i bonus quando servono e porta a casa i tre punti ({sv} a {sp}). {pp} {pp:recrimina/recriminano} su un voto di troppo.",
  "{p} parte bene ma si spegne alla distanza: {sv} a {sp} per {v}. Da segnalare il silenzio stampa di {pp}.",
  "Decide un dettaglio: {sv} a {sp}. {pv} {pv:esulta/esultano}, {pp} {pp:chiede/chiedono} la moviola sui voti in pagella.",
  "Vittoria sofferta di {v}, che la spunta {sv} a {sp}. {pp}: 'Ci è mancato solo un assist'.",
  "Partita bloccata, decisa da un bonus all'ultimo: {sv} a {sp}. {pv} {pv:giura/giurano} che era tutto previsto, nessuno ci crede.",
  "{p} recrimina su un'ammonizione di troppo, {v} ringrazia e incassa. Finisce {sv} a {sp}.",
  "Il portiere di {p} para tutto tranne l'unico tiro che conta. {sv} a {sp}, e {pp} {pp:medita/meditano} di schierare il tavolo della cucina.",
];
const CRONACA_PARI = [
  "{sa} contro {sb}: tanto equilibrio e poche emozioni. {pa} {pa:stringe/stringono} la mano a {pb}, ma nessuno ci crede davvero.",
  "Un punto a testa che non accontenta nessuno. {pa} {pa:parla/parlano} di 'arbitraggio del fantacalcio scandaloso', {pb} di 'sfortuna cronica'.",
  "Pareggio giusto, dicono i più. Non la pensano così né {pa} né {pb}, già al telefono per chiedere chiarimenti sui voti.",
  "Si sono annullati a vicenda: {sa} contro {sb}. {pa} {pa:giura/giurano} che la prossima volta {pa:schiera/schierano} i titolarissimi, {pb} {pb:giura/giurano} lo stesso.",
  "{sa} a {sb}: il pareggio perfetto, quello che non serve a nessuno. Come un ombrello in casa.",
];

// ================================================================ RIVALITÀ
const RIV: Record<string, { vince: string[]; pari: string[] }> = {
  fratelli: {
    vince: [
      "Il pranzo della domenica a casa Nasoni sarà più silenzioso del solito: {pv} ha battuto il fratello {pp}. La mamma, interpellata, si è rifiutata di commentare.",
      "Sangue del mio sangue, punti miei: {pv} vince il {rivalita} e si guadagna il diritto di scegliere il canale della TV per una settimana.",
      "Il {rivalita} va a {pv}. {pp} medita vendetta e, secondo fonti di famiglia, avrebbe nascosto il telecomando.",
      "Al {rivalita} vince {pv}: a tavola il sale lo passerà lui, ma con aria di superiorità.",
    ],
    pari: [
      "Pari nel {rivalita}: a casa Nasoni nessuno vince, ma tutti litigano lo stesso. Pace armata fino alla prossima sfida.",
      "{rivalita} in parità: la mamma tira un sospiro di sollievo e rimette in tavola i piatti buoni.",
    ],
  },
  derby: {
    vince: [
      "Il {rivalita} è di {pv}! Le arance di {pp} restano sull'albero e in città c'è già chi parla di spremuta amara.",
      "{pv} {pv:conquista/conquistano} il {rivalita} e si {pv:prende/prendono} la città: per {pp} sarà una settimana difficile al bar.",
      "Spremuta per {pv}: il {rivalita} si colora dei suoi colori. {pp} {pp:promette/promettono} 'la rivincita sarà sanguinosa'.",
      "Nel {rivalita} {pv} {pv:sbuccia/sbucciano} {pp} come un mandarino a Natale. Restano solo i semi.",
    ],
    pari: [
      "Il {rivalita} finisce in parità: le arance restano a metà, la rivalità resta tutta intera.",
      "{rivalita} senza vincitori: è il succo che conta, ma stavolta è annacquato.",
    ],
  },
  sfotto: {
    vince: [
      "Nel gruppo WhatsApp sono già partiti i meme: {pv} {pv:vince/vincono} il {rivalita} e {pp} {pp:dovrà/dovranno} sopportare una settimana di prese in giro.",
      "{pv} {pv:batte/battono} l'amico-nemico {pp} e {pv:annuncia/annunciano}: 'Ho già preparato lo screenshot della classifica, lo mando ogni ora'.",
      "Amici sì, ma fino a un certo punto: {pv} si {pv:prende/prendono} il {rivalita} e {pp} {pp:fa/fanno} finta di non aver visto i messaggi.",
      "{rivalita}: vince {pv}, che ha già stampato le magliette. {pp} {pp:chiede/chiedono} almeno la taglia giusta.",
    ],
    pari: [
      "Pari nel {rivalita}: nessuno può sfottere nessuno, e la cosa è insopportabile per entrambi.",
      "{rivalita} in parità: i meme restano in bozza, pronti per la prossima volta.",
    ],
  },
};

// ================================================================ BOX
const STRISCIA_VITTORIE = [
  "{s} vola: è la {n}ª vittoria di fila. Qualcuno lo fermi!",
  "Inarrestabile {s}: {n} successi consecutivi e {p} non {p:entra/entrano} più dalla porta.",
  "{n} vittorie di fila per {s}: {p} {p:ha/hanno} già chiesto il prezzo di una bacheca nuova.",
];
const STRISCIA_SCONFITTE = [
  "Crisi nera per {s}: {n} sconfitte di fila. Si parla già di ritiro punitivo.",
  "{s} non vince più: {n} ko consecutivi. {p} {p:smentisce/smentiscono} l'esonero di sé stess{p:o/i}.",
  "{n} sconfitte di fila per {s}: il medico consiglia a {p} di non guardare la classifica a stomaco pieno.",
];
const CAPOLISTA = [
  "{s} comanda la classifica con {pt}: {p} si {p:sente/sentono} già con la coppa in mano.",
  "In vetta c'è sempre {s} ({pt}). Gli inseguitori sperano in un passo falso.",
  "{s} capolista a quota {pt}: ma attenzione, la stagione è lunga e le casse sono vuote.",
  "{s} guarda tutti dall'alto ({pt}). {p} {p:soffre/soffrono} un po' di vertigini, ma non lo {p:dice/dicono}.",
];
const FONDO = [
  "In fondo alla classifica {s} sogna almeno il paracadute: magra consolazione, ma sono crediti.",
  "{s} ultimo con {pt}. Il paracadute si avvicina, la dignità si allontana.",
  "{s} chiude la fila con {pt}: almeno da lì si vede bene tutta la classifica.",
];
const RADIOMERCATO = [
  "Secondo indiscrezioni (totalmente inventate), {acq} avrebbe messo gli occhi su {gioc} di {prop}. Il prezzo? 'Fuori mercato', giura {pprop}.",
  "Clamoroso dal nostro inviato: {pacq} avrebbe chiamato {pprop} alle 2 di notte per {gioc}. Risposta: 'Non è in vendita, e vai a dormire'.",
  "Radiomercato: {gioc} sarebbe scontento a {prop}. {pacq} è pronto a farsi avanti, il salary cap un po' meno.",
  "Voci di corridoio: {prop} potrebbe sacrificare {gioc} per sistemare il bilancio. In fila ci sarebbe già {acq}.",
  "Pazza idea di {pacq}: scambiare mezza rosa per {gioc}. {pprop} ride, ma intanto ascolta.",
  "Dalla segreteria di {prop} trapela un 'mai dire mai' su {gioc}. {acq} prepara la valigetta coi crediti.",
  "{gioc} avvistato a cena con {pacq}. Hanno diviso il conto: secondo i maligni è il primo passo verso un prestito al 50%.",
  "Offerta shock di {acq} per {gioc}: tre crediti, un abbonamento in palestra e una pacca sulla spalla. {pprop} ci sta pensando, purtroppo.",
  "Il procuratore di {gioc} ha visitato la sede di {acq}. Ha chiesto solo dov'era il bagno, ma il mercato è fatto di segnali.",
];
const DICHIARAZIONI = [
  "'Questa squadra è costruita per vincere, anche se la classifica dice il contrario.' ({p}, {s})",
  "'I voti di questa giornata? Una vergogna, chiederò spiegazioni.' ({p}, {s})",
  "'Il mercato di gennaio? Siamo coperti. Più o meno.' ({p}, {s})",
  "'Io non guardo la classifica. La guardo solo quando sono primo.' ({p}, {s})",
  "'Lo stadio nuovo arriverà. Prima o poi. Forse.' ({p}, {s})",
  "'Il salary cap è un concetto, non un limite.' ({p}, {s})",
  "'Gli scambi li faccio solo alle due di notte, è lì che si vedono i veri dirigenti.' ({p}, {s})",
  "'Il fantacalcio è uno sport di testa. Peccato che i miei giocatori usino i piedi.' ({p}, {s})",
  "'Rinnovare? Prima voglio vedere le prossime tre giornate.' ({p}, {s})",
  "'Abbiamo un progetto triennale. Il problema sono i primi tre anni.' ({p}, {s})",
  "'La panchina è lunga, è la coperta che è corta.' ({p}, {s})",
];

// ---------------------------------------------------------------- PAGELLE DEI PRESIDENTI
const PAGELLE: Record<number, string[]> = {
  9: ["Partita perfetta: se {p:avesse/avessero} schierato anche il magazziniere, avrebbe preso 7.", "Non sbaglia{p:/no} un cambio da agosto. Sospetti di doping tattico.", "Formazione da manuale: {p:ha/hanno} indovinato pure il meteo.", "Sembra{p:/no} Ancelotti, ma con meno sopracciglio.", "Ogni scelta un bonus. {p:Lo/Li} stanno già studiando a Coverciano."],
  8: ["Mano felice in sede di formazione: {p:ha/hanno} azzeccato pure il ballottaggio impossibile.", "Bella prova: manca solo il giro di campo con la sciarpa.", "Lettura della partita impeccabile, almeno a posteriori.", "Panchina gestita come un direttore d'orchestra. Stonato solo l'inno.", "Si {p:merita/meritano} un caffè. Pagato da sé stess{p:o/i}, ovviamente."],
  7: ["Buona giornata, di quelle che si raccontano solo a chi non ha visto la partita.", "Gestione solida, come una mensola montata dal suocero.", "Compitino fatto bene: niente lode, niente lividi.", "Ordinato, preciso, quasi noioso. Ma i punti contano.", "Non {p:ha/hanno} inventato nulla, ma nemmeno sbagliato granché."],
  6: ["Galleggia{p:/no} con dignità, come un pedalò a ferragosto.", "Un 6 che sa di 'poteva andare peggio', e infatti è andata peggio agli altri.", "Formazione senza sorprese: il riassunto della settimana di un commercialista.", "Sufficienza stiracchiata, come i calzettoni a fine partita.", "Né infamia né lode: più che altro sbadigli.", "Sei politico, che con questa crisi è già tanto."],
  5: ["Due panchinari in campo e un titolare in tribuna: il lato B della domenica.", "{p:Ha/Hanno} puntato sul giocatore in forma. Era in forma l'anno scorso.", "La formazione l'{p:ha/hanno} fatta in fila alla posta, e si vede.", "Formazione fatta con la luce spenta.", "{p:Ha/Hanno} schierato il portiere giusto nella giornata sbagliata.", "Insufficiente: rimandat{p:o/i} a settembre, ma il fanta non aspetta."],
  4: ["Prestazione così brutta che il voto se l'è vergognato da solo.", "{p:Ha/Hanno} sbagliato tutto tranne il nome della squadra.", "A fine partita {p:ha/hanno} chiesto il rimborso del biglietto: per la propria squadra.", "Ha{p:/nno} schierato la formazione del 2019 per nostalgia.", "Voto basso, ma il morale è più basso.", "Si consiglia a {p} un periodo di riposo, magari lontano dall'app."],
};
const voto = (pt: number) => (pt >= 80 ? 9 : pt >= 75 ? 8 : pt >= 70 ? 7 : pt >= 66 ? 6 : pt >= 62 ? 5 : 4);

// ---------------------------------------------------------------- IL NUMERO DELLA GIORNATA
const NUMERI = [
  { tipo: "gol", testi: ["{n} gol in tutta la giornata. {c}", "Sono {n} i gol segnati in giornata. {c}"] },
  { tipo: "max", testi: ["{n} punti: il punteggio più alto, firmato {s}. {c}", "{n}: tanto ha fatto {s}, il migliore della giornata. {c}"] },
  { tipo: "scarto", testi: ["{n} punti di distanza nella partita più squilibrata. {c}", "Lo scarto più ampio: {n} punti. {c}"] },
];
const COMMENTI_NUMERO = [
  "Un numero che da solo non dice niente, ma messo qui fa la sua figura.",
  "Gli statistici sono già al lavoro, i bookmaker in ferie.",
  "Tenetelo a mente: tornerà utile al prossimo litigio sul gruppo.",
  "Secondo i nostri calcoli, è un numero.",
];

// ---------------------------------------------------------------- IL ROMPIPALLONE DI LO JOSEF
// Battute e riflessioni comiche, stile giornale satirico. Segnaposto: {s} squadra, {p} presidente, {g} giocatore.
const ROMPIPALLONE = [
  "Il salary cap è come la dieta: tutti lo rispettano fino a gennaio.",
  "Mi chiedono perché {s} non vince mai in trasferta. Semplice: nessuno ha dato a {p} l'indirizzo.",
  "Il monte contratti massimo è di 55 anni. Finalmente qualcosa in questa lega che va in pensione prima di noi.",
  "Ho proposto uno scambio a {p}: io gli davo ragione, {p:lui/loro} mi dava{p:/no} {g}. Non {p:ha/hanno} accettato, ma ci {p:ha/hanno} pensato tre giorni.",
  "Il modificatore di difesa è come il regolamento del condominio: nessuno l'ha letto, ma decide tutto lui.",
  "Dicono che {s} abbia il bilancio in rosso. Io dico che è solo timido.",
  "La tranche del 1° gennaio è l'unico regalo di Natale che arriva in ritardo e nessuno si lamenta.",
  "Se {s} vince il campionato, {p} {p:ha/hanno} promesso di andare a piedi fino al bar. Il bar è sotto casa, ma è il pensiero che conta.",
  "Statistica della settimana: chi schiera undici titolari ha più probabilità di schierare undici titolari.",
  "Il pareggio è una vittoria che ha perso la fiducia in sé stessa.",
  "{g} ha chiesto il rinnovo. {p} {p:ha/hanno} risposto: 'Prima rinnova la media voto'.",
  "Ho scoperto perché si chiama Mantra: dopo tre giornate lo ripeti per non piangere.",
  "Il trequartista è un centrocampista che non ha finito gli studi da attaccante.",
  "Bilancio negativo: quando i crediti finiscono prima del mese, e il mese prima della stagione.",
  "Il fantacalcio è uno sport di squadra: vince chi ha la squadra.",
  "Il mercato invernale è come i saldi: compri cose che non ti servono a prezzi che non puoi permetterti.",
  "{s} gioca un calcio così corto che per allungarlo ci hanno dovuto aggiungere il brodo.",
  "Prima di ogni giornata {p} {p:accende/accendono} un cero. Poi lo {p:spegne/spengono}: costa, e il salary cap è vicino.",
  "Il portiere è l'unico che può prendere tre gol e dire che è colpa della difesa. La difesa dice che è colpa del modificatore. Il modificatore non parla con la stampa.",
  "La plusvalenza è quando vendi {g} e ti senti più intelligente di quanto tu sia. La minusvalenza è quando te ne accorgi.",
  "Il paracadute dell'ultima vale 15 crediti. Con 16 ti danno anche l'aereo.",
  "Lo stadio piccolo ha 15.000 posti. Quello di {s} ne ha 15.001: c'è anche {p}, che però sta in piedi.",
  "Ho chiesto a {g} il segreto della sua forma. Mi ha detto: 'Mangio bene, dormo tanto e gioco al fanta di qualcun altro'.",
  "Indiscrezione: il bonus alla firma sarà pagato in penne. Così almeno si firma meglio.",
  "{p} {p:dice/dicono} che la squadra è in costruzione. I vicini hanno chiamato il geometra.",
  "La differenza tra un fantallenatore e un allenatore vero? Quello vero, ogni tanto, viene esonerato.",
  "I gol si contano da 66 punti. Sotto i 66 si contano le scuse.",
  "Oggi {g} ha segnato. Purtroppo, al fanta, giocava per gli altri.",
  "Se il fantacalcio fosse facile, si chiamerebbe calcio.",
  "Ho visto {p} sorridere. Poi ho capito che era la foto profilo del 2019.",
  "La rosa di {s} profuma di primavera: tutti in fiore, nessuno in campo.",
  "Panchina lunga, coperta corta, presidente stretto.",
  "Notizia buona e notizia cattiva per {s}. Quella buona: la stagione finisce il 30 giugno. Quella cattiva: ricomincia il 1° luglio.",
  "Il Gazzetta del Bruco è l'unico giornale che si legge partendo dal fondo. Della classifica.",
  "Il calcio è fatto di episodi. Il fanta è fatto di episodi che tu non hai schierato.",
  "Un tempo si diceva 'squadra che vince non si cambia'. Al fanta si dice 'squadra che vince, chissà come'.",
  "Rinnovare un contratto è come rinnovare un abbonamento in palestra: ci credi sempre, ci vai mai.",
  "Mi hanno chiesto cos'è il conguaglio a rate. È un debito con l'ansia spalmata su sei tranche.",
  "Il budget Under 21 serve a comprare giovani promesse. Le promesse, si sa, non vanno mantenute.",
  "{g} è stato visto parlare con un procuratore. Era il suo riflesso in vetrina: si sono lasciati male.",
  "La luxury tax colpisce chi spende troppo. In pratica è la versione ufficiale del 'te l'avevo detto'.",
  "Chi semina vento raccoglie tempesta. Chi semina {g} raccoglie al massimo un 6 in pagella.",
  "Il miglior attacco è la difesa. La miglior difesa è non leggere la classifica.",
  "Il mister vero dice 'pensiamo partita per partita'. {p} {p:pensa/pensano} formazione per formazione, e sbaglia{p:/no} lo stesso.",
  "Fra le tante squadre della lega, {s} è sicuramente una di quelle.",
];

// ---------------------------------------------------------------- CRONACA DAL CAMPO (formazioni di Leghe)
// Segnaposto in più: {marc} marcatori, {mvp} {mvpfv} il migliore, {flop} {flopv} il peggiore, {esp} espulsi,
// {rig} rigori sbagliati, {aut} autogol, {par} rigori parati, {sub} chi è entrato dalla panchina, {n} quanti.
const C_MARC_V = [
  "In campo per {v} vanno a segno {marc}.",
  "Per {v} timbrano il cartellino {marc}.",
  "{marc}: sono loro a firmare la serata di {v}.",
  "I gol di {v} portano la firma di {marc}.",
  "{pv} {pv:ringrazia/ringraziano} {marc}, che la buttano dentro quando serve.",
];
const C_MARC_P = [
  "A {p} non bastano i gol di {marc}.",
  "Per {p} segna{n1:/no} {marc}, ma è solo un'illusione.",
  "{marc} ci prova{n1:/no} per {p}, ma il resto della squadra è rimasto negli spogliatoi.",
];
const C_MARC_PARI = [
  "Gol di {marc}, e alla fine nessuno ha ragione.",
  "Segnano {marc}: tutto bello, tutto inutile.",
];
const C_MVP = [
  "Il migliore è {mvp}, che chiude con {mvpfv} di fantavoto.",
  "{mvp} ({mvpfv}) si prende la copertina.",
  "Uomo partita: {mvp}, {mvpfv} e applausi.",
  "{mvp} gioca un'altra partita rispetto a tutti: {mvpfv} di fantavoto.",
  "Da incorniciare la serata di {mvp}: {mvpfv}.",
];
const C_FLOP = [
  "Serata da dimenticare per {flop}: {flopv} in pagella.",
  "{flop} non pervenuto ({flopv}): a fine gara si cerca ancora il suo nome sul tabellino.",
  "Il peggiore? {flop}, {flopv}. Qualcuno lo avvisi che si giocava.",
  "{flop} chiude con {flopv}: le voci di un trasferimento in Promozione si fanno insistenti.",
];
const C_ESP = [
  "{esp} si fa cacciare: rosso e malus, complimenti.",
  "Espulso {esp}: la panchina ringrazia per la compagnia.",
];
const C_RIG = [
  "{rig} sbaglia dal dischetto: un rigore che pesa come un mattone.",
  "Rigore sbagliato da {rig}: il pallone sta ancora salendo.",
];
const C_AUT = [
  "Autogol di {aut}: un regalo che nessuno aveva chiesto.",
  "{aut} la mette nella porta sbagliata. Succede, ma non dovrebbe.",
];
const C_PAR = [
  "{par} para un rigore e diventa santo per un giorno.",
  "Rigore parato da {par}: il bonus più bello che ci sia.",
];
const C_SUB = [
  "Dalla panchina entra{n1:/no} {sub}: la formazione titolare era più un'idea che una realtà.",
  "{n} titolari senza voto: dentro {sub}, la panchina lunga serve a questo.",
];

export type GiocCronaca = { nome: string; v: number | null; fv: number | null; ev: string[]; gioca: boolean; panchina: boolean };

function fattiSquadra(l: GiocCronaca[] | undefined) {
  if (!l) return null;
  const in_campo = l.filter((x) => x.gioca && x.v !== null);
  const conta = (x: GiocCronaca, e: string) => x.ev.filter((y) => y === e).length;
  const elenco = (e: string[]) => in_campo.map((x) => ({ x, n: e.reduce((t, k) => t + conta(x, k), 0) })).filter((y) => y.n > 0)
    .map((y) => (y.n > 1 ? `${y.x.nome} (${y.n})` : y.x.nome));
  const lista = (a: string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} e ${a[a.length - 1]}`);
  const marc = elenco(["Gol segnato", "Rigore segnato"]);
  const mvp = in_campo.find((x) => x.ev.includes("Player of the match")) ?? [...in_campo].sort((a, b) => (b.fv ?? 0) - (a.fv ?? 0))[0];
  const flop = [...in_campo].sort((a, b) => (a.v ?? 10) - (b.v ?? 10))[0];
  const sub = l.filter((x) => x.panchina && x.gioca && x.v !== null).map((x) => x.nome);
  return {
    marc: lista(marc), nMarc: marc.length, mvp, flop,
    esp: lista(elenco(["Espulsione"])), rig: lista(elenco(["Rigore sbagliato"])), aut: lista(elenco(["Autogol"])),
    par: lista(elenco(["Rigore parato"])), sub: lista(sub), nSub: sub.length,
  };
}

// ---------------------------------------------------------------- dati in ingresso
export type SquadraG = { id: number; nome: string; presidente: string };
export type PartitaG = { giornata: number; casa_id: number; ospite_id: number; punti_casa: number | null; punti_ospite: number | null };
export type GiocatoreG = { nome: string; squadra_id: number; quotazione: number };

export type Articolo = { titolo: string; testo: string; etichetta: string | null; risultato: string; peso: number };
export type Pagella = { squadra: string; presidente: string; voto: number; commento: string };
export type Giornale = {
  giornata: number; principale: Articolo | null; articoli: Articolo[]; classifica: string[]; topFlop: string[];
  radiomercato: string[]; ufficiale: string[]; dichiarazioni: string[];
  pagelle: Pagella[]; numero: string | null; rompipallone: string[];
};

const plurale = (s: SquadraG | undefined) => !!s && s.presidente.includes(" e ");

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
                               giocatori: GiocatoreG[] = [], ufficiale: string[] = [],
                               cronache: Record<number, GiocCronaca[]> = {}): Giornale {
  const R = rng(stagione, giornata);
  // nella stessa edizione un testo non si ripete finché ce ne sono altri liberi
  const usati = new Set<string>();
  const nuovo = (l: string[]) => { const liberi = l.filter((x) => !usati.has(x)); const x = R.scegli(liberi.length ? liberi : l); usati.add(x); return x; };
  // racconto dal campo: 2-4 fatti veri presi dalle formazioni di Leghe (se caricate)
  type Fatti = ReturnType<typeof fattiSquadra>;
  const cronaca = (a: Fatti, b: Fatti, kw: Kw, pl: Record<string, boolean>, esito: "vince" | "pari"): string => {
    if (!a || !b) return "";
    const frasi: string[] = [];
    const k = (f: NonNullable<Fatti>, extra: Kw = {}) => ({ ...kw, marc: f.marc, n1: f.nMarc, sub: f.sub, n: f.nSub, esp: f.esp, rig: f.rig, aut: f.aut, par: f.par, ...extra });
    const plN = (n: number) => ({ ...pl, n1: n > 1 });
    if (esito === "vince") {
      if (a.marc) frasi.push(fmt(nuovo(C_MARC_V), k(a), plN(a.nMarc)));
      if (b.marc && R.random() < 0.6) frasi.push(fmt(nuovo(C_MARC_P), k(b), plN(b.nMarc)));
    } else if (a.marc || b.marc) {
      frasi.push(fmt(nuovo(C_MARC_PARI), { ...kw, marc: [a.marc, b.marc].filter(Boolean).join(" e ") }));
    }
    if (a.mvp) frasi.push(fmt(nuovo(C_MVP), { ...kw, mvp: a.mvp.nome, mvpfv: num(a.mvp.fv ?? 0) }, pl));
    const peggiore = b.flop && (!a.flop || (b.flop.v ?? 10) <= (a.flop.v ?? 10)) ? b.flop : a.flop;
    if (peggiore && (peggiore.v ?? 10) <= 5 && R.random() < 0.7) frasi.push(fmt(nuovo(C_FLOP), { ...kw, flop: peggiore.nome, flopv: num(peggiore.v ?? 0) }, pl));
    for (const f of [a, b]) {
      if (f.esp) frasi.push(fmt(nuovo(C_ESP), k(f)));
      if (f.rig) frasi.push(fmt(nuovo(C_RIG), k(f)));
      if (f.aut) frasi.push(fmt(nuovo(C_AUT), k(f)));
      if (f.par) frasi.push(fmt(nuovo(C_PAR), k(f)));
    }
    const perPanchina = [a, b].find((f) => f.nSub >= 2);
    if (perPanchina && R.random() < 0.5) frasi.push(fmt(nuovo(C_SUB), k(perPanchina), plN(perPanchina.nSub)));
    return " " + frasi.slice(0, 4).join(" ");
  };
  const tmap = new Map(squadre.map((s) => [s.id, s]));
  const pres = (s: SquadraG) => s.presidente || "il presidente";
  const r = righe(partite);
  const posPrima = new Map(classificaFino(squadre, r, giornata - 1).map((x, i) => [x.id, i]));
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
      const scarto = Math.abs(sv - sp);
      const kw: Kw = { v: v.nome, p: pr.nome, pv: pres(v), pp: pres(pr), gv, gp, sv: num(sv), sp: num(sp), scarto: num(scarto), rivalita: riv?.nome ?? "" };
      const pl = { pv: plurale(v), pp: plurale(pr) };
      const diff = gv - gp;
      const base = gv >= 5 && diff >= 3 ? TITOLI_MANITA : diff >= 3 ? TITOLI_GOLEADA : diff === 2 ? TITOLI_NETTA : TITOLI_MISURA;
      // titoli "di situazione": si mescolano a quelli normali
      const extra: string[] = [];
      if (scarto <= 1.5) extra.push(...TITOLI_FOTOFINISH);
      if (sp >= 72) extra.push(...TITOLI_BEFFA);
      if (sv < 70) extra.push(...TITOLI_BRUTTA);
      if (giornata > 3 && (posPrima.get(v.id) ?? 0) - (posPrima.get(pr.id) ?? 0) >= 3) extra.push(...TITOLI_SGAMBETTO);
      const pool = extra.length && R.random() < 0.65 ? extra : base;
      titolo = fmt(nuovo(pool), kw, pl);
      testo = fmt(nuovo(diff >= 2 ? CRONACA_NETTA : CRONACA_MISURA), kw, pl);
      if (riv) testo = fmt(nuovo(RIV[riv.tipo].vince), kw, pl) + " " + testo;
      testo += cronaca(fattiSquadra(cronache[v.id]), fattiSquadra(cronache[pr.id]), kw, pl, "vince");
    } else {
      const kw: Kw = { a: ta.nome, b: tb.nome, pa: pres(ta), pb: pres(tb), ga, gb, sa: num(sa), sb: num(sb), rivalita: riv?.nome ?? "" };
      const pl = { pa: plurale(ta), pb: plurale(tb) };
      titolo = fmt(nuovo(ga === 0 ? TITOLI_ZERO : ga >= 3 ? TITOLI_SPETTACOLO : TITOLI_PARI), kw, pl);
      testo = fmt(nuovo(CRONACA_PARI), kw, pl);
      if (riv) testo = fmt(nuovo(RIV[riv.tipo].pari), kw, pl) + " " + testo;
      testo += cronaca(fattiSquadra(cronache[ta.id]), fattiSquadra(cronache[tb.id]), { ...kw, v: ta.nome, p: tb.nome, pv: kw.pa, pp: kw.pb }, { pv: pl.pa, pp: pl.pb }, "pari");
    }
    articoli.push({ titolo, testo, peso, etichetta: riv ? `⚔️ ${riv.nome.toUpperCase()}` : null, risultato: `${ta.nome} ${ga}-${gb} ${tb.nome} (${num(sa)} - ${num(sb)})` });
  }
  articoli.sort((a, b) => b.peso - a.peso);

  // classifica e strisce
  const box: string[] = [];
  const ora = classificaFino(squadre, r, giornata);
  const prima = giornata > 1 ? classificaFino(squadre, r, giornata - 1) : [];
  const conS = (s: SquadraG, extra: Kw = {}) => ({ kw: { s: s.nome, p: pres(s), ...extra }, pl: { p: plurale(s) } });
  if (ora.length) {
    const top = tmap.get(ora[0].id)!;
    const punti = (n: number) => `${n} punt${n === 1 ? "o" : "i"}`;
    { const { kw, pl } = conS(top, { pt: punti(ora[0].pt) }); box.push(fmt(nuovo(CAPOLISTA), kw, pl)); }
    const last = tmap.get(ora[ora.length - 1].id)!;
    if (ora.length > 3) { const { kw, pl } = conS(last, { pt: punti(ora[ora.length - 1].pt) }); box.push(fmt(nuovo(FONDO), kw, pl)); }
    if (prima.length && prima.some((x) => x.pt > 0)) {
      const posP = new Map(prima.map((x, i) => [x.id, i]));
      const salti = ora.map((x, i) => [(posP.get(x.id) ?? i) - i, x.id] as [number, number]);
      const su = salti.reduce((a, b) => (b[0] > a[0] ? b : a)), giu = salti.reduce((a, b) => (b[0] < a[0] ? b : a));
      if (su[0] >= 2) box.push(`📈 Balzo di ${tmap.get(su[1])!.nome}: +${su[0]} posizioni in classifica.`);
      if (giu[0] <= -2) box.push(`📉 Scivolone di ${tmap.get(giu[1])!.nome}: ${giu[0]} posizioni.`);
    }
  }
  for (const s of squadre) {
    const [tipo, n] = striscia(s.id, r, giornata);
    const { kw, pl } = conS(s, { n });
    if (n >= 3 && tipo === "V") box.push(fmt(nuovo(STRISCIA_VITTORIE), kw, pl));
    else if (n >= 3 && tipo === "S") box.push(fmt(nuovo(STRISCIA_SCONFITTE), kw, pl));
  }

  // top e flop
  const diGiornata = r.filter((x) => x.giornata === giornata && tmap.has(x.sq));
  const topFlop: string[] = [];
  if (diGiornata.length) {
    const best = diGiornata.reduce((a, b) => (b.fatti > a.fatti ? b : a)), worst = diGiornata.reduce((a, b) => (b.fatti < a.fatti ? b : a));
    topFlop.push(`🔝 Miglior punteggio: ${tmap.get(best.sq)!.nome} con ${num(best.fatti)}`);
    topFlop.push(`🥶 Peggior punteggio: ${tmap.get(worst.sq)!.nome} con ${num(worst.fatti)}`);
  }

  // pagelle dei presidenti
  const pagelle: Pagella[] = diGiornata
    .sort((a, b) => b.fatti - a.fatti)
    .map((x) => {
      const s = tmap.get(x.sq)!; const v = voto(x.fatti);
      return { squadra: s.nome, presidente: pres(s), voto: v, commento: fmt(nuovo(PAGELLE[v]), { p: pres(s) }, { p: plurale(s) }) };
    });

  // il numero della giornata
  let numero: string | null = null;
  if (diGiornata.length) {
    const n = R.scegli(NUMERI);
    const golTot = diGiornata.reduce((t, x) => t + gol(x.fatti), 0);
    const best = diGiornata.reduce((a, b) => (b.fatti > a.fatti ? b : a));
    const scarto = Math.max(...diGiornata.map((x) => Math.abs(x.fatti - x.subiti)));
    const val = n.tipo === "gol" ? golTot : n.tipo === "max" ? num(best.fatti) : num(scarto);
    numero = fmt(nuovo(n.testi), { n: val, s: tmap.get(best.sq)!.nome, c: nuovo(COMMENTI_NUMERO) });
  }

  // radiomercato: voci inventate su giocatori veri
  const pregiati = giocatori.filter((g) => tmap.has(g.squadra_id)).sort((a, b) => b.quotazione - a.quotazione).slice(0, 40);
  const voci: string[] = [];
  if (pregiati.length && squadre.length > 1) {
    for (let i = 0; i < Math.min(3, pregiati.length); i++) {
      const g = R.scegli(pregiati);
      const prop = tmap.get(g.squadra_id)!;
      const acq = R.scegli(squadre.filter((s) => s.id !== prop.id));
      voci.push(fmt(nuovo(RADIOMERCATO), { gioc: g.nome, prop: prop.nome, pprop: pres(prop), acq: acq.nome, pacq: pres(acq) }));
    }
  }

  const dichiarazioni = R.campione(squadre, 2).map((s) => fmt(nuovo(DICHIARAZIONI), { p: pres(s), s: s.nome }));

  // il rompipallone di Lo Josef: due battute, su squadre e giocatori veri
  const rompipallone = Array.from({ length: 2 }, () => {
    const s = R.scegli(squadre);
    const g = pregiati.length ? R.scegli(pregiati).nome : "il centravanti";
    return fmt(nuovo(ROMPIPALLONE), { s: s.nome, p: pres(s), g }, { p: plurale(s) });
  });

  return {
    giornata, principale: articoli[0] ?? null, articoli: articoli.slice(1), classifica: box, topFlop,
    radiomercato: [...new Set(voci)], ufficiale, dichiarazioni, pagelle, numero, rompipallone,
  };
}
