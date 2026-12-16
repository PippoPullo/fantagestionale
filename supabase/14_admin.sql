-- 14 · Pannello admin e scadenze automatiche (fase 7)
-- Correzioni di cassa e storni (nulla si cancella), scadenze di calendario (art. E2, E3, E6) eseguite una sola volta.

create or replace function _solo_admin_o_server() returns void language plpgsql stable as $$
begin
  -- auth.uid() è null quando chiama il server con la chiave service_role (cron giornaliero)
  if auth.uid() is not null and not sono_admin() then raise exception 'Solo l''admin.'; end if;
end $$;

-- ---------------------------------------------------------------- correzioni
create or replace function admin_movimento(p_squadra smallint, p_importo int, p_descrizione text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare id_m bigint;
begin
  if not sono_admin() then raise exception 'Solo l''admin.'; end if;
  if coalesce(p_importo, 0) = 0 then raise exception 'Importo mancante.'; end if;
  if length(trim(coalesce(p_descrizione, ''))) < 3 then raise exception 'Scrivi il motivo della correzione.'; end if;
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, creato_da)
    values (p_squadra, _stagione(), p_importo, 'correzione', trim(p_descrizione), auth.uid()) returning id into id_m;
  insert into registro(user_id, azione) values (auth.uid(), 'correzione cassa squadra ' || p_squadra || ': ' || p_importo || ' (' || trim(p_descrizione) || ')');
  return jsonb_build_object('ok', true, 'id', id_m);
end $$;

create or replace function admin_storno(p_movimento bigint, p_motivo text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare m record; id_m bigint;
begin
  if not sono_admin() then raise exception 'Solo l''admin.'; end if;
  select * into m from movimenti where id = p_movimento;
  if not found then raise exception 'Movimento non trovato.'; end if;
  if m.storno_di is not null then raise exception 'Questo è già uno storno.'; end if;
  if exists (select 1 from movimenti where storno_di = p_movimento) then raise exception 'Movimento già stornato.'; end if;
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, storno_di, creato_da)
    values (m.squadra_id, _stagione(), -m.importo, 'storno', 'Storno: ' || m.descrizione || case when p_motivo <> '' then ' (' || p_motivo || ')' else '' end, m.id, auth.uid())
    returning id into id_m;
  insert into registro(user_id, azione) values (auth.uid(), 'storno movimento #' || p_movimento);
  return jsonb_build_object('ok', true, 'id', id_m);
end $$;

-- ---------------------------------------------------------------- scadenze
create or replace function scadenze_calendario()
returns table(chiave text, data date, descrizione text, eseguita boolean, dovuta boolean)
language sql stable security definer set search_path = public as $$
  with s as (select _stagione() as st),
  d(chiave, data, descrizione) as (
    select 'tranche_ott', make_date(st, 10, 1), 'Prima tranche +120' from s union all
    select 'tranche_gen', make_date(st + 1, 1, 1), 'Seconda tranche +120' from s union all
    select 'rata1_feb', make_date(st + 1, 2, 1), 'Prima rata stipendi (50%)' from s union all
    select 'tranche_apr', make_date(st + 1, 4, 1), 'Terza tranche +120' from s)
  select d.chiave, d.data, d.descrizione,
         exists (select 1 from scadenze_eseguite e where e.stagione_id = _stagione() and e.chiave = d.chiave),
         current_date >= d.data
  from d order by d.data $$;

create or replace function _tranche(p_chiave text, p_descr text) returns int language plpgsql as $$
declare st smallint := _stagione(); imp int := coalesce((select r.valore from regole r where r.chiave = 'tranche'), 120);
begin
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
    select id, st, imp, 'tranche', p_descr from squadre;
  insert into scadenze_eseguite(stagione_id, chiave, nota) values (st, p_chiave, 'automatica');
  return imp;
end $$;

-- prima rata stipendi (art. E3.2): metà stipendio per eccesso; esclusi acquisti invernali (C2.4) e giocatori fuori dalla Serie A tenuti in rosa (M6.2 b).
-- Prestiti tra squadre (M4.2): chi riceve il giocatore paga la sua percentuale della rata, il proprietario il resto.
create or replace function _rata1() returns int language plpgsql as $$
declare st smallint := _stagione(); n int;
begin
  with r as (
    select c.squadra_id as proprietario, c.in_prestito_a, coalesce(c.prestito_percentuale, 0) as pct, ceil(c.stipendio / 2.0)::int as rata
    from v_contratti c where not c.invernale and not c.fuori_serie_a and c.stipendio > 0),
  quote as (
    select proprietario as squadra_id, rata - case when in_prestito_a is not null then round(rata * pct / 100.0)::int else 0 end as q from r
    union all
    select in_prestito_a, round(rata * pct / 100.0)::int from r where in_prestito_a is not null),
  tot as (select squadra_id, sum(q)::int as q from quote group by squadra_id having sum(q) > 0)
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
    select squadra_id, st, -q, 'stipendi', 'Prima rata stipendi ' || st || '/' || (st + 1) || ' (50%)' from tot;
  get diagnostics n = row_count;
  insert into scadenze_eseguite(stagione_id, chiave, nota) values (st, 'rata1_feb', 'automatica');
  return n;
end $$;

create or replace function esegui_scadenze_dovute()
returns jsonb language plpgsql security definer set search_path = public as $$
declare s record; fatte text[] := '{}';
begin
  perform _solo_admin_o_server();
  for s in select * from scadenze_calendario() where dovuta and not eseguita loop
    if s.chiave like 'tranche_%' then perform _tranche(s.chiave, s.descrizione || ' (' || to_char(s.data, 'DD/MM/YYYY') || ')');
    elsif s.chiave = 'rata1_feb' then perform _rata1();
    end if;
    fatte := fatte || s.chiave;
    insert into registro(user_id, azione) values (auth.uid(), 'scadenza eseguita: ' || s.descrizione);
  end loop;
  return jsonb_build_object('ok', true, 'eseguite', fatte);
end $$;

-- ---------------------------------------------------------------- permessi
revoke execute on function _solo_admin_o_server() from public, anon, authenticated;
revoke execute on function _tranche(text, text) from public, anon, authenticated;
revoke execute on function _rata1() from public, anon, authenticated;
revoke execute on function admin_movimento(smallint, int, text) from public, anon;
grant execute on function admin_movimento(smallint, int, text) to authenticated;
revoke execute on function admin_storno(bigint, text) from public, anon;
grant execute on function admin_storno(bigint, text) to authenticated;
revoke execute on function esegui_scadenze_dovute() from public, anon;
grant execute on function esegui_scadenze_dovute() to authenticated;
grant execute on function scadenze_calendario() to anon, authenticated;

select * from scadenze_calendario();
