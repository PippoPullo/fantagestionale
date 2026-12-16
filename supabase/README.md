# Database

File SQL eseguiti nell'editor SQL di Supabase, in ordine:

1. `01_schema.sql` – tabelle nuove (in italiano), accanto alle vecchie che restano intatte. Lettura pubblica, nessuna scrittura diretta.
2. `02_viste.sql` – viste di calcolo: cassa, monte ingaggi, anni di contratto, classifica.
3. `03_dati.sql` – import iniziale (16/12/2026): rose e crediti da Leghe Fantacalcio, stipendi e anni dal vecchio database, 11 giornate giocate + calendario.

Backup delle tabelle vecchie: schema `backup_20261216`.
