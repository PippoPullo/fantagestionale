-- Correzioni concordate con Filippo il 16/12/2026 (nulla si cancella: si aggiungono movimenti)
begin;
-- Beverly Inps: vale il vecchio database (67), lo scarto con Leghe (69) veniva da un prestito
insert into movimenti(squadra_id,stagione_id,importo,tipo,descrizione)
select id,2026,-2,'correzione','Correzione saldo iniziale: vale il vecchio database (67); lo scarto con Leghe derivava da un prestito'
from squadre where sigla='BEV';
-- I crediti di Leghe non comprendono la tranche del 1° ottobre 2026: si accredita ora
insert into movimenti(squadra_id,stagione_id,importo,tipo,descrizione)
select id,2026,120,'tranche','Tranche 1° ottobre 2026 (non compresa nei crediti di Leghe)' from squadre;
insert into scadenze_eseguite(stagione_id,chiave,nota) values (2026,'tranche_ott','Accreditata il 16/12/2026 insieme all''import');
commit;
