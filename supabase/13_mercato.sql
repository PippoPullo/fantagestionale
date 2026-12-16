-- 13 · Mercato: rinnovi, svincoli e scambi (fase 5)
-- Tutte le regole sono controllate QUI, nel database: l'app chiama queste funzioni e mostra il messaggio d'errore.
-- Riferimenti al regolamento: C3 bonus, C4 rinnovi, C5 monte contratti, E5.5 cassa negativa, M3 scambi, M4.6, M5 svincolo, M7 blocco 12 mesi.

-- ---------------------------------------------------------------- funzioni di servizio
create or replace function _stagione() returns smallint language sql stable as $$
  select id from stagioni where attiva limit 1 $$;

create or replace function _cassa(sq smallint) returns int language sql stable as $$
  select coalesce(sum(importo), 0)::int from movimenti where squadra_id = sq $$;

create or replace function _anni(sq smallint) returns int language sql stable as $$
  select coalesce(sum(anni_residui + coalesce(rinnovo_anni, 0)), 0)::int from v_contratti where squadra_id = sq $$;

-- bonus alla firma: 10%, all'intero più vicino, 0,5 per difetto, minimo 1 (C3)
create or replace function _bonus(stip int) returns int language sql immutable as $$
  select greatest(1, case when (stip * 10) % 100 > 50 then (stip * 10) / 100 + 1 else (stip * 10) / 100 end) $$;

-- la prima rata (1° febbraio) della stagione in corso è già passata?
create or replace function _rata1_passata() returns boolean language sql stable as $$
  select current_date >= make_date(_stagione() + 1, 2, 1) $$;

-- E5.5: dopo la rata del 1° febbraio, con cassa negativa la squadra è bloccata
create or replace function _bloccata(sq smallint) returns boolean language sql stable as $$
  select _rata1_passata() and _cassa(sq) < 0 $$;

-- finestra scambi: dal 1° settembre al 1° marzo (M2.3)
create or replace function _finestra_scambi() returns boolean language sql stable as $$
  select extract(month from current_date) >= 9 or extract(month from current_date) <= 2
         or (extract(month from current_date) = 3 and extract(day from current_date) = 1) $$;

-- M7: la squadra ha avuto quel giocatore e lo ha perso negli ultimi 12 mesi?
create or replace function _bloccato_12_mesi(sq smallint, gioc int) returns boolean language sql stable as $$
  select exists (select 1 from contratti where squadra_id = sq and giocatore_id = gioc and stato <> 'attivo'
                 and chiuso_il > now() - interval '12 months') $$;

-- chi sta chiamando: la sua squadra, oppure l'admin che agisce per una squadra
create or replace function _autorizza(sq smallint) returns void language plpgsql stable as $$
begin
  if auth.uid() is null then raise exception 'Devi essere collegato.'; end if;
  if not (sono_admin() or mia_squadra() = sq) then raise exception 'Puoi agire solo sulla tua squadra.'; end if;
end $$;

-- ---------------------------------------------------------------- RINNOVO (C4)
create or replace function rinnova(p_contratto int, p_anni int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; st smallint := _stagione(); nuovo int; bonus int; op bigint;
begin
  select * into c from v_contratti where id = p_contratto;
  if not found then raise exception 'Contratto non trovato o non attivo.'; end if;
  perform _autorizza(c.squadra_id);
  if p_anni not between 1 and 3 then raise exception 'Durata del rinnovo: da 1 a 3 stagioni (art. C4.2).'; end if;
  if c.anni_residui <> 1 then raise exception 'Si rinnova solo nell''ultimo anno di contratto (art. C4.1): a % restano % anni.', c.nome, c.anni_residui; end if;
  if c.rinnovo_anni is not null then raise exception '% è già stato rinnovato.', c.nome; end if;
  if _bloccata(c.squadra_id) then raise exception 'Cassa negativa dopo la rata del 1° febbraio: mercato bloccato (art. E5.5).'; end if;
  if _anni(c.squadra_id) + p_anni > 55 then raise exception 'Monte contratti oltre 55 anni (art. C5): oggi % + % = %.', _anni(c.squadra_id), p_anni, _anni(c.squadra_id) + p_anni; end if;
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

-- ---------------------------------------------------------------- SVINCOLO (M5)
create or replace function costo_svincolo(p_contratto int) returns int language sql stable as $$
  select greatest(0, c.stipendio * c.anni_residui
         - case when _rata1_passata() and not c.invernale then ceil(c.stipendio / 2.0)::int else 0 end)
  from v_contratti c where c.id = p_contratto $$;

create or replace function svincola(p_contratto int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; st smallint := _stagione(); costo int; op bigint;
begin
  select * into c from v_contratti where id = p_contratto;
  if not found then raise exception 'Contratto non trovato o non attivo.'; end if;
  perform _autorizza(c.squadra_id);
  if c.prestito_id is not null then raise exception 'Un giocatore in prestito non può essere svincolato (art. M4.6).'; end if;
  costo := costo_svincolo(c.id);
  insert into operazioni(tipo, stato, da_squadra_id, dettagli, creato_da)
    values ('svincolo', 'eseguita', c.squadra_id, jsonb_build_object('contratto', c.id, 'giocatore', c.nome, 'costo', costo), auth.uid())
    returning id into op;
  update contratti set stato = 'svincolato', chiuso_il = now() where id = c.id;
  if costo > 0 then
    insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id, creato_da)
      values (c.squadra_id, st, -costo, 'svincolo', 'Svincolo ' || c.nome || ': stipendio rimanente', op, auth.uid());
  end if;
  insert into registro(user_id, azione) values (auth.uid(), 'svincolo ' || c.nome || ' (' || costo || ')');
  return jsonb_build_object('ok', true, 'costo', costo);
end $$;

-- ---------------------------------------------------------------- SCAMBI (M3)
-- dettagli: {"da":[contratti di chi propone], "a":[contratti dell'altra squadra], "conguaglio": n (>0 lo paga chi propone, <0 lo riceve), "nota": ""}
create or replace function _valuta_scambio(da_sq smallint, a_sq smallint, da_c int[], a_c int[], cong int)
returns jsonb language plpgsql stable as $$
declare v_da int; v_a int; n_da int; n_a int; anni_da int; anni_a int; g record; diff int;
begin
  if da_sq = a_sq then raise exception 'Non puoi scambiare con la tua stessa squadra.'; end if;
  if coalesce(array_length(da_c,1),0) + coalesce(array_length(a_c,1),0) = 0 then raise exception 'Scegli almeno un giocatore.'; end if;
  if not _finestra_scambi() then raise exception 'La finestra degli scambi è aperta dal 1° settembre al 1° marzo (art. M2.3).'; end if;
  select count(*), coalesce(sum(quotazione),0), coalesce(sum(anni_residui + coalesce(rinnovo_anni,0)),0) into n_da, v_da, anni_da
    from v_contratti where id = any(da_c) and squadra_id = da_sq and prestito_id is null;
  if n_da <> coalesce(array_length(da_c,1),0) then raise exception 'Uno dei tuoi giocatori non è più tuo, non è attivo o è in prestito.'; end if;
  select count(*), coalesce(sum(quotazione),0), coalesce(sum(anni_residui + coalesce(rinnovo_anni,0)),0) into n_a, v_a, anni_a
    from v_contratti where id = any(a_c) and squadra_id = a_sq and prestito_id is null;
  if n_a <> coalesce(array_length(a_c,1),0) then raise exception 'Uno dei giocatori richiesti non è più di quella squadra, non è attivo o è in prestito.'; end if;
  for g in select giocatore_id, nome from v_contratti where id = any(a_c) loop
    if _bloccato_12_mesi(da_sq, g.giocatore_id) then raise exception 'Non puoi riprendere % prima di 12 mesi dalla sua uscita (art. M7).', g.nome; end if;
  end loop;
  for g in select giocatore_id, nome from v_contratti where id = any(da_c) loop
    if _bloccato_12_mesi(a_sq, g.giocatore_id) then raise exception 'L''altra squadra non può riprendere % prima di 12 mesi (art. M7).', g.nome; end if;
  end loop;
  if _anni(da_sq) - anni_da + anni_a > 55 then raise exception 'Con questo scambio il tuo monte contratti supera 55 anni (art. C5).'; end if;
  if _anni(a_sq) - anni_a + anni_da > 55 then raise exception 'Con questo scambio il monte contratti dell''altra squadra supera 55 anni (art. C5).'; end if;
  if n_a > 0 and _bloccata(da_sq) then raise exception 'La tua cassa è negativa dopo la rata del 1° febbraio: non puoi ricevere giocatori (art. E5.5).'; end if;
  if n_da > 0 and _bloccata(a_sq) then raise exception 'L''altra squadra ha la cassa negativa: non può ricevere giocatori (art. E5.5).'; end if;
  diff := abs((v_da + greatest(cong,0)) - (v_a + greatest(-cong,0)));
  return jsonb_build_object('valore_da', v_da, 'valore_a', v_a, 'differenza', diff, 'automatico', diff <= 10);
end $$;

create or replace function anteprima_scambio(p_a_squadra smallint, p_miei int[], p_suoi int[], p_conguaglio int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _autorizza(coalesce(mia_squadra(), 0::smallint));
  return _valuta_scambio(mia_squadra(), p_a_squadra, coalesce(p_miei,'{}'), coalesce(p_suoi,'{}'), coalesce(p_conguaglio,0));
end $$;

create or replace function proponi_scambio(p_a_squadra smallint, p_miei int[], p_suoi int[], p_conguaglio int, p_nota text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare sq smallint := mia_squadra(); v jsonb; op bigint;
begin
  if sq is null then raise exception 'Devi essere l''allenatore di una squadra.'; end if;
  perform _autorizza(sq);
  v := _valuta_scambio(sq, p_a_squadra, coalesce(p_miei,'{}'), coalesce(p_suoi,'{}'), coalesce(p_conguaglio,0));
  insert into operazioni(tipo, stato, da_squadra_id, a_squadra_id, dettagli, creato_da)
    values ('scambio', 'proposta', sq, p_a_squadra,
            jsonb_build_object('da', coalesce(p_miei,'{}'), 'a', coalesce(p_suoi,'{}'), 'conguaglio', coalesce(p_conguaglio,0),
                               'nota', left(coalesce(p_nota,''), 300),
                               'giocatori_da', (select coalesce(jsonb_agg(nome),'[]') from v_contratti where id = any(p_miei)),
                               'giocatori_a', (select coalesce(jsonb_agg(nome),'[]') from v_contratti where id = any(p_suoi))) || v,
            auth.uid())
    returning id into op;
  insert into registro(user_id, azione) values (auth.uid(), 'proposta di scambio #' || op);
  return jsonb_build_object('ok', true, 'id', op) || v;
end $$;

create or replace function _esegui_scambio(op bigint) returns void language plpgsql as $$
declare o record; c record; st smallint := _stagione(); cong int; nuovo_sq smallint;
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
    insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id)
      values (o.da_squadra_id, st, -cong, 'conguaglio', 'Conguaglio scambio #' || op, op),
             (o.a_squadra_id, st, cong, 'conguaglio', 'Conguaglio scambio #' || op, op);
  end if;
  update operazioni set stato = 'eseguita', aggiornato_il = now() where id = op;
end $$;

create or replace function rispondi_scambio(p_op bigint, p_accetta boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; v jsonb;
begin
  select * into o from operazioni where id = p_op and tipo = 'scambio' for update;
  if not found or o.stato <> 'proposta' then raise exception 'Proposta non trovata o già chiusa.'; end if;
  perform _autorizza(o.a_squadra_id);
  if not p_accetta then
    update operazioni set stato = 'rifiutata', aggiornato_il = now() where id = p_op;
    insert into registro(user_id, azione) values (auth.uid(), 'rifiutato scambio #' || p_op);
    return jsonb_build_object('ok', true, 'stato', 'rifiutata');
  end if;
  -- si ricontrolla tutto: nel frattempo può essere cambiato qualcosa
  v := _valuta_scambio(o.da_squadra_id, o.a_squadra_id,
         array(select jsonb_array_elements_text(o.dettagli->'da')::int), array(select jsonb_array_elements_text(o.dettagli->'a')::int),
         coalesce((o.dettagli->>'conguaglio')::int, 0));
  insert into registro(user_id, azione) values (auth.uid(), 'accettato scambio #' || p_op);
  if (v->>'automatico')::boolean then
    perform _esegui_scambio(p_op);
    return jsonb_build_object('ok', true, 'stato', 'eseguita');
  end if;
  update operazioni set stato = 'in_votazione', dettagli = dettagli || v, aggiornato_il = now() where id = p_op;
  return jsonb_build_object('ok', true, 'stato', 'in_votazione', 'differenza', v->'differenza');
end $$;

create or replace function ritira_scambio(p_op bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from operazioni where id = p_op and tipo = 'scambio' for update;
  if not found or o.stato not in ('proposta', 'in_votazione') then raise exception 'Proposta non trovata o già chiusa.'; end if;
  perform _autorizza(o.da_squadra_id);
  update operazioni set stato = 'ritirata', aggiornato_il = now() where id = p_op;
  insert into registro(user_id, azione) values (auth.uid(), 'ritirato scambio #' || p_op);
  return jsonb_build_object('ok', true);
end $$;

-- esito della votazione nel gruppo (M3.2–M3.3), lo registra l'admin
create or replace function esito_votazione(p_op bigint, p_esito text, p_fondo_perduto int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; v jsonb; paga smallint;
begin
  if not sono_admin() then raise exception 'Solo l''admin registra l''esito delle votazioni.'; end if;
  select * into o from operazioni where id = p_op and tipo = 'scambio' for update;
  if not found or o.stato <> 'in_votazione' then raise exception 'Scambio non in votazione.'; end if;
  if p_esito = 'respinto' then
    update operazioni set stato = 'rifiutata', dettagli = dettagli || '{"esito":"respinto"}', aggiornato_il = now() where id = p_op;
  elsif p_esito in ('approvato', 'parita') then
    v := _valuta_scambio(o.da_squadra_id, o.a_squadra_id,
           array(select jsonb_array_elements_text(o.dettagli->'da')::int), array(select jsonb_array_elements_text(o.dettagli->'a')::int),
           coalesce((o.dettagli->>'conguaglio')::int, 0));
    if p_esito = 'parita' then
      if coalesce(p_fondo_perduto, 0) <= 0 then raise exception 'In caso di parità indica quanto si paga a fondo perduto (art. M3.3).'; end if;
      -- paga chi riceve più valore
      paga := case when (v->>'valore_da')::int + greatest(-(o.dettagli->>'conguaglio')::int,0) <
                        (v->>'valore_a')::int + greatest((o.dettagli->>'conguaglio')::int,0)
                   then o.da_squadra_id else o.a_squadra_id end;
      insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id, creato_da)
        values (paga, _stagione(), -p_fondo_perduto, 'fondo_perduto', 'Fondo perduto scambio #' || p_op || ' (parità nella votazione)', p_op, auth.uid());
    end if;
    update operazioni set dettagli = dettagli || jsonb_build_object('esito', p_esito, 'fondo_perduto', p_fondo_perduto) where id = p_op;
    perform _esegui_scambio(p_op);
  else
    raise exception 'Esito non valido.';
  end if;
  insert into registro(user_id, azione) values (auth.uid(), 'esito votazione scambio #' || p_op || ': ' || p_esito);
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- permessi
do $$ declare f text; begin
  foreach f in array array['_stagione()','_cassa(smallint)','_anni(smallint)','_bonus(integer)','_rata1_passata()','_bloccata(smallint)',
    '_finestra_scambi()','_bloccato_12_mesi(smallint,integer)','_autorizza(smallint)','_valuta_scambio(smallint,smallint,integer[],integer[],integer)',
    '_esegui_scambio(bigint)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['rinnova(integer,integer)','svincola(integer)','anteprima_scambio(smallint,integer[],integer[],integer)',
    'proponi_scambio(smallint,integer[],integer[],integer,text)','rispondi_scambio(bigint,boolean)','ritira_scambio(bigint)',
    'esito_votazione(bigint,text,integer)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
  execute 'grant execute on function costo_svincolo(integer) to anon, authenticated';
end $$;

select 'mercato pronto' as esito;
