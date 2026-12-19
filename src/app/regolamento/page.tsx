import { Pagina, Scheda } from "@/components/ui";

export const metadata = { title: "Regolamento" };

// Testo del regolamento (fantacontratti_regolamento.docx), riassunto fedele. Le interpretazioni sono in DECISIONI.md.
const REGOLAMENTO: string[] = [
  "**Attenzione alla scadenza dei contratti al 30 giugno.**",
  "**1. Budget iniziale e rosa.** Alla prima stagione 500 milioni solo per l'asta iniziale (giocatori + stadio); quello che avanza viene azzerato. Rosa minima: 3 portieri e 21 giocatori di movimento, nessun massimo. Modalità Mantra.",
  "**2. Fondi annuali.** 480 milioni a stagione in 4 tranche da 120: 1° ottobre, 1° gennaio, 1° aprile, 30 giugno. La cassa è cumulabile e senza limiti.",
  "**3. Under 21.** Budget di 30 milioni a stagione. Chi è preso all'asta principale non può andare nella rosa U21. L'asta U21 si fa a parte, subito dopo l'asta principale e dopo quella di riparazione. Gli U21 non pesano sul monte stipendi. Dopo più di 5 presenze (alla 6ª) l'U21 passa in prima squadra: contratto entro il 30 giugno, altrimenti svincolato a 0. A 22 anni passa in prima squadra ed entra a libro paga al 30 giugno, con le normali regole; senza contratto entro il 30 giugno è svincolato a 0.",
  "**4. Salary cap e luxury tax.** Tetto stipendi 380. Si può superare pagando la luxury tax: il 50% dell'eccedenza per eccesso, minimo 10. Si riscuote entro il 30 giugno e si ridistribuisce interamente il 1° luglio tra chi ha rispettato il tetto, privilegiando le ultime in classifica, con al massimo 1 credito di differenza tra due squadre vicine. Vale anche con il bilancio negativo.",
  "**5. Bilancio negativo.** Se al 30 giugno la cassa non basta per gli stipendi, viene svincolato il giocatore con la quotazione più alta; la squadra incassa il 50% del prezzo d'acquisto diviso per gli anni di contratto (per eccesso; per un giocatore arrivato con uno scambio vale il prezzo pagato dalla prima squadra). Si ripete finché gli stipendi rimasti si possono pagare. In più, 3 punti di penalizzazione nella stagione successiva.",
  "**6. Trasferimenti e scambi.** Ammesse cessioni, prestiti, scambi, clausole, obblighi di riscatto, rateizzazioni e bonus. Uno scambio è valido da solo se la differenza tra i valori attuali dei giocatori (conguagli compresi) non supera 10 crediti; altrimenti serve la maggioranza dei partecipanti non coinvolti; in parità la squadra che riceve più valore paga la differenza a fondo perduto. Vietato usare denaro reale: esclusione dal mercato e dagli introiti per una stagione e -20 punti. Prestiti: diritto di riscatto escluso; stipendio divisibile; durata minima fino a fine stagione; non annullabili da soli; giocatore in prestito non svincolabile.",
  "**7. Contratti e stipendi.** Durata massima 3 anni, tutti con riferimento al 1° luglio (un contratto di 1 anno firmato a gennaio scade il 30 giugno). Chi è comprato d'inverno pesa per intero sul tetto ma per metà sulla cassa (per eccesso). Stipendio = quotazione Mantra alla firma, fisso per tutto il contratto. Bonus alla firma (anche nei rinnovi) = 10% dello stipendio, all'intero più vicino, 0,5 per difetto, minimo 1 (esclusa la prima asta del 09/09/2025). Si rinnova solo nell'ultimo anno; il nuovo contratto parte dal 1° luglio con la quotazione al momento del rinnovo. Monte contratti: massimo 55 anni.",
  "**8. Svincolo e cessioni.** Svincolo volontario: si pagano gli stipendi promessi per gli anni di contratto. Cessione all'estero: rimborso = costo d'acquisto × quotazione attuale / quotazione all'acquisto (× 0,5 per la prima asta). Prestito nella realtà: crediti in base alla quotazione attuale; con riscatto, alla cessione definitiva si applica la formula dell'estero.",
  "**9. Stadi.** Grande: 75.000 posti, costo 100, manutenzione 20, ricavi 35, +1,5 in casa · Medio: 35.000, 50, 12, 22, +1 · Piccolo: 15.000, 20, 6, 12, +0,5. Manutenzione entro il 30 giugno, ricavi il 1° luglio. Solo upgrade, pagando la differenza, entro la prima asta della stagione. Senza manutenzione lo stadio scende di un livello la stagione dopo.",
  "**10. Punteggi.** Classico Fantacalcio (+3 gol, +1 assist, -0,5 ammonizione, -1 espulsione, D-Factor tranne il portiere). Primo gol a 66 punti, poi fasce da 4. Vittoria 3, pareggio 1, sconfitta 0. Bonus stadio solo in casa. Calendario dall'app Fantagazzetta; partite rinviate recuperate entro la giornata dopo, altrimenti 6 politico. Classifica con i criteri della Serie A prima degli spareggi.",
  "**11. Quote e premi (euro).** Quota 20 €. Formazione non inserita: 1ª volta gratis, poi 1, 2, 3 € … (si usa quella della giornata prima). Ultime tre: 6ª 5 €, 7ª 10 €, 8ª 10 €. Il 3° riprende la quota; il resto 70% al 1° e 30% al 2°. Chi lascia trova un sostituto.",
  "**12. Fine stagione.** Cassa e paracaduti si regolano il 1° luglio: ultima +15, penultima +10, terzultima +5. Quota da pagare entro l'asta di riparazione, poi penalità di 1, 2, 3… punti per giornata. Contratto da assegnare entro la giornata successiva all'acquisto. Casi non previsti: decidono gli altri partecipanti. Modifiche al regolamento: maggioranza 50% + 1."
];

const DECISIONI: string[] = [
  "**Prima rata stipendi**: si paga il **1° febbraio** (la seconda tranche resta il 1° gennaio).",
  "**Classifica a parità di punti**: come Leghe Fantacalcio (differenza reti, gol fatti, punteggio totale), non con gli scontri diretti.",
  "**Monte contratti** = anni residui + anni del rinnovo, sempre ≤ 55: l'app blocca acquisti, scambi e rinnovi che lo supererebbero. Il salary cap invece si può superare (si paga la luxury tax).",
  "**Acquisto**: subito prezzo d'asta + bonus alla firma. **Stipendi in due rate** (1° febbraio e 30 giugno), ognuna metà per eccesso; chi è preso d'inverno paga solo quella di giugno.",
  "**Svincolo volontario**: si paga subito lo stipendio che resta (stipendio × anni residui, meno la rata del 1° febbraio se già pagata). Nessuna penale.",
  "**Niente blocco di riacquisto** e niente date di mercato nell'app: scambi possibili tutto l'anno.",
  "**Vendita per soli crediti**: è uno scambio con il giocatore da una parte e solo crediti dall'altra. Il conguaglio si può pagare in 2, 4 o 6 rate: la prima subito, le altre alle date delle tranche.",
  "**Estero**: prezzo d'acquisto originale × quotazione attuale / stipendio dell'ultimo contratto (× 0,5 prima asta). Prestito nella realtà: o chiudi il contratto e incassi la quotazione attuale, o lo tieni (contano solo gli anni).",
  "**Prestiti tra squadre**: stipendio e tetto divisi in proporzione, anni al proprietario; durata fino al 30 giugno scelto.",
  "**Scambi oltre 10**: votazione nel gruppo, esito inserito dall'admin.",
  "**Luxury tax**: un solo controllo al 30 giugno. Ridistribuzione: 1 credito a testa a giri, l'avanzo alle più basse.",
  "**30 giugno**: tutto insieme; se la cassa va sotto zero scattano gli svincoli forzati. Cassa negativa (in qualsiasi momento) = mercato bloccato finché non rientra. Chi ha il giocatore il giorno di un pagamento paga la rata intera, senza calcoli proporzionali.",
  "**U21**: +30 a stagione cumulabili; presenza = inserito in formazione; svincolare un U21 non rimborsa il budget. Conta l'**anno di nascita**: nella stagione 2026/27 sono U21 i nati dal 2005 in poi.",
  "**Aste**: i giocatori si prendono **solo all'asta** (niente svincolati fuori asta). Asta classica, chiamate in ordine casuale per macroruolo (portieri, difensori, centrocampisti, trequartisti, attaccanti) secondo il primo ruolo di Leghe. Asta di riparazione a fine mercato invernale di Serie A. Se un'offerta vincente non è sostenibile, il giocatore va al secondo miglior offerente.",
  "**Rosa minima** (3 portieri + 21 di movimento) solo a fine asta principale: in stagione si può scendere sotto, senza penalità.",
  "**Contratto non assegnato** entro la giornata successiva all'acquisto: diventa di **1 anno**.",
  "**Risultati** da Leghe Fantacalcio; i soldi veri restano fuori dall'app.",
  "**Aste dal vivo** tra noi: l'esito lo inserisce l'admin.",
  "**Rinnovo**: lo fa l'allenatore, stipendio = quotazione attuale, costo = bonus alla firma. **Stadio**: lo potenzia l'admin."
];

function Testo({ t }: { t: string }) {
  const parti = t.split(/(\*\*[^*]+\*\*)/g);
  return <>{parti.map((p, i) => (p.startsWith("**") ? <strong key={i} className="text-slate-100">{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}</>;
}

export default function PaginaRegolamento() {
  return (
    <Pagina titolo="📖 Regolamento" sotto="Fanta a Contratti · Mantra. Si cambia solo con la maggioranza 50% + 1.">
      <Scheda>
        <div className="space-y-3 text-sm leading-relaxed text-slate-300">
          {REGOLAMENTO.map((p, i) => <p key={i}><Testo t={p} /></p>)}
        </div>
      </Scheda>
      <Scheda titolo="Come il sito interpreta i punti non chiari">
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
          {DECISIONI.map((d, i) => <li key={i}><Testo t={d} /></li>)}
        </ul>
      </Scheda>
    </Pagina>
  );
}
