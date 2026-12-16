import Link from "next/link";
import { Suspense } from "react";
import { Caricamento, Scheda } from "@/components/ui";
import { squadre } from "@/lib/dati";
import { utenteCorrente } from "@/lib/sessione";

export const metadata = { title: "La mia area · FantaBrucone" };

async function Contenuto() {
  const { email, profilo } = await utenteCorrente();
  if (!email) {
    return (
      <Scheda titolo="Non sei collegato">
        <p className="mb-3 text-sm text-slate-400">Tutti possono consultare il sito. Per gestire la tua squadra devi entrare.</p>
        <Link href="/accedi" className="block rounded-xl bg-sky-500 px-4 py-3 text-center font-semibold text-slate-950">Accedi</Link>
      </Scheda>
    );
  }
  const sq = profilo?.squadra_id ? (await squadre()).find((s) => s.id === profilo.squadra_id) : undefined;
  return (
    <>
      <Scheda titolo="Il tuo account">
        <p className="text-sm">Collegato come <b>{email}</b></p>
        {profilo ? (
          <p className="mt-2 text-sm">
            Ruolo: <b>{profilo.ruolo === "admin" ? "amministratore + allenatore" : "allenatore"}</b>
            {sq && <> · squadra <Link className="font-semibold text-sky-300" href={`/squadre/${sq.sigla}`}>{sq.nome}</Link></>}
          </p>
        ) : (
          <p className="mt-2 text-sm text-amber-300">Questa email non è ancora abilitata: chiedi all&apos;admin di aggiungerti.</p>
        )}
      </Scheda>
      {profilo && (
        <Scheda titolo="In arrivo">
          <p className="text-sm text-slate-400">Qui troverai le tue operazioni: proposte di mercato, offerte ricevute, rinnovi e svincoli{profilo.ruolo === "admin" ? ", più il pannello per approvarle" : ""}.</p>
        </Scheda>
      )}
      <Scheda titolo="📲 Mettilo sulla schermata Home">
        <ul className="space-y-1 text-sm text-slate-300">
          <li><b>iPhone</b> (Safari): tasto Condividi ⬆️ → <i>Aggiungi alla schermata Home</i>.</li>
          <li><b>Android</b> (Chrome): menu ⋮ → <i>Aggiungi a schermata Home</i>.</li>
          <li><b>PC</b>: aggiungilo ai preferiti.</li>
        </ul>
        <p className="mt-2 text-xs text-slate-400">Fallo dallo stesso browser con cui hai aperto il link della mail: resti collegato e non devi più rifare l&apos;accesso.</p>
      </Scheda>
      <form action="/esci" method="post">
        <button className="w-full rounded-xl bg-slate-800 px-4 py-3 text-sm text-slate-300">Esci</button>
      </form>
    </>
  );
}

export default function Area() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-24 pt-5">
      <h1 className="text-2xl font-bold">👤 La mia area</h1>
      <Suspense fallback={<Caricamento />}><Contenuto /></Suspense>
    </main>
  );
}
