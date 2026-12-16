-- 12 · Seconda tranche di nuovo il 1° gennaio; la prima rata stipendi resta il 1° febbraio (D32 corretta, 16/12/2026)
update regole set descrizione = 'Tranche (4 l''anno: 1/10, 1/1, 1/4, 30/6) – sez. 2' where chiave = 'tranche';
update regole set valore = 1, descrizione = 'Seconda tranche: giorno di gennaio in cui si accredita (1° gennaio)' where chiave = 'tranche_2_giorno';
select chiave, valore, descrizione from regole where chiave in ('tranche','tranche_2_giorno','rata1_stipendi_giorno');
