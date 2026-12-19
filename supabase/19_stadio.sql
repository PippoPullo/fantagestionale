-- 19 · Stadio che scende di livello se la manutenzione non è pagata (S2.2), 19/12/2026.
-- Al 30 giugno la manutenzione si paga solo se la cassa basta; altrimenti lo stadio scende di un livello il 1° luglio.
alter table squadre add column if not exists stadio_scende boolean not null default false;

-- 30 GIUGNO: 4ª tranche, 2ª rata stipendi, manutenzione stadio, luxury tax (monte al 30 giugno), poi bilancio negativo (E5)
create or replace function chiusura_30_giugno()
returns jsonb language plpgsql security definer set search_path = public as $$
declare st smallint := _stagione(); sq record; manut int; scesi text[] := '{}'; tassa int; tot_lux int := 0; k record; rimborso int; forzati text[] := '{}';
begin
  perform _solo_admin_o_server();
  if current_date < make_date(st + 1, 6, 30) then raise exception 'La chiusura si fa dal 30 giugno %.', st + 1; end if;
  insert into scadenze_eseguite(stagione_id, chiave, nota) values (st, 'chiusura_30giu', 'admin');  -- se già fatta: errore, non si ripete
  -- a) quarta tranche
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
    select id, st, _regola('tranche'), 'tranche', 'Quarta tranche (30/06/' || (st + 1) || ')' from squadre;
  -- b) luxury tax sul monte ingaggi di oggi (prima di qualsiasi svincolo)
  for sq in select id, monte_ingaggi from v_squadre loop
    if sq.monte_ingaggi > _regola('salary_cap') then
      tassa := greatest(_regola('luxury_min'), ceil((sq.monte_ingaggi - _regola('salary_cap')) * _regola('luxury_pct') / 100.0 - 1e-9)::int);
      insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
        values (sq.id, st, -tassa, 'luxury', 'Luxury tax: monte ingaggi ' || sq.monte_ingaggi || ' oltre il salary cap ' || _regola('salary_cap'));
      tot_lux := tot_lux + tassa;
    end if;
  end loop;
  -- c) seconda rata stipendi: metà per eccesso, tutti i contratti (anche invernali), prestiti divisi in percentuale
  with r as (
    select c.squadra_id as proprietario, c.in_prestito_a, coalesce(c.prestito_percentuale, 0) as pct, ceil(c.stipendio / 2.0)::int as rata
    from v_contratti c where not c.fuori_serie_a and c.stipendio > 0),
  quote as (
    select proprietario as squadra_id, rata - case when in_prestito_a is not null then round(rata * pct / 100.0)::int else 0 end as q from r
    union all select in_prestito_a, round(rata * pct / 100.0)::int from r where in_prestito_a is not null),
  tot as (select squadra_id, sum(q)::int as q from quote group by squadra_id having sum(q) > 0)
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
    select squadra_id, st, -q, 'stipendi', 'Seconda rata stipendi ' || st || '/' || (st + 1) || ' (50%)' from tot;
  -- d) manutenzione stadio (S2.1, S2.2): si paga se la cassa basta; se non basta non si paga
  --    e lo stadio scende di un livello dalla stagione successiva (non si svincolano giocatori per lo stadio)
  for sq in select id, stadio_livello from squadre where stadio_livello <> 'Nessuno' loop
    manut := _regola('stadio_' || lower(sq.stadio_livello) || '_manut');
    if _cassa(sq.id) >= manut then
      insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
        values (sq.id, st, -manut, 'stadio', 'Manutenzione stadio ' || sq.stadio_livello);
    else
      update squadre set stadio_scende = true where id = sq.id;
      scesi := scesi || sq.id::text;
    end if;
  end loop;
  -- e) bilancio negativo: svincoli d'ufficio dalla quotazione più alta, finché la cassa torna ≥ 0
  for sq in select id from squadre loop
    while _cassa(sq.id) < 0 loop
      select * into k from v_contratti where squadra_id = sq.id and prestito_id is null order by quotazione desc, id limit 1;
      exit when not found;
      rimborso := ceil(k.prezzo_acquisto * _regola('svincolo_forzato_pct') / 100.0 / (k.stagione_fine - k.stagione_inizio + 1))::int;
      update contratti set stato = 'forzato', chiuso_il = now(), note = coalesce(note || ' · ', '') || 'svincolo d''ufficio 30/6' where id = k.id;
      if rimborso > 0 then
        insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
          values (sq.id, st, rimborso, 'svincolo_forzato', 'Svincolo d''ufficio ' || k.nome || ' (bilancio negativo)');
      end if;
      forzati := forzati || (k.nome || ' (' || sq.id || ')');
    end loop;
    if exists (select 1 from contratti where squadra_id = sq.id and stato = 'forzato' and chiuso_il::date = current_date) then
      insert into penalita(stagione_id, squadra_id, punti, motivo)
        select st + 1, sq.id, _regola('penalita_bilancio'), 'Bilancio negativo al 30/06/' || (st + 1) || ' (art. E5.4)'
        where exists (select 1 from stagioni where id = st + 1);
    end if;
  end loop;
  update scadenze_eseguite set nota = 'luxury ' || tot_lux || case when cardinality(forzati) > 0 then '; svincoli d''ufficio: ' || array_to_string(forzati, ', ') else '' end
    where stagione_id = st and chiave = 'chiusura_30giu';
  insert into registro(user_id, azione) values (auth.uid(), 'chiusura 30 giugno ' || (st + 1));
  return jsonb_build_object('ok', true, 'luxury_incassata', tot_lux, 'svincoli_forzati', forzati, 'stadi_che_scendono', scesi);
end $$;

create or replace function apertura_1_luglio()
returns jsonb language plpgsql security definer set search_path = public as $$
declare st smallint := _stagione(); nuova smallint := st + 1; lux int; quota int; virt smallint[]; n int; giri int; avanzo int; r record; c record;
        scaduti int := 0; rinnovati int := 0; pr record;
begin
  perform _solo_admin_o_server();
  if not exists (select 1 from scadenze_eseguite where stagione_id = st and chiave = 'chiusura_30giu') then
    raise exception 'Prima va fatta la chiusura del 30 giugno.'; end if;
  insert into scadenze_eseguite(stagione_id, chiave, nota) values (st, 'apertura_1lug', 'admin');  -- una sola volta
  insert into stagioni(id, nome, attiva) select y, y || '/' || (y + 1), false from generate_series(nuova, nuova + 3) y on conflict do nothing;
  -- ricavi stadio
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
    select id, st, _regola('stadio_' || lower(stadio_livello) || '_ricavi'), 'stadio', 'Ricavi stadio ' || stadio_livello
    from squadre where stadio_livello <> 'Nessuno';
  -- ridistribuzione luxury tra chi ha rispettato il cap, dal più basso in classifica
  select coalesce(-sum(importo), 0)::int into lux from movimenti where stagione_id = st and tipo = 'luxury';
  lux := lux - coalesce((select sum(s.importo) from movimenti s join movimenti l on l.id = s.storno_di where l.stagione_id = st and l.tipo = 'luxury'), 0)::int;
  select array_agg(f.squadra_id order by f.posizione desc) into virt
    from _classifica_finale() f where f.squadra_id not in (select squadra_id from movimenti where stagione_id = st and tipo = 'luxury' and importo < 0);
  n := coalesce(cardinality(virt), 0);
  if lux > 0 and n > 0 then
    giri := lux / n; avanzo := lux % n;
    for i in 1..n loop
      quota := giri + (case when i <= avanzo then 1 else 0 end);
      if quota > 0 then
        insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
          values (virt[i], st, quota, 'luxury', 'Ridistribuzione luxury tax (art. E4.5)');
      end if;
    end loop;
  end if;
  -- paracaduti: ultima, penultima, terzultima
  for r in select squadra_id, posizione, (select max(posizione) from _classifica_finale()) as ultima from _classifica_finale() loop
    if r.ultima - r.posizione between 0 and 2 then
      insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
        values (r.squadra_id, st, _regola('paracadute_' || (r.ultima - r.posizione + 1)), 'paracadute',
                'Paracadute ' || case r.ultima - r.posizione when 0 then 'ultima' when 1 then 'penultima' else 'terzultima' end || ' classificata');
    end if;
  end loop;
  -- prestiti che finiscono questa stagione: con obbligo di riscatto diventano cessioni definitive (M4.1)
  for pr in select pp.*, cc.giocatore_id, cc.squadra_id as proprietario, cc.stagione_fine, gg.nome
            from prestiti pp join contratti cc on cc.id = pp.contratto_id join giocatori gg on gg.id = cc.giocatore_id
            where pp.stato = 'attivo' and pp.fino_stagione <= st loop
    if pr.obbligo_riscatto is not null and pr.stagione_fine > st then
      update prestiti set stato = 'riscattato' where id = pr.id;
      update contratti set stato = 'ceduto', chiuso_il = now(), note = coalesce(note || ' · ', '') || 'riscattato (prestito #' || pr.id || ')' where id = pr.contratto_id;
      insert into contratti(giocatore_id, squadra_id, stipendio, stagione_inizio, stagione_fine, prezzo_acquisto, prima_asta, invernale, rinnovo_stipendio, rinnovo_anni, fuori_serie_a, note)
        select giocatore_id, pr.a_squadra_id, stipendio, stagione_inizio, stagione_fine, prezzo_acquisto, prima_asta, invernale, rinnovo_stipendio, rinnovo_anni, fuori_serie_a, 'da obbligo di riscatto'
        from contratti where id = pr.contratto_id;
      if pr.obbligo_riscatto > 0 then
        insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
          values (pr.a_squadra_id, st, -pr.obbligo_riscatto, 'riscatto', 'Obbligo di riscatto ' || pr.nome),
                 (pr.proprietario, st, pr.obbligo_riscatto, 'riscatto', 'Obbligo di riscatto ' || pr.nome);
      end if;
    else
      update prestiti set stato = 'concluso' where id = pr.id;
    end if;
  end loop;
  -- U21 promossi senza contratto entro il 30 giugno: svincolati a 0 (U2.4, U2.5)
  update under21 u set stato = 'svincolato'
    where u.stato = 'promosso' and not exists (select 1 from contratti k2 where k2.giocatore_id = u.giocatore_id and k2.stato = 'attivo');
  -- contratti in scadenza: rinnovati → nuovo contratto; gli altri scadono
  for c in select * from contratti where stato = 'attivo' and stagione_fine <= st loop
    if c.rinnovo_anni is not null then
      update contratti set stato = 'scaduto', chiuso_il = now(), note = coalesce(note || ' · ', '') || 'rinnovato' where id = c.id;
      insert into contratti(giocatore_id, squadra_id, stipendio, stagione_inizio, stagione_fine, prezzo_acquisto, prima_asta, fuori_serie_a, note)
        values (c.giocatore_id, c.squadra_id, c.rinnovo_stipendio, nuova, nuova + c.rinnovo_anni - 1, c.prezzo_acquisto, c.prima_asta, c.fuori_serie_a, 'rinnovo');
      rinnovati := rinnovati + 1;
    else
      update contratti set stato = 'scaduto', chiuso_il = now() where id = c.id;
      scaduti := scaduti + 1;
    end if;
  end loop;
  -- stadi con la manutenzione non pagata: scendono di un livello (S2.2), dopo aver incassato i ricavi
  update squadre set stadio_livello = case stadio_livello when 'Grande' then 'Medio' when 'Medio' then 'Piccolo' else 'Nessuno' end,
                     stadio_scende = false
    where stadio_scende;
  -- nuova stagione attiva: gli anni residui scendono di 1 per tutti, il budget U21 sale di 30
  update stagioni set attiva = (id = nuova);
  insert into registro(user_id, azione) values (auth.uid(), 'apertura stagione ' || nuova || '/' || (nuova + 1));
  return jsonb_build_object('ok', true, 'luxury_ridistribuita', case when n > 0 then lux else 0 end, 'contratti_scaduti', scaduti, 'rinnovi_attivati', rinnovati);
end $$;

revoke execute on function chiusura_30_giugno() from public, anon;
grant execute on function chiusura_30_giugno() to authenticated;
revoke execute on function apertura_1_luglio() from public, anon;
grant execute on function apertura_1_luglio() to authenticated;

select 'stadio pronto' as esito;
