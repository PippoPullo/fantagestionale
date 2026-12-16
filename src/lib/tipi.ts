export type Stagione = { id: number; nome: string; attiva: boolean; giornata_a_inizio: number };

export type Squadra = {
  id: number; nome: string; sigla: string; stadio_nome: string | null; stadio_livello: string;
  cassa: number; monte_ingaggi: number; anni_contratto: number; giocatori: number; u21_spesi: number;
};

export type Contratto = {
  id: number; giocatore_id: number; squadra_id: number; stipendio: number; stagione_inizio: number; stagione_fine: number;
  prezzo_acquisto: number; prima_asta: boolean; invernale: boolean; rinnovo_stipendio: number | null; rinnovo_anni: number | null;
  fuori_serie_a: boolean; note: string | null; nome: string; ruoli: string; squadra_a: string | null; quotazione: number;
  anni_residui: number; in_prestito_a: number | null; prestito_percentuale: number | null; prestito_fino: number | null; squadra_in_campo: number;
};

export type RigaClassifica = {
  squadra_id: number; nome: string; sigla: string; g: number; v: number; n: number; p: number;
  gf: number; gs: number; dr: number; punti: number; fanta_totali: number; penalita: number;
};

export type Partita = {
  id: number; giornata: number; giornata_a: number | null; casa_id: number; ospite_id: number;
  punti_casa: number | null; punti_ospite: number | null;
};

export type Giocatore = { id: number; nome: string; ruoli: string; squadra_a: string | null; quotazione: number; fvm: number | null };

export type Movimento = { id: number; squadra_id: number; importo: number; tipo: string; descrizione: string; creato_il: string };

export type Under21 = { id: number; giocatore_id: number; squadra_id: number; costo: number; presenze: number; stato: string };

export type Regola = { chiave: string; valore: number; descrizione: string };
