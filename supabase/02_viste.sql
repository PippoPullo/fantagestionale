-- Viste di calcolo (si aggiornano da sole, niente numeri copiati a mano)

create or replace view v_stagione_attiva with (security_invoker = true) as
  select * from stagioni where attiva limit 1;

-- Contratti attivi con anni residui e chi lo ha fisicamente (prestiti)
create or replace view v_contratti with (security_invoker = true) as
select c.*,
       g.nome, g.ruoli, g.squadra_a, g.quotazione,
       (c.stagione_fine - s.id + 1)::int as anni_residui,
       p.id as prestito_id, p.a_squadra_id as in_prestito_a, p.percentuale as prestito_percentuale, p.fino_stagione as prestito_fino,
       coalesce(p.a_squadra_id, c.squadra_id) as squadra_in_campo
from contratti c
join giocatori g on g.id = c.giocatore_id
cross join v_stagione_attiva s
left join prestiti p on p.contratto_id = c.id and p.stato = 'attivo'
where c.stato = 'attivo';

-- Quota di stipendio a carico di ogni squadra (D10 b, D11)
create or replace view v_quote_stipendio with (security_invoker = true) as
select c.id as contratto_id, c.squadra_id, c.stipendio::numeric * (100 - coalesce(c.prestito_percentuale, 0)) / 100 as quota
from v_contratti c where not c.fuori_serie_a
union all
select c.id, c.in_prestito_a, c.stipendio::numeric * c.prestito_percentuale / 100
from v_contratti c where c.in_prestito_a is not null and not c.fuori_serie_a;

create or replace view v_squadre with (security_invoker = true) as
select q.*,
  coalesce((select sum(importo) from movimenti m where m.squadra_id = q.id), 0)::int as cassa,
  coalesce((select sum(quota) from v_quote_stipendio v where v.squadra_id = q.id), 0)::numeric(8,1) as monte_ingaggi,
  coalesce((select sum(anni_residui + coalesce(rinnovo_anni, 0)) from v_contratti c where c.squadra_id = q.id), 0)::int as anni_contratto,
  (select count(*) from v_contratti c where c.squadra_in_campo = q.id)::int as giocatori,
  coalesce((select sum(costo) from under21 u where u.squadra_id = q.id and u.stato = 'attivo'), 0)::int as u21_spesi
from squadre q;

-- Classifica (gol: 66 punti, poi ogni 4 – sez. 10)
create or replace function gol(p numeric) returns int language sql immutable as
$$ select case when p is null or p < 66 then 0 else floor((p - 66) / 4)::int + 1 end $$;

create or replace view v_risultati with (security_invoker = true) as
select x.stagione_id, x.giornata, x.squadra_id, x.avversario_id, x.punti_fatti, gol(x.punti_fatti) as gf, gol(x.punti_subiti) as gs,
       case when gol(x.punti_fatti) > gol(x.punti_subiti) then 3 when gol(x.punti_fatti) = gol(x.punti_subiti) then 1 else 0 end as pt
from (
  select stagione_id, giornata, casa_id as squadra_id, ospite_id as avversario_id, punti_casa as punti_fatti, punti_ospite as punti_subiti from partite where punti_casa is not null
  union all
  select stagione_id, giornata, ospite_id, casa_id, punti_ospite, punti_casa from partite where punti_casa is not null
) x;

create or replace view v_classifica with (security_invoker = true) as
select q.id as squadra_id, q.nome, q.sigla, s.id as stagione_id,
  count(r.giornata)::int as g,
  count(*) filter (where r.pt = 3)::int as v,
  count(*) filter (where r.pt = 1)::int as n,
  count(*) filter (where r.pt = 0 and r.giornata is not null)::int as p,
  coalesce(sum(r.gf), 0)::int as gf, coalesce(sum(r.gs), 0)::int as gs,
  coalesce(sum(r.gf) - sum(r.gs), 0)::int as dr,
  (coalesce(sum(r.pt), 0) - coalesce((select sum(punti) from penalita pe where pe.squadra_id = q.id and pe.stagione_id = s.id), 0))::int as punti,
  coalesce(sum(r.punti_fatti), 0)::numeric(7,1) as fanta_totali,
  coalesce((select sum(punti) from penalita pe where pe.squadra_id = q.id and pe.stagione_id = s.id), 0)::int as penalita
from squadre q
cross join v_stagione_attiva s
left join v_risultati r on r.squadra_id = q.id and r.stagione_id = s.id
group by q.id, q.nome, q.sigla, s.id;
