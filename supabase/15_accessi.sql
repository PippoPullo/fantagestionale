-- 15 · Accesso verificato davvero (non basta che il link sia stato "aperto" dal filtro della posta)
alter table profili add column if not exists ultimo_accesso timestamptz;

create or replace function segna_accesso() returns void
language sql security definer set search_path = public as $$
  update profili set ultimo_accesso = now() where user_id = auth.uid();
$$;
revoke execute on function segna_accesso() from public, anon;
grant execute on function segna_accesso() to authenticated;
select 'ok' as esito;
