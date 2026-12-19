-- 20 · Cronache delle partite (19/12/2026): le formazioni schierate su Leghe Fantacalcio, giornata per giornata,
-- con voti, fantavoti ed eventi (gol, assist, cartellini…). Le usa il Gazzetta del Bruco per raccontare le partite.
-- Si caricano da Leghe (pagina della giornata) quando Filippo lo chiede: un record per squadra e giornata.
create table if not exists cronache (
  stagione_id smallint not null references stagioni(id),
  giornata    smallint not null,
  squadra_id  smallint not null references squadre(id),
  giocatori   jsonb not null,            -- [{nome, v, fv, ev:[...], gioca, panchina}]
  caricata_il timestamptz not null default now(),
  primary key (stagione_id, giornata, squadra_id)
);
alter table cronache enable row level security;
drop policy if exists lettura_pubblica on cronache;
create policy lettura_pubblica on cronache for select using (true);
grant select on cronache to anon, authenticated;

-- Import dalla pagina di Leghe (aperta nel browser di Filippo): serve un codice monouso a scadenza,
-- creato dall'admin nell'editor SQL. Senza codice valido la funzione non scrive nulla.
create table if not exists import_codici (
  codice_hash text primary key,
  scade       timestamptz not null
);
alter table import_codici enable row level security;   -- nessuna policy: invisibile da fuori
revoke all on import_codici from anon, authenticated;

create or replace function importa_cronache(p_codice text, p_stagione smallint, p_dati jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; sq smallint; n int := 0; ignote text[] := '{}';
begin
  if not exists (select 1 from import_codici where codice_hash = encode(sha256(convert_to(p_codice, 'UTF8')), 'hex') and scade > now()) then
    raise exception 'Codice di import non valido o scaduto.';
  end if;
  for r in select * from jsonb_array_elements(p_dati) loop
    select id into sq from squadre where lower(nome) = lower(r->>'squadra');
    if sq is null then ignote := ignote || (r->>'squadra'); continue; end if;
    insert into cronache(stagione_id, giornata, squadra_id, giocatori)
      values (p_stagione, (r->>'giornata')::smallint, sq, r->'giocatori')
      on conflict (stagione_id, giornata, squadra_id) do update set giocatori = excluded.giocatori, caricata_il = now();
    n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'caricate', n, 'squadre_ignote', ignote);
end $$;
revoke execute on function importa_cronache(text, smallint, jsonb) from public;
grant execute on function importa_cronache(text, smallint, jsonb) to anon, authenticated;

select 'cronache pronte' as esito;
