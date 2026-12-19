import { Suspense } from "react";
import { Caricamento, Pagina } from "@/components/ui";
import { contratti, giocatori, regole, squadre, stagioneAttiva } from "@/lib/dati";
import { leggi } from "@/lib/db";
import { utenteCorrente } from "@/lib/sessione";
import Simulatore from "./Simulatore";

export const metadata = { title: "Cosa succede se" };

async function Contenuto() {
  const [sq, ctt, gioc, rg, st, rate, ese, { profilo }] = await Promise.all([
    squadre(), contratti(), giocatori(), regole(), stagioneAttiva(),
    leggi<{ paga_id: number; riceve_id: number; importo: number; scadenza: string }>("rate_conguaglio", { isNull: ["pagata_il"] }),
    leggi<{ stagione_id: number; chiave: string }>("scadenze_eseguite"),
    utenteCorrente(),
  ]);
  const fatte = ese.filter((e) => e.stagione_id === st.id).map((e) => e.chiave);
  return (
    <Simulatore
      squadre={sq.map((s) => ({ id: s.id, nome: s.nome, cassa: s.cassa, monte: Number(s.monte_ingaggi), anni: s.anni_contratto, stadio: s.stadio_livello }))}
      contratti={ctt.map((c) => ({
        id: c.id, giocatore_id: c.giocatore_id, nome: c.nome, ruoli: c.ruoli, squadra_id: c.squadra_id, in_prestito_a: c.in_prestito_a,
        pct: c.prestito_percentuale ?? 0, stipendio: c.stipendio, quotazione: c.quotazione, anni: c.anni_residui + (c.rinnovo_anni ?? 0),
        anni_residui: c.anni_residui, rinnovato: c.rinnovo_anni !== null, invernale: c.invernale, fuori: c.fuori_serie_a,
      }))}
      liberi={gioc.filter((g) => !ctt.some((c) => c.giocatore_id === g.id)).map((g) => ({ id: g.id, nome: g.nome, ruoli: g.ruoli, quotazione: g.quotazione }))}
      regole={rg}
      stagione={st.id}
      rate={rate}
      fatte={fatte}
      mia={profilo?.squadra_id ?? null}
    />
  );
}

export default function PaginaSimulatore() {
  return (
    <Pagina titolo="🧮 Cosa succede se…" sotto="Prova svincoli, cessioni, acquisti e rinnovi: nessuna operazione vera, solo conti">
      <Suspense fallback={<Caricamento />}>
        <Contenuto />
      </Suspense>
    </Pagina>
  );
}
