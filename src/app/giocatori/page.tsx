import { Suspense } from "react";
import { Caricamento, Pagina } from "@/components/ui";
import { contratti, giocatori, squadre, under21 } from "@/lib/dati";
import { Cerca, type RigaGiocatore } from "./Cerca";

export const metadata = { title: "Giocatori" };

async function Dati() {
  const [g, c, s, u] = await Promise.all([giocatori(), contratti(), squadre(), under21()]);
  const sq = Object.fromEntries(s.map((x) => [x.id, x]));
  const perG = Object.fromEntries(c.map((x) => [x.giocatore_id, x]));
  const u21 = Object.fromEntries(u.map((x) => [x.giocatore_id, x]));
  const righe: RigaGiocatore[] = g.map((x) => {
    const k = perG[x.id];
    const y = u21[x.id];
    const tid = k?.squadra_id ?? y?.squadra_id;
    return {
      id: x.id, nome: x.nome, ruoli: x.ruoli, squadra_a: x.squadra_a, quotazione: x.quotazione,
      fanta: tid ? sq[tid]?.nome ?? null : null, sigla: tid ? sq[tid]?.sigla ?? null : null,
      stipendio: k?.stipendio ?? null, anni: k?.anni_residui ?? null, u21: !!y,
    };
  });
  return <Cerca righe={righe} />;
}

export default function PaginaGiocatori() {
  return (
    <Pagina titolo="🔎 Giocatori" sotto="Tutti i giocatori nel database, con proprietario, stipendio e quotazione.">
      <Suspense fallback={<Caricamento />}>
        <Dati />
      </Suspense>
    </Pagina>
  );
}
