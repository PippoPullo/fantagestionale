-- 10 · Seconda tranche il 31 gennaio, prima rata stipendi il 1° febbraio (D32, 16/12/2026)
update regole set descrizione = 'Tranche (4 l''anno: 1/10, 31/1, 1/4, 30/6) – sez. 2 e D32' where chiave = 'tranche';
insert into regole(chiave, valore, descrizione) values
  ('tranche_2_giorno', 31, 'Seconda tranche: giorno di gennaio in cui si accredita (D32)'),
  ('rata1_stipendi_giorno', 1, 'Prima rata stipendi: giorno di febbraio in cui si paga (D32)')
on conflict (chiave) do update set valore = excluded.valore, descrizione = excluded.descrizione;
select chiave, valore, descrizione from regole where chiave in ('tranche','tranche_2_giorno','rata1_stipendi_giorno');
