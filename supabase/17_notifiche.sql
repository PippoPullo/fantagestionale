-- 17 · Notifiche email (19/12/2026): ogni avviso parte una volta sola per operazione e stato.
create table if not exists notifiche_inviate (
  operazione_id bigint not null references operazioni(id),
  stato         text not null,
  destinatari   int not null default 0,
  inviata_il    timestamptz not null default now(),
  primary key (operazione_id, stato)
);
alter table notifiche_inviate enable row level security;   -- nessuna policy: la usa solo il server
revoke all on notifiche_inviate from anon, authenticated;
select 'notifiche pronte' as esito;
