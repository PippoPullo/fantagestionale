-- Statistiche di Serie A per giocatore (da fantacalcio.it/statistiche-serie-a), una riga per stagione
create table if not exists statistiche (
  giocatore_id integer not null references giocatori(id),
  stagione_id  smallint not null references stagioni(id),
  presenze     smallint, media_voto numeric(4,2), fantamedia numeric(4,2),
  gol smallint, gol_subiti smallint, rigori_segnati smallint, rigori_tirati smallint, rigori_parati smallint,
  assist smallint, ammonizioni smallint, espulsioni smallint,
  aggiornato_il timestamptz not null default now(),
  primary key (giocatore_id, stagione_id)
);
alter table statistiche enable row level security;
drop policy if exists lettura_pubblica on statistiche;
create policy lettura_pubblica on statistiche for select using (true);
-- Importazione: temp table _s(fcid, pv, mv, fm, gol, gs, rig_s, rig_t, rp, ass, amm, esp) poi:
-- insert into statistiche(...) select g.id, (select id from stagioni where attiva), ... from _s join giocatori g on g.fc_id = _s.fcid
--   on conflict (giocatore_id, stagione_id) do update set ...
