-- 09 · Quotazione Mantra giornata per giornata (dal grafico "Quotazioni" di fantacalcio.it)
create table if not exists quotazioni_giornata (
  giocatore_id  int not null references giocatori(id),
  stagione_id   int not null default 2026,
  giornata      smallint not null,
  quotazione    int not null,
  primary key (giocatore_id, stagione_id, giornata)
);
alter table quotazioni_giornata enable row level security;
drop policy if exists lettura_pubblica on quotazioni_giornata;
create policy lettura_pubblica on quotazioni_giornata for select using (true);
