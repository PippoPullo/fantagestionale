-- 18 · Funzioni mancanti rispetto al regolamento (19/12/2026):
-- prestiti tra squadre (M4), uscite dalla Serie A (M6), potenziamento stadio (S2.3), penalità in punti (A3.2, Q1.2),
-- Under 21: presenze, promozione, contratto e svincolo (U1, U2), durata del contratto scelta dall'allenatore (C6).

-- ---------------------------------------------------------------- PRESTITI TRA SQUADRE (M4)
create or replace function proponi_prestito(p_contratto int, p_a_squadra smallint, p_percentuale int, p_fino smallint, p_riscatto int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; op bigint; st smallint := _stagione();
begin
  select * into c from v_contratti where id = p_contratto;
  if not found then raise exception 'Contratto non trovato o non attivo.'; end if;
  perform _autorizza(c.squadra_id);
  if c.prestito_id is not null then raise exception '% è già in prestito.', c.nome; end if;
  if c.fuori_serie_a then raise exception '% è fuori dalla Serie A.', c.nome; end if;
  if p_a_squadra = c.squadra_id then raise exception 'Non puoi prestare un giocatore alla tua stessa squadra.'; end if;
  if p_percentuale not between 0 and 100 then raise exception 'La quota di stipendio va da 0 a 100%%.'; end if;
  if p_fino < st or p_fino > c.stagione_fine then raise exception 'Il prestito finisce al 30 giugno di una stagione tra questa e la scadenza del contratto (art. M4.4).'; end if;
  if coalesce(p_riscatto, 0) < 0 then raise exception 'Prezzo di riscatto non valido.'; end if;
  if p_riscatto is not null and p_fino >= c.stagione_fine then raise exception 'Con l''obbligo di riscatto il prestito deve finire prima della scadenza del contratto.'; end if;
  if exists (select 1 from operazioni where tipo = 'prestito' and stato = 'proposta' and (dettagli->>'contratto')::int = p_contratto) then
    raise exception 'C''è già una proposta di prestito aperta per %.', c.nome; end if;
  insert into operazioni(tipo, stato, da_squadra_id, a_squadra_id, dettagli, creato_da)
    values ('prestito', 'proposta', c.squadra_id, p_a_squadra,
            jsonb_build_object('contratto', c.id, 'giocatore', c.nome, 'percentuale', p_percentuale, 'fino', p_fino,
                               'riscatto', p_riscatto, 'stipendio', c.stipendio), auth.uid())
    returning id into op;
  insert into registro(user_id, azione) values (auth.uid(), 'proposta di prestito #' || op || ': ' || c.nome);
  return jsonb_build_object('ok', true, 'id', op);
end $$;

create or replace function rispondi_prestito(p_op bigint, p_accetta boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; c record;
begin
  select * into o from operazioni where id = p_op and tipo = 'prestito' for update;
  if not found or o.stato <> 'proposta' then raise exception 'Proposta non trovata o già chiusa.'; end if;
  perform _autorizza(o.a_squadra_id);
  if not p_accetta then
    update operazioni set stato = 'rifiutata', aggiornato_il = now() where id = p_op;
    insert into registro(user_id, azione) values (auth.uid(), 'rifiutato prestito #' || p_op);
    return jsonb_build_object('ok', true, 'stato', 'rifiutata');
  end if;
  select * into c from v_contratti where id = (o.dettagli->>'contratto')::int;
  if not found or c.squadra_id <> o.da_squadra_id or c.prestito_id is not null then raise exception 'Il giocatore non è più disponibile per il prestito.'; end if;
  if _bloccata(o.a_squadra_id) then raise exception 'Cassa negativa: non puoi ricevere giocatori (art. E5.5).'; end if;
  insert into prestiti(contratto_id, a_squadra_id, percentuale, fino_stagione, obbligo_riscatto, stato)
    values (c.id, o.a_squadra_id, (o.dettagli->>'percentuale')::int, (o.dettagli->>'fino')::smallint, (o.dettagli->>'riscatto')::int, 'attivo');
  update operazioni set stato = 'eseguita', aggiornato_il = now() where id = p_op;
  insert into registro(user_id, azione) values (auth.uid(), 'accettato prestito #' || p_op || ': ' || c.nome);
  return jsonb_build_object('ok', true, 'stato', 'eseguita');
end $$;

create or replace function ritira_prestito(p_op bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from operazioni where id = p_op and tipo = 'prestito' for update;
  if not found or o.stato <> 'proposta' then raise exception 'Proposta non trovata o già chiusa.'; end if;
  perform _autorizza(o.da_squadra_id);
  update operazioni set stato = 'ritirata', aggiornato_il = now() where id = p_op;
  insert into registro(user_id, azione) values (auth.uid(), 'ritirato prestito #' || p_op);
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- USCITE DALLA SERIE A (M6) – le registra l'admin
-- p_tipo: 'estero' (cessione all'estero, M6.1), 'prestito_chiudi' (M6.2 a), 'prestito_tieni' (M6.2 b), 'rientro' (torna in Serie A)
create or replace function admin_uscita(p_contratto int, p_tipo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; st smallint := _stagione(); imp int := 0; op bigint;
begin
  if not sono_admin() then raise exception 'Solo l''admin registra le uscite dalla Serie A.'; end if;
  select * into c from v_contratti where id = p_contratto;
  if not found then raise exception 'Contratto non trovato o non attivo.'; end if;
  if p_tipo = 'estero' then
    -- prezzo d'acquisto originale × quotazione attuale / stipendio dell'ultimo contratto (× 0,5 se prima asta), per eccesso
    imp := ceil(c.prezzo_acquisto::numeric * c.quotazione / greatest(c.stipendio, 1) * case when c.prima_asta then 0.5 else 1 end)::int;
  elsif p_tipo = 'prestito_chiudi' then
    imp := c.quotazione;
  elsif p_tipo = 'prestito_tieni' then
    update contratti set fuori_serie_a = true where id = c.id;
  elsif p_tipo = 'rientro' then
    update contratti set fuori_serie_a = false where id = c.id;
  else
    raise exception 'Tipo di uscita non valido.';
  end if;
  insert into operazioni(tipo, stato, da_squadra_id, dettagli, creato_da)
    values ('estero', 'eseguita', c.squadra_id, jsonb_build_object('giocatore', c.nome, 'tipo', p_tipo, 'importo', imp), auth.uid())
    returning id into op;
  if p_tipo in ('estero', 'prestito_chiudi') then
    update prestiti set stato = 'concluso' where contratto_id = c.id and stato = 'attivo';
    update contratti set stato = 'estero', chiuso_il = now(),
      note = coalesce(note || ' · ', '') || case p_tipo when 'estero' then 'ceduto all''estero' else 'prestito nella realtà: contratto chiuso' end where id = c.id;
    if imp > 0 then
      insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id, creato_da)
        values (c.squadra_id, st, imp, 'estero',
                case p_tipo when 'estero' then 'Cessione all''estero ' || c.nome else 'Prestito nella realtà ' || c.nome || ': quotazione attuale' end, op, auth.uid());
    end if;
  end if;
  insert into registro(user_id, azione) values (auth.uid(), 'uscita ' || p_tipo || ': ' || c.nome || case when imp > 0 then ' (+' || imp || ')' else '' end);
  return jsonb_build_object('ok', true, 'importo', imp);
end $$;

-- ---------------------------------------------------------------- STADIO (S2.3) – solo verso l'alto, si paga la differenza
create or replace function admin_stadio(p_squadra smallint, p_livello text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; ordine text[] := array['Nessuno','Piccolo','Medio','Grande']; costo int; op bigint;
begin
  if not sono_admin() then raise exception 'Solo l''admin registra lo stadio.'; end if;
  select * into q from squadre where id = p_squadra;
  if array_position(ordine, p_livello) is null then raise exception 'Livello non valido.'; end if;
  if array_position(ordine, p_livello) <= array_position(ordine, q.stadio_livello) then raise exception 'Si può solo salire di livello (art. S2.3).'; end if;
  costo := _regola('stadio_' || lower(p_livello) || '_costo') - coalesce(_regola('stadio_' || lower(q.stadio_livello) || '_costo'), 0);
  insert into operazioni(tipo, stato, a_squadra_id, dettagli, creato_da)
    values ('stadio', 'eseguita', p_squadra, jsonb_build_object('da', q.stadio_livello, 'a', p_livello, 'costo', costo), auth.uid()) returning id into op;
  update squadre set stadio_livello = p_livello where id = p_squadra;
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id, creato_da)
    values (p_squadra, _stagione(), -costo, 'stadio', 'Stadio: da ' || q.stadio_livello || ' a ' || p_livello, op, auth.uid());
  insert into registro(user_id, azione) values (auth.uid(), 'stadio ' || q.nome || ': ' || q.stadio_livello || ' → ' || p_livello);
  return jsonb_build_object('ok', true, 'costo', costo);
end $$;

-- ---------------------------------------------------------------- PENALITÀ IN PUNTI (A3.2, Q1.2) – negativa = restituzione
create or replace function admin_penalita(p_squadra smallint, p_punti int, p_motivo text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not sono_admin() then raise exception 'Solo l''admin.'; end if;
  if coalesce(p_punti, 0) = 0 then raise exception 'Indica i punti.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Scrivi il motivo.'; end if;
  insert into penalita(stagione_id, squadra_id, punti, motivo) values (_stagione(), p_squadra, p_punti, p_motivo);
  insert into registro(user_id, azione) values (auth.uid(), 'penalità ' || p_punti || ' punti alla squadra ' || p_squadra || ': ' || p_motivo);
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- UNDER 21 (U2)
-- presenze: le segna l'admin (da Leghe); alla 6ª il giocatore è promosso
create or replace function admin_u21_presenza(p_u21 int, p_delta int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u record; n int;
begin
  if not sono_admin() then raise exception 'Solo l''admin.'; end if;
  select * into u from under21 where id = p_u21 for update;
  if not found or u.stato <> 'attivo' then raise exception 'Under 21 non attivo.'; end if;
  n := greatest(0, u.presenze + p_delta);
  update under21 set presenze = n, stato = case when n > 5 then 'promosso' else 'attivo' end where id = p_u21;
  return jsonb_build_object('ok', true, 'presenze', n, 'promosso', n > 5);
end $$;

-- svincolo di un U21: la cifra pagata non torna nel budget (U1.5)
create or replace function svincola_u21(p_u21 int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u record;
begin
  select * into u from under21 where id = p_u21 for update;
  if not found or u.stato = 'svincolato' then raise exception 'Under 21 non trovato.'; end if;
  perform _autorizza(u.squadra_id);
  if exists (select 1 from contratti where giocatore_id = u.giocatore_id and stato = 'attivo') then raise exception 'Ha già un contratto da prima squadra: si svincola dalla sua scheda.'; end if;
  update under21 set stato = 'svincolato' where id = p_u21;
  insert into registro(user_id, azione) values (auth.uid(), 'svincolo U21 #' || p_u21);
  return jsonb_build_object('ok', true);
end $$;

-- contratto per un U21 promosso (U2.5): stipendio = quotazione, bonus alla firma, limite 55
create or replace function contratto_u21(p_u21 int, p_anni int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u record; g record; st smallint := _stagione(); bonus int; op bigint;
begin
  select * into u from under21 where id = p_u21 for update;
  if not found or u.stato <> 'promosso' then raise exception 'Solo un Under 21 promosso in prima squadra può avere un contratto.'; end if;
  perform _autorizza(u.squadra_id);
  if exists (select 1 from contratti where giocatore_id = u.giocatore_id and stato = 'attivo') then raise exception 'Ha già un contratto.'; end if;
  if p_anni not between 1 and _regola('contratto_max_anni') then raise exception 'Contratto da 1 a % anni.', _regola('contratto_max_anni'); end if;
  if _bloccata(u.squadra_id) then raise exception 'Cassa negativa: mercato bloccato (art. E5.5).'; end if;
  if _anni(u.squadra_id) + p_anni > _regola('monte_anni') then raise exception 'Operazione bloccata: il monte contratti supererebbe % anni.', _regola('monte_anni'); end if;
  select * into g from giocatori where id = u.giocatore_id;
  bonus := _bonus(g.quotazione);
  insert into stagioni(id, nome, attiva) select y, y || '/' || (y + 1), false from generate_series(st, st + 3) y on conflict do nothing;
  insert into operazioni(tipo, stato, da_squadra_id, dettagli, creato_da)
    values ('u21', 'eseguita', u.squadra_id, jsonb_build_object('giocatore', g.nome, 'contratto', true, 'anni', p_anni, 'stipendio', g.quotazione, 'bonus', bonus), auth.uid())
    returning id into op;
  insert into contratti(giocatore_id, squadra_id, stipendio, stagione_inizio, stagione_fine, prezzo_acquisto, invernale, note)
    values (u.giocatore_id, u.squadra_id, g.quotazione, st, st + p_anni - 1, u.costo, _rata1_passata(), 'U21 promosso in prima squadra');
  insert into movimenti(squadra_id, stagione_id, importo, tipo, descrizione, operazione_id, creato_da)
    values (u.squadra_id, st, -bonus, 'bonus_firma', 'Contratto a ' || g.nome || ' (U21 promosso): bonus alla firma', op, auth.uid());
  insert into registro(user_id, azione) values (auth.uid(), 'contratto U21 ' || g.nome || ' ' || p_anni || ' anni');
  return jsonb_build_object('ok', true, 'stipendio', g.quotazione, 'bonus', bonus);
end $$;

-- ---------------------------------------------------------------- DURATA DEL CONTRATTO DOPO L'ASTA (C6)
-- L'allenatore può cambiare una volta la durata di un giocatore preso all'asta negli ultimi 10 giorni.
create or replace function scegli_durata(p_contratto int, p_anni int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; st smallint := _stagione(); attuali int;
begin
  select * into c from contratti where id = p_contratto and stato = 'attivo' for update;
  if not found then raise exception 'Contratto non trovato.'; end if;
  perform _autorizza(c.squadra_id);
  if c.note not like 'asta del%' or c.creato_il < now() - interval '10 days' or c.stagione_inizio <> st then
    raise exception 'La durata si sceglie solo per un acquisto all''asta degli ultimi giorni (art. C6.1).'; end if;
  if c.note like '%durata scelta%' then raise exception 'Durata già scelta.'; end if;
  if p_anni not between 1 and _regola('contratto_max_anni') then raise exception 'Durata da 1 a % anni.', _regola('contratto_max_anni'); end if;
  attuali := c.stagione_fine - st + 1;
  if _anni(c.squadra_id) - attuali + p_anni > _regola('monte_anni') then raise exception 'Bloccato: il monte contratti supererebbe % anni.', _regola('monte_anni'); end if;
  update contratti set stagione_fine = st + p_anni - 1, note = note || ' · durata scelta: ' || p_anni || ' anni' where id = c.id;
  insert into registro(user_id, azione) values (auth.uid(), 'durata contratto #' || c.id || ': ' || p_anni || ' anni');
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- FINE STAGIONE aggiornata (prestiti con obbligo di riscatto, U21 promossi senza contratto)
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
  -- nuova stagione attiva: gli anni residui scendono di 1 per tutti, il budget U21 sale di 30
  update stagioni set attiva = (id = nuova);
  insert into registro(user_id, azione) values (auth.uid(), 'apertura stagione ' || nuova || '/' || (nuova + 1));
  return jsonb_build_object('ok', true, 'luxury_ridistribuita', case when n > 0 then lux else 0 end, 'contratti_scaduti', scaduti, 'rinnovi_attivati', rinnovati);
end $$;

-- ---------------------------------------------------------------- permessi
do $$ declare f text; begin
  foreach f in array array['proponi_prestito(integer,smallint,integer,smallint,integer)','rispondi_prestito(bigint,boolean)','ritira_prestito(bigint)',
    'admin_uscita(integer,text)','admin_stadio(smallint,text)','admin_penalita(smallint,integer,text)','admin_u21_presenza(integer,integer)',
    'svincola_u21(integer)','contratto_u21(integer,integer)','scegli_durata(integer,integer)','apertura_1_luglio()'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

select 'funzioni del regolamento pronte' as esito;
