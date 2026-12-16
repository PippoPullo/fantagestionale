-- Listone completo da fantacalcio.it (quotazioni Mantra) + storico delle quotazioni
alter table giocatori add column if not exists fc_id integer unique;
alter table giocatori add column if not exists fc_url text;
alter table giocatori add column if not exists quotazione_iniziale smallint;

create table if not exists quotazioni_storico (
  id          bigint generated always as identity primary key,
  giocatore_id integer not null references giocatori(id),
  data        date not null default current_date,
  quotazione  smallint not null,
  fvm         smallint,
  unique (giocatore_id, data)
);
alter table quotazioni_storico enable row level security;
drop policy if exists lettura_pubblica on quotazioni_storico;
create policy lettura_pubblica on quotazioni_storico for select using (true);

-- Importazione: i dati arrivano nella tabella temporanea _v (vedi sotto, generata dal listone)
create or replace function importa_listone() returns text language plpgsql as $$
declare n_agg int; n_nuovi int; n_fuori int;
begin
  update giocatori g set fc_id = v.fcid, fc_url = v.url, quotazione = greatest(v.qa, 1), quotazione_iniziale = v.qi,
         fvm = v.fvm, ruoli = case when coalesce(g.ruoli, '') = '' then v.ruoli else g.ruoli end,
         squadra_a = coalesce(nullif(v.squadra, ''), g.squadra_a), fuori_lista = false, aggiornato_il = now()
  from _v v where lower(g.nome) = lower(v.nome);
  get diagnostics n_agg = row_count;
  insert into giocatori(nome, ruoli, squadra_a, quotazione, quotazione_iniziale, fvm, fc_id, fc_url)
  select v.nome, v.ruoli, v.squadra, greatest(v.qa, 1), v.qi, v.fvm, v.fcid, v.url from _v v
  where not exists (select 1 from giocatori g where lower(g.nome) = lower(v.nome));
  get diagnostics n_nuovi = row_count;
  update giocatori g set fuori_lista = true where not exists (select 1 from _v v where lower(v.nome) = lower(g.nome));
  get diagnostics n_fuori = row_count;
  insert into quotazioni_storico(giocatore_id, data, quotazione, fvm)
  select g.id, current_date, greatest(v.qa, 1), v.fvm from _v v join giocatori g on lower(g.nome) = lower(v.nome)
  on conflict (giocatore_id, data) do update set quotazione = excluded.quotazione, fvm = excluded.fvm;
  return format('aggiornati %s, nuovi %s, non più nel listone %s', n_agg, n_nuovi, n_fuori);
end $$;
revoke execute on function importa_listone() from public, anon, authenticated;
