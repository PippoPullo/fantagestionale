-- =====================================================================
-- FantaBrucone – nuovo schema (16/12/2026)
-- Tabelle NUOVE in italiano, accanto alle vecchie (che restano intatte).
-- Backup delle vecchie: schema backup_20261216.
-- =====================================================================

create table if not exists stagioni (
  id            smallint primary key,                 -- anno di inizio, es. 2026
  nome          text not null unique,                 -- '2026/2027'
  attiva        boolean not null default false,
  giornata_a_inizio smallint not null default 1,      -- giornata di Serie A da cui parte il fantacampionato
  note          text
);

create table if not exists squadre (
  id            smallint generated always as identity primary key,
  nome          text not null unique,
  sigla         text not null unique,                 -- MET, HER, …
  stadio_nome   text,
  stadio_livello text not null default 'Nessuno' check (stadio_livello in ('Nessuno','Piccolo','Medio','Grande')),
  vecchio_team_id integer,                            -- id nella vecchia tabella teams
  creata_il     timestamptz not null default now()
);

create table if not exists giocatori (
  id            integer generated always as identity primary key,
  nome          text not null unique,
  ruoli         text not null default '',             -- Mantra, es. 'Dd/E'
  squadra_a     text,                                 -- squadra di Serie A
  quotazione    smallint not null default 1,          -- quotazione Mantra attuale
  fvm           smallint,                             -- FVM di Fantacalcio (informativo)
  nato_il       date,
  fuori_lista   boolean not null default false,
  vecchio_player_id integer,
  aggiornato_il timestamptz not null default now()
);

-- Un contratto = un giocatore di proprietà di una squadra (sez. 7)
create table if not exists contratti (
  id            integer generated always as identity primary key,
  giocatore_id  integer not null references giocatori(id),
  squadra_id    smallint not null references squadre(id),       -- proprietario
  stipendio     smallint not null check (stipendio >= 0),
  stagione_inizio smallint not null references stagioni(id),
  stagione_fine smallint not null references stagioni(id),      -- scade il 30/6 di questa stagione
  prezzo_acquisto smallint not null default 0,                  -- crediti pagati all'acquisto (0 = non noto / stagione precedente)
  prima_asta    boolean not null default false,                 -- comprato alla prima asta 09/09/2025 (rimborso estero × 0,5)
  invernale     boolean not null default false,                 -- comprato nella sessione invernale (D5)
  rinnovo_stipendio smallint,                                   -- rinnovo firmato: parte dal 1° luglio dopo stagione_fine (D26)
  rinnovo_anni  smallint check (rinnovo_anni between 1 and 3),
  fuori_serie_a boolean not null default false,                 -- prestito nella realtà, tenuto in rosa (D10 b)
  stato         text not null default 'attivo' check (stato in ('attivo','scaduto','svincolato','ceduto','estero','forzato')),
  chiuso_il     timestamptz,
  note          text,
  creato_il     timestamptz not null default now(),
  check (stagione_fine >= stagione_inizio and stagione_fine - stagione_inizio <= 2)
);
create unique index if not exists contratti_un_attivo_per_giocatore on contratti(giocatore_id) where stato = 'attivo';

-- Prestiti tra squadre (sez. 6, D11, D12)
create table if not exists prestiti (
  id            integer generated always as identity primary key,
  contratto_id  integer not null references contratti(id),
  a_squadra_id  smallint not null references squadre(id),        -- chi riceve il giocatore
  percentuale   smallint not null check (percentuale between 0 and 100),  -- quota di stipendio pagata da chi riceve
  fino_stagione smallint not null references stagioni(id),
  obbligo_riscatto smallint,                                    -- prezzo, se c'è un obbligo di riscatto
  stato         text not null default 'proposto' check (stato in ('proposto','attivo','concluso','rifiutato','ritirato','riscattato')),
  creato_il     timestamptz not null default now()
);

-- Under 21 (sez. 3)
create table if not exists under21 (
  id            integer generated always as identity primary key,
  giocatore_id  integer not null references giocatori(id),
  squadra_id    smallint not null references squadre(id),
  costo         smallint not null default 0,
  presenze      smallint not null default 0,
  stato         text not null default 'attivo' check (stato in ('attivo','promosso','svincolato')),
  stagione_id   smallint not null references stagioni(id),
  creato_il     timestamptz not null default now()
);

-- Libro dei movimenti: la cassa di una squadra è la SOMMA dei suoi movimenti (si ricostruisce sempre)
create table if not exists movimenti (
  id            bigint generated always as identity primary key,
  squadra_id    smallint not null references squadre(id),
  stagione_id   smallint not null references stagioni(id),
  importo       integer not null,                                -- + entrata, - uscita (crediti)
  tipo          text not null,                                   -- saldo_iniziale, tranche, stipendi, acquisto, bonus_firma, svincolo, conguaglio, stadio, luxury, paracadute, correzione, …
  descrizione   text not null,
  operazione_id bigint,
  storno_di     bigint references movimenti(id),                 -- le correzioni sono storni, nulla si cancella
  creato_da     uuid,
  creato_il     timestamptz not null default now()
);
create index if not exists movimenti_squadra on movimenti(squadra_id, stagione_id);

-- Operazioni tra squadre e con l'admin (proposta → accettata → approvata → eseguita)
create table if not exists operazioni (
  id            bigint generated always as identity primary key,
  tipo          text not null check (tipo in ('scambio','prestito','acquisto','rinnovo','svincolo','estero','u21','stadio','correzione')),
  stato         text not null default 'proposta' check (stato in ('proposta','accettata','in_votazione','approvata','eseguita','rifiutata','ritirata','annullata')),
  da_squadra_id smallint references squadre(id),
  a_squadra_id  smallint references squadre(id),
  dettagli      jsonb not null default '{}'::jsonb,
  motivo_blocco text,
  creato_da     uuid,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);

-- Partite (risultati copiati da Leghe Fantacalcio, D22)
create table if not exists partite (
  id            integer generated always as identity primary key,
  stagione_id   smallint not null references stagioni(id),
  giornata      smallint not null,
  giornata_a    smallint,
  casa_id       smallint not null references squadre(id),
  ospite_id     smallint not null references squadre(id),
  punti_casa    numeric(5,1),                                    -- null = non ancora giocata
  punti_ospite  numeric(5,1),
  unique (stagione_id, giornata, casa_id),
  unique (stagione_id, giornata, ospite_id)
);

create table if not exists penalita (
  id            integer generated always as identity primary key,
  stagione_id   smallint not null references stagioni(id),
  squadra_id    smallint not null references squadre(id),
  punti         smallint not null,
  motivo        text not null,
  creato_il     timestamptz not null default now()
);

-- Formazioni non inserite (multa in euro, solo promemoria – D23)
create table if not exists formazioni_mancate (
  id            integer generated always as identity primary key,
  stagione_id   smallint not null references stagioni(id),
  squadra_id    smallint not null references squadre(id),
  giornata      smallint not null,
  unique (stagione_id, squadra_id, giornata)
);

-- Regole (valori del regolamento, modificabili dopo un voto)
create table if not exists regole (
  chiave        text primary key,
  valore        integer not null,
  descrizione   text not null
);

-- Scadenze economiche già eseguite (per non pagare due volte)
create table if not exists scadenze_eseguite (
  stagione_id   smallint not null references stagioni(id),
  chiave        text not null,                 -- tranche_ott (1/10), tranche_gen (31/1), rata1_feb (1/2), tranche_apr (1/4), chiusura_30giu, apertura_1lug
  eseguita_il   timestamptz not null default now(),
  nota          text,
  primary key (stagione_id, chiave)
);

-- Chi può fare cosa: collegamento utente (Supabase Auth) → squadra e ruolo
create table if not exists profili (
  user_id       uuid primary key,
  squadra_id    smallint references squadre(id),
  ruolo         text not null default 'allenatore' check (ruolo in ('allenatore','admin')),
  nome          text
);

-- Registro attività: chi ha fatto cosa e quando
create table if not exists registro (
  id            bigint generated always as identity primary key,
  user_id       uuid,
  azione        text not null,
  creato_il     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Sicurezza: tutti possono LEGGERE (visitatori compresi), nessuno può
-- scrivere direttamente. Le scritture arriveranno con funzioni controllate (fase 4-5).
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['stagioni','squadre','giocatori','contratti','prestiti','under21','movimenti','operazioni',
                           'partite','penalita','formazioni_mancate','regole','scadenze_eseguite','registro'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists lettura_pubblica on %I', t);
    execute format('create policy lettura_pubblica on %I for select using (true)', t);
  end loop;
  execute 'alter table profili enable row level security';
end $$;
