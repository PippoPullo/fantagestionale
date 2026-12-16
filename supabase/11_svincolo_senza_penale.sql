-- 11 · Svincolo volontario senza penale (D7 aggiornata, 16/12/2026): si paga solo lo stipendio che resta
update regole set valore = 0, descrizione = 'Penale svincolo abolita (D7, 16/12/2026): si paga solo lo stipendio che resta' where chiave = 'penale_svincolo_pct';
select chiave, valore, descrizione from regole where chiave = 'penale_svincolo_pct';
