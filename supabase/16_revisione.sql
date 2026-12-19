-- 16 · Revisione del 19/12/2026 (DECISIONI D19, D29, D39–D50)
-- Backup dei dati prima delle modifiche; regole lette dalla tabella "regole"; niente blocco 12 mesi né finestra di mercato;
-- cassa negativa = mercato bloccato in ogni momento; monte anni 55 non superabile; rate del conguaglio (2/4/6);
-- inserimento dell'esito delle aste da parte dell'admin; fine stagione (30 giugno e 1° luglio), ognuna eseguibile una sola volta.

-- ---------------------------------------------------------------- backup
create schema if not exists backup_20261219;
do $$ declare t text; begin
  foreach t in array array['squadre','giocatori','contratti','prestiti','under21','movimenti','operazioni','partite','penalita','regole','scadenze_eseguite','stagioni'] loop
    execute format('drop table if exists backup_20261219.%I', t);
    execute format('create table backup_20261219.%I as table public.%I', t, t);
  end loop;
end $$;
revoke all on schema backup_20261219 from public, anon, authenticated;

-- ---------------------------------------------------------------- regole in un punto solo (D48)
insert into regole(chiave, valore, descrizione) values
  ('bonus_firma_pct', 10, 'Bonus alla firma: % dello stipendio – C3'),
  ('svincolo_forzato_pct', 50, 'Svincolo d''ufficio: % del prezzo diviso gli anni del contratto – E5.2'),
  ('penalita_bilancio', 3, 'Punti di penalizzazione per bilancio negativo al 30 giugno – E5.4')
on conflict do nothing;

create or replace function _regola(k text) returns int language sql stable as $$
  select valore::int from regole where chiave = k $$;

-- ---------------------------------------------------------------- blocchi (D19, D40, D44)
create or replace function _bloccata(sq smallint) returns boolean language sql stable as $$
  select _cassa(sq) < 0 $$;

create or replace function _finestra_scambi() returns boolean language sql stable as $$ select true $$;

create or replace function _bloccato_12_mesi(sq smallint, gioc int) returns boolean language sql stable as $$ select false $$;

create or replace function _bonus(stip int) returns int language sql stable as $$
  select greatest(1, case when (stip * _regola('bonus_firma_pct')) % 100 > 50
                          then (stip * _regola('bonus_firma_pct')) / 100 + 1
                          else (stip * _regola('bonus_firma_pct')) / 100 end) $$;

-- ---------------------------------------------------------------- RINNOVO
create or replace function rinnova(p_contratto int, p_anni int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; st smallint := _stagione(); nuovo int; bonus int; op bigint; maxa int := _regola('monte_anni');
begin
  select * into c from v_contratti where id = p_contratto;
  if not found then raise exception 'Contratto non trovato o non attivo.'; end if;
  perform _autorizza(c.squadra_id);
  if p_anni not between 1 and _regola('contratto_max_anni') then raise exception 'Durata del rinnovo: da 1 a % stagioni (art. C4.2).', _regola('contratto_max_anni'); end if;
  if c.anni_residui <> 1 then raise exception 'Si rinnova solo nell''ultimo anno di contratto (art. C4.1): a % restano % anni.', c.nome, c.anni_residui; end if;
  if c.rinnovo_anni is not null then raise exception '% è già stato rinnovato.', c.nome; end if;
  if _bloccata(c.squadra_id) then raise exception 'Cassa negativa: mercato bloccato finché non torni in positivo (art. E5.5).'; end if;
  if _anni(c.squadra_id) + p_anni > maxa then raise exception 'Operazione bloccata: il monte contratti supererebbe % anni (art. C5): oggi % + % = %.', maxa, _anni(c.squadra_id), p_anni, _anni(c.squadra_id) + p_anni; end if;
  select quotazione into nuovo from giocatori where id = c.giocatore_id;
  bonus := _bonus(nuovo);
  insert into operazioni(tipo, stato, da_squadra_id, dettagli, creato_da)
    values ('rinnovo', 'eseguita', c.squadra_id, jsonb_build_object('contratto', c.id, 'giocatore', c.nome, 'anni', p_anni, 'stipendio', nuovo, 'bonus', bonus), auth.uid())
    returning id into op;
  update contratti set rinnovo_stipendio = nuovo, rinnovo_anni = p_anni where id = c.id;
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id, creato_da)
    values (c.squadra_id, st, -bonus, 'bonus_firma', 'Rinnovo ' || c.nome || ': ' || p_anni || ' anni a ' || nuovo || ' (bonus alla firma)', op, auth.uid());
  insert into registro(user_id, azione) values (auth.uid(), 'rinnovo ' || c.nome || ' ' || p_anni || ' anni a ' || nuovo);
  return jsonb_build_object('ok', true, 'stipendio', nuovo, 'bonus', bonus, 'dal', '1/7/' || (c.stagione_fine + 1));
end $$;

-- ---------------------------------------------------------------- SCAMBI: valutazione
create or replace function _valuta_scambio(da_sq smallint, a_sq smallint, da_c int[], a_c int[], cong int)
returns jsonb language plpgsql stable as $$
declare v_da int; v_a int; n_da int; n_a int; anni_da int; anni_a int; diff int; maxa int := _regola('monte_anni');
begin
  if da_sq = a_sq then raise exception 'Non puoi scambiare con la tua stessa squadra.'; end if;
  if coalesce(array_length(da_c,1),0) + coalesce(array_length(a_c,1),0) = 0 then raise exception 'Scegli almeno un giocatore.'; end if;
  select count(*), coalesce(sum(quotazione),0), coalesce(sum(anni_residui + coalesce(rinnovo_anni,0)),0) into n_da, v_da, anni_da
    from v_contratti where id = any(da_c) and squadra_id = da_sq and prestito_id is null;
  if n_da <> coalesce(array_length(da_c,1),0) then raise exception 'Uno dei tuoi giocatori non è più tuo, non è attivo o è in prestito.'; end if;
  select count(*), coalesce(sum(quotazione),0), coalesce(sum(anni_residui + coalesce(rinnovo_anni,0)),0) into n_a, v_a, anni_a
    from v_contratti where id = any(a_c) and squadra_id = a_sq and prestito_id is null;
  if n_a <> coalesce(array_length(a_c,1),0) then raise exception 'Uno dei giocatori richiesti non è più di quella squadra, non è attivo o è in prestito.'; end if;
  if anni_a > anni_da and _anni(da_sq) - anni_da + anni_a > maxa then raise exception 'Scambio bloccato: il tuo monte contratti supererebbe % anni (art. C5).', maxa; end if;
  if anni_da > anni_a and _anni(a_sq) - anni_a + anni_da > maxa then raise exception 'Scambio bloccato: il monte contratti dell''altra squadra supererebbe % anni (art. C5).', maxa; end if;
  if n_a > 0 and _bloccata(da_sq) then raise exception 'La tua cassa è negativa: non puoi ricevere giocatori finché non torni in positivo (art. E5.5).'; end if;
  if n_da > 0 and _bloccata(a_sq) then raise exception 'L''altra squadra ha la cassa negativa: non può ricevere giocatori (art. E5.5).'; end if;
  diff := abs((v_da + greatest(cong,0)) - (v_a + greatest(-cong,0)));
  return jsonb_build_object('valore_da', v_da, 'valore_a', v_a, 'differenza', diff, 'automatico', diff <= _regola('scambio_tolleranza'));
end $$;

-- ---------------------------------------------------------------- RATE DEL CONGUAGLIO (D39, P9)
create table if not exists rate_conguaglio (
  id            integer generated always as identity primary key,
  operazione_id bigint not null references operazioni(id),
  numero        smallint not null,                 -- 2ª, 3ª, … rata (la 1ª si paga quando lo scambio è eseguito)
  di            smallint not null,                 -- rate totali
  scadenza      date not null,                     -- data di una tranche
  paga_id       smallint not null references squadre(id),
  riceve_id     smallint not null references squadre(id),
  importo       int not null check (importo > 0),
  pagata_il     timestamptz,
  unique (operazione_id, numero)
);
alter table rate_conguaglio enable row level security;
drop policy if exists lettura_pubblica on rate_conguaglio;
create policy lettura_pubblica on rate_conguaglio for select using (true);
grant select on rate_conguaglio to anon, authenticated;

-- le prossime n date di tranche (1/10, 1/1, 1/4, 30/6) dopo oggi
create or replace function _prossime_tranche(n int) returns setof date language sql stable as $$
  select d from (
    select make_date(y, 10, 1) d from generate_series(extract(year from current_date)::int - 1, extract(year from current_date)::int + 3) y
    union all select make_date(y, 1, 1)  from generate_series(extract(year from current_date)::int - 1, extract(year from current_date)::int + 3) y
    union all select make_date(y, 4, 1)  from generate_series(extract(year from current_date)::int - 1, extract(year from current_date)::int + 3) y
    union all select make_date(y, 6, 30) from generate_series(extract(year from current_date)::int - 1, extract(year from current_date)::int + 3) y
  ) x where d > current_date order by d limit n $$;

drop function if exists proponi_scambio(smallint, int[], int[], int, text);
create or replace function proponi_scambio(p_a_squadra smallint, p_miei int[], p_suoi int[], p_conguaglio int, p_nota text default '', p_rate int default 1)
returns jsonb language plpgsql security definer set search_path = public as $$
declare sq smallint := mia_squadra(); v jsonb; op bigint;
begin
  if sq is null then raise exception 'Devi essere l''allenatore di una squadra.'; end if;
  perform _autorizza(sq);
  if coalesce(p_rate, 1) not in (1, 2, 4, 6) then raise exception 'Le rate possono essere 2, 4 o 6.'; end if;
  if coalesce(p_rate, 1) > 1 and abs(coalesce(p_conguaglio, 0)) < p_rate then raise exception 'Il conguaglio è troppo piccolo per % rate.', p_rate; end if;
  v := _valuta_scambio(sq, p_a_squadra, coalesce(p_miei,'{}'), coalesce(p_suoi,'{}'), coalesce(p_conguaglio,0));
  insert into operazioni(tipo, stato, da_squadra_id, a_squadra_id, dettagli, creato_da)
    values ('scambio', 'proposta', sq, p_a_squadra,
            jsonb_build_object('da', coalesce(p_miei,'{}'), 'a', coalesce(p_suoi,'{}'), 'conguaglio', coalesce(p_conguaglio,0),
                               'rate', case when coalesce(p_conguaglio,0) = 0 then 1 else coalesce(p_rate,1) end,
                               'nota', left(coalesce(p_nota,''), 300),
                               'giocatori_da', (select coalesce(jsonb_agg(nome),'[]') from v_contratti where id = any(p_miei)),
                               'giocatori_a', (select coalesce(jsonb_agg(nome),'[]') from v_contratti where id = any(p_suoi))) || v,
            auth.uid())
    returning id into op;
  insert into registro(user_id, azione) values (auth.uid(), 'proposta di scambio #' || op);
  return jsonb_build_object('ok', true, 'id', op) || v;
end $$;

create or replace function _esegui_scambio(op bigint) returns void language plpgsql as $$
declare o record; c record; st smallint := _stagione(); cong int; nuovo_sq smallint; nrate int; paga smallint; riceve smallint;
        tot int; quota int; resto int; i int := 1; d date;
begin
  select * into o from operazioni where id = op for update;
  for c in select * from contratti where id = any(array(select jsonb_array_elements_text(o.dettagli->'da')::int)
                                              || array(select jsonb_array_elements_text(o.dettagli->'a')::int)) loop
    nuovo_sq := case when c.squadra_id = o.da_squadra_id then o.a_squadra_id else o.da_squadra_id end;
    update contratti set stato = 'ceduto', chiuso_il = now(), note = coalesce(note || ' · ', '') || 'scambio #' || op where id = c.id;
    insert into contratti(giocatore_id, squadra_id, stipendio, stagione_inizio, stagione_fine, prezzo_acquisto, prima_asta, invernale,
                          rinnovo_stipendio, rinnovo_anni, fuori_serie_a, note)
      values (c.giocatore_id, nuovo_sq, c.stipendio, c.stagione_inizio, c.stagione_fine, c.prezzo_acquisto, c.prima_asta, c.invernale,
              c.rinnovo_stipendio, c.rinnovo_anni, c.fuori_serie_a, 'da scambio #' || op);
  end loop;
  cong := coalesce((o.dettagli->>'conguaglio')::int, 0);
  if cong <> 0 then
    nrate := greatest(1, coalesce((o.dettagli->>'rate')::int, 1));
    paga := case when cong > 0 then o.da_squadra_id else o.a_squadra_id end;
    riceve := case when cong > 0 then o.a_squadra_id else o.da_squadra_id end;
    tot := abs(cong); quota := tot / nrate; resto := tot % nrate;
    -- 1ª rata subito (con l'eventuale resto, così le altre sono uguali)
    insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id)
      values (paga, st, -(quota + resto), 'conguaglio', 'Conguaglio scambio #' || op || case when nrate > 1 then ' (rata 1/' || nrate || ')' else '' end, op),
             (riceve, st, quota + resto, 'conguaglio', 'Conguaglio scambio #' || op || case when nrate > 1 then ' (rata 1/' || nrate || ')' else '' end, op);
    if nrate > 1 then
      for d in select * from _prossime_tranche(nrate - 1) loop
        i := i + 1;
        insert into rate_conguaglio(operazione_id, numero, di, scadenza, paga_id, riceve_id, importo)
          values (op, i, nrate, d, paga, riceve, quota);
      end loop;
    end if;
  end if;
  update operazioni set stato = 'eseguita', aggiornato_il = now() where id = op;
end $$;

-- paga le rate scadute (una sola volta: pagata_il)
create or replace function _rate_dovute() returns int language plpgsql as $$
declare r record; n int := 0;
begin
  for r in select * from rate_conguaglio where pagata_il is null and scadenza <= current_date order by scadenza, id for update loop
    insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id)
      values (r.paga_id, _stagione(), -r.importo, 'conguaglio', 'Conguaglio scambio #' || r.operazione_id || ' (rata ' || r.numero || '/' || r.di || ')', r.operazione_id),
             (r.riceve_id, _stagione(), r.importo, 'conguaglio', 'Conguaglio scambio #' || r.operazione_id || ' (rata ' || r.numero || '/' || r.di || ')', r.operazione_id);
    update rate_conguaglio set pagata_il = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function esegui_scadenze_dovute()
returns jsonb language plpgsql security definer set search_path = public as $$
declare s record; fatte text[] := '{}'; nr int;
begin
  perform _solo_admin_o_server();
  for s in select * from scadenze_calendario() where dovuta and not eseguita and chiave not in ('chiusura_30giu', 'apertura_1lug') loop
    if s.chiave like 'tranche_%' then perform _tranche(s.chiave, s.descrizione || ' (' || to_char(s.data, 'DD/MM/YYYY') || ')');
    elsif s.chiave = 'rata1_feb' then perform _rata1();
    end if;
    fatte := fatte || s.chiave;
    insert into registro(user_id, azione) values (auth.uid(), 'scadenza eseguita: ' || s.descrizione);
  end loop;
  nr := _rate_dovute();
  if nr > 0 then fatte := fatte || (nr || ' rate di conguaglio'); end if;
  return jsonb_build_object('ok', true, 'eseguite', fatte);
end $$;

-- ---------------------------------------------------------------- ESITO DELLE ASTE (D41)
-- L'admin registra chi ha vinto: prezzo e bonus alla firma escono subito; stipendio = quotazione attuale.
-- Rosa U21: si paga col budget U21 (niente stipendio, niente cassa).
create or replace function admin_asta(p_giocatore int, p_squadra smallint, p_prezzo int, p_anni int default 1, p_u21 boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare st smallint := _stagione(); g record; stip int; bonus int; op bigint; maxa int := _regola('monte_anni'); cid int;
begin
  if not sono_admin() then raise exception 'Solo l''admin inserisce l''esito delle aste.'; end if;
  insert into stagioni(id, nome, attiva) select y, y || '/' || (y + 1), false from generate_series(st, st + 3) y on conflict do nothing;
  select * into g from giocatori where id = p_giocatore;
  if not found then raise exception 'Giocatore non trovato.'; end if;
  if coalesce(p_prezzo, -1) < 0 then raise exception 'Prezzo non valido.'; end if;
  if exists (select 1 from contratti where giocatore_id = p_giocatore and stato = 'attivo') then raise exception '% ha già un contratto attivo.', g.nome; end if;
  if exists (select 1 from under21 where giocatore_id = p_giocatore and stato = 'attivo') then raise exception '% è già nella rosa U21 di una squadra.', g.nome; end if;
  if p_u21 then
    if u21_budget(p_squadra) < p_prezzo then raise exception 'Budget U21 insufficiente: restano % crediti.', u21_budget(p_squadra); end if;
    insert into operazioni(tipo, stato, a_squadra_id, dettagli, creato_da)
      values ('u21', 'eseguita', p_squadra, jsonb_build_object('giocatore', g.nome, 'prezzo', p_prezzo), auth.uid()) returning id into op;
    insert into under21(giocatore_id, squadra_id, costo, stagione_id) values (p_giocatore, p_squadra, p_prezzo, st);
    insert into registro(user_id, azione) values (auth.uid(), 'asta U21: ' || g.nome || ' a ' || p_prezzo);
    return jsonb_build_object('ok', true, 'u21', true, 'budget_rimasto', u21_budget(p_squadra));
  end if;
  if p_anni not between 1 and _regola('contratto_max_anni') then raise exception 'Contratto da 1 a % anni.', _regola('contratto_max_anni'); end if;
  if _bloccata(p_squadra) then raise exception 'Cassa negativa: la squadra non può comprare (art. E5.5). Si interpella il secondo offerente.'; end if;
  if _anni(p_squadra) + p_anni > maxa then raise exception 'Acquisto bloccato: il monte contratti supererebbe % anni (oggi %). Si interpella il secondo offerente.', maxa, _anni(p_squadra); end if;
  stip := g.quotazione; bonus := _bonus(stip);
  insert into operazioni(tipo, stato, a_squadra_id, dettagli, creato_da)
    values ('acquisto', 'eseguita', p_squadra, jsonb_build_object('giocatore', g.nome, 'prezzo', p_prezzo, 'anni', p_anni, 'stipendio', stip, 'bonus', bonus), auth.uid())
    returning id into op;
  insert into contratti(giocatore_id, squadra_id, stipendio, stagione_inizio, stagione_fine, prezzo_acquisto, invernale, note)
    values (p_giocatore, p_squadra, stip, st, st + p_anni - 1, p_prezzo, _rata1_passata(), 'asta del ' || to_char(current_date, 'DD/MM/YYYY'))
    returning id into cid;
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id, creato_da)
    values (p_squadra, st, -p_prezzo, 'acquisto', 'Asta: ' || g.nome || ' (' || p_anni || ' anni, stipendio ' || stip || ')', op, auth.uid()),
           (p_squadra, st, -bonus, 'bonus_firma', 'Bonus alla firma ' || g.nome, op, auth.uid());
  insert into registro(user_id, azione) values (auth.uid(), 'asta: ' || g.nome || ' a ' || p_prezzo || ' per ' || p_anni || ' anni');
  return jsonb_build_object('ok', true, 'stipendio', stip, 'bonus', bonus, 'cassa', _cassa(p_squadra));
end $$;

-- ---------------------------------------------------------------- BUDGET U21 (D20: 30 a stagione, cumulabile)
create or replace function u21_budget(sq smallint) returns int language sql stable security definer set search_path = public as $$
  select (_regola('budget_u21') * (select count(*) from stagioni where id <= _stagione() and id >= 2025)
          - coalesce((select sum(costo) from under21 where squadra_id = sq), 0))::int $$;

-- ---------------------------------------------------------------- FINE STAGIONE (D43, D45)
-- classifica finale: punti, differenza reti, gol fatti, punteggio (D29)
create or replace function _classifica_finale() returns table(squadra_id smallint, posizione int) language sql stable as $$
  select squadra_id, (row_number() over (order by punti desc, dr desc, gf desc, fanta_totali desc))::int from v_classifica $$;

-- 30 GIUGNO: 4ª tranche, 2ª rata stipendi, manutenzione stadio, luxury tax (monte al 30 giugno), poi bilancio negativo (E5)
create or replace function chiusura_30_giugno()
returns jsonb language plpgsql security definer set search_path = public as $$
declare st smallint := _stagione(); sq record; tassa int; tot_lux int := 0; k record; rimborso int; forzati text[] := '{}';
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
  -- d) manutenzione stadio
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione)
    select id, st, -_regola('stadio_' || lower(stadio_livello) || '_manut'), 'stadio', 'Manutenzione stadio ' || stadio_livello
    from squadre where stadio_livello <> 'Nessuno';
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
  return jsonb_build_object('ok', true, 'luxury_incassata', tot_lux, 'svincoli_forzati', forzati);
end $$;

-- 1° LUGLIO: ricavi stadio, ridistribuzione luxury (E4.5), paracaduti, contratti (scadenze e rinnovi), prestiti finiti, nuova stagione
create or replace function apertura_1_luglio()
returns jsonb language plpgsql security definer set search_path = public as $$
declare st smallint := _stagione(); nuova smallint := st + 1; lux int; quota int; virt smallint[]; n int; giri int; avanzo int; r record; c record;
        scaduti int := 0; rinnovati int := 0;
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
  -- prestiti che finiscono questa stagione
  update prestiti set stato = 'concluso' where stato = 'attivo' and fino_stagione <= st;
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
  -- nuova stagione attiva: gli anni residui scendono di 1 per tutti, il budget U21 sale di 30
  update stagioni set attiva = (id = nuova);
  insert into registro(user_id, azione) values (auth.uid(), 'apertura stagione ' || nuova || '/' || (nuova + 1));
  return jsonb_build_object('ok', true, 'luxury_ridistribuita', case when n > 0 then lux else 0 end, 'contratti_scaduti', scaduti, 'rinnovi_attivati', rinnovati);
end $$;

-- calendario completo (anche i due passi di fine stagione, che si eseguono col pulsante)
create or replace function scadenze_calendario()
returns table(chiave text, data date, descrizione text, eseguita boolean, dovuta boolean)
language sql stable security definer set search_path = public as $$
  with s as (select _stagione() as st),
  d(chiave, data, descrizione) as (
    select 'tranche_ott', make_date(st, 10, 1), 'Prima tranche +120' from s union all
    select 'tranche_gen', make_date(st + 1, 1, 1), 'Seconda tranche +120' from s union all
    select 'rata1_feb', make_date(st + 1, 2, 1), 'Prima rata stipendi (50%)' from s union all
    select 'tranche_apr', make_date(st + 1, 4, 1), 'Terza tranche +120' from s union all
    select 'chiusura_30giu', make_date(st + 1, 6, 30), 'Chiusura: quarta tranche, seconda rata stipendi, stadio, luxury tax' from s union all
    select 'apertura_1lug', make_date(st + 1, 7, 1), 'Nuova stagione: ricavi stadio, ridistribuzione, paracaduti, contratti' from s)
  select d.chiave, d.data, d.descrizione,
         exists (select 1 from scadenze_eseguite e where e.stagione_id = _stagione() and e.chiave = d.chiave),
         current_date >= d.data
  from d order by d.data $$;

-- vista squadre con il budget U21 disponibile
create or replace view v_squadre with (security_invoker = true) as
select q.*,
  coalesce((select sum(importo) from movimenti m where m.squadra_id = q.id), 0)::int as cassa,
  coalesce((select sum(quota) from v_quote_stipendio v where v.squadra_id = q.id), 0)::numeric(8,1) as monte_ingaggi,
  coalesce((select sum(anni_residui + coalesce(rinnovo_anni, 0)) from v_contratti c where c.squadra_id = q.id), 0)::int as anni_contratto,
  (select count(*) from v_contratti c where c.squadra_in_campo = q.id)::int as giocatori,
  coalesce((select sum(costo) from under21 u where u.squadra_id = q.id and u.stato = 'attivo'), 0)::int as u21_spesi,
  u21_budget(q.id) as u21_disponibile
from squadre q;

-- andamento della cassa (D49): saldo dopo ogni giorno con movimenti
create or replace view v_cassa_giorno with (security_invoker = true) as
select squadra_id, giorno, sum(delta) over (partition by squadra_id order by giorno)::int as cassa
from (select squadra_id, creato_il::date as giorno, sum(importo) as delta from movimenti group by 1, 2) x;
grant select on v_cassa_giorno, v_squadre to anon, authenticated;

-- nomi dei presidenti per il Gazzetta del Bruco (solo i nomi, niente email)
create or replace function presidenti() returns table(squadra_id smallint, nomi text)
language sql stable security definer set search_path = public as $$
  select squadra_id, string_agg(nome, ' e ' order by case ruolo when 'admin' then 0 else 1 end, creato_il)
  from inviti where squadra_id is not null and nome is not null group by squadra_id $$;
grant execute on function presidenti() to anon, authenticated;

-- ---------------------------------------------------------------- permessi
do $$ declare f text; begin
  foreach f in array array['_regola(text)','_prossime_tranche(integer)','_rate_dovute()','_classifica_finale()',
    '_valuta_scambio(smallint,smallint,integer[],integer[],integer)','_esegui_scambio(bigint)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['proponi_scambio(smallint,integer[],integer[],integer,text,integer)','admin_asta(integer,smallint,integer,integer,boolean)',
    'chiusura_30_giugno()','apertura_1_luglio()','esegui_scadenze_dovute()','rinnova(integer,integer)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
  execute 'grant execute on function u21_budget(smallint) to anon, authenticated';
  execute 'grant execute on function scadenze_calendario() to anon, authenticated';
end $$;

select 'revisione 19/12 pronta' as esito;
