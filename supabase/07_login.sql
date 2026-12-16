-- 07 · Login e ruoli (fase 4)
-- Chi può entrare con un ruolo è deciso dalla tabella "inviti" (email → squadra, ruolo).
-- Chi accede senza invito resta un semplice visitatore.

alter table profili add column if not exists email text;

create table if not exists inviti (
  email       text primary key,
  squadra_id  smallint references squadre(id),
  ruolo       text not null default 'allenatore' check (ruolo in ('allenatore','admin')),
  nome        text,
  creato_il   timestamptz not null default now()
);
alter table inviti enable row level security;   -- nessuna policy: invisibile dal sito

-- Funzioni di comodo per le regole di sicurezza
create or replace function sono_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profili where user_id = auth.uid() and ruolo = 'admin');
$$;

create or replace function mia_squadra() returns smallint
language sql stable security definer set search_path = public as $$
  select squadra_id from profili where user_id = auth.uid();
$$;

-- Ognuno vede il proprio profilo; l'admin li vede tutti
drop policy if exists profilo_proprio on profili;
create policy profilo_proprio on profili for select
  using (user_id = auth.uid() or sono_admin());

-- Quando un utente si registra, se la sua email è tra gli inviti riceve squadra e ruolo
create or replace function collega_profilo() returns trigger
language plpgsql security definer set search_path = public as $$
declare i inviti%rowtype;
begin
  select * into i from inviti where lower(email) = lower(new.email);
  if found then
    insert into profili(user_id, squadra_id, ruolo, nome, email)
    values (new.id, i.squadra_id, i.ruolo, i.nome, new.email)
    on conflict (user_id) do update set squadra_id = excluded.squadra_id, ruolo = excluded.ruolo, nome = excluded.nome, email = excluded.email;
    insert into registro(user_id, azione) values (new.id, 'primo accesso: ' || new.email);
  end if;
  return new;
end $$;

drop trigger if exists collega_profilo on auth.users;
create trigger collega_profilo after insert on auth.users
  for each row execute function collega_profilo();

-- Primo invito: solo Filippo (admin + allenatore Metalstyle)
insert into inviti(email, squadra_id, ruolo, nome)
select 'filippo.pullano1@gmail.com', id, 'admin', 'Filippo' from squadre where sigla = 'MET'
on conflict (email) do nothing;

-- Se l'utente esiste già in Auth, lo collego subito
insert into profili(user_id, squadra_id, ruolo, nome, email)
select u.id, i.squadra_id, i.ruolo, i.nome, u.email
from auth.users u join inviti i on lower(i.email) = lower(u.email)
on conflict (user_id) do nothing;

select 'ok' as esito, (select count(*) from inviti) as inviti, (select count(*) from profili) as profili;
