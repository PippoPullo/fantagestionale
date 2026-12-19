import Link from "next/link";
import { Suspense } from "react";
import { Caricamento, Scheda } from "@/components/ui";
import { squadre } from "@/lib/dati";
import { clientServer, utenteCorrente } from "@/lib/sessione";

async function segna() {
  try { const sb = await clientServer(); await sb.rpc("segna_accesso"); } catch { /* non bloccante */ }
}
import { clientAdmin } from "@/lib/admin";
import Inviti from "./Inviti";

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
  if (profilo) await segna();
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
      {profilo?.ruolo === "admin" && <Link href="/admin" className="block rounded-xl bg-amber-400 px-4 py-3 text-center font-semibold text-slate-950">🛠️ Pannello admin</Link>}
      {profilo?.ruolo === "admin" && <PannelloInviti />}
      {profilo && (
        <Scheda titolo="🔁 Le tue operazioni">
          <p className="text-sm text-slate-400">Rinnovi e svincoli: apri un giocatore della tua rosa. Scambi e proposte ricevute: pagina <Link href="/mercato" className="text-sky-300 underline">Mercato</Link>.</p>
        </Scheda>
      )}
      <Scheda titolo="📲 Mettilo sulla schermata Home">
        <ul className="space-y-1 text-sm text-slate-300">
          <li><b>iPhone</b> (Safari): tasto Condividi ⬆️ → <i>Aggiungi alla schermata Home</i>.</li>
          <li><b>Android</b> (Chrome): menu ⋮ → <i>Aggiungi a schermata Home</i>.</li>
          <li><b>PC</b>: aggiungilo ai preferiti.</li>
        </ul>
        <p className="mt-2 text-xs text-slate-400">Su iPhone l&apos;icona ha un accesso separato da Safari: la prima volta aprila, vai in Area → Accedi, scrivi la tua email e premi Entra. Da lì resti collegato.</p>
      </Scheda>
      <Link href="/simulatore" className="block rounded-xl bg-slate-800 px-4 py-3 text-center text-sm text-sky-300">🧮 Cosa succede se… (simulatore)</Link>
      <Link href="/regolamento" className="block rounded-xl bg-slate-800 px-4 py-3 text-center text-sm text-sky-300">📖 Regolamento</Link>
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

async function PannelloInviti() {
  const admin = clientAdmin();
  if (!admin) return <Scheda titolo="✉️ Inviti"><p className="text-sm text-amber-300">Manca la chiave segreta SUPABASE_SERVICE_ROLE_KEY su Vercel.</p></Scheda>;
  const [{ data: inv }, { data: pr }, sq] = await Promise.all([
    admin.from("inviti").select("email,nome,squadra_id").order("squadra_id"),
    admin.from("profili").select("email,ultimo_accesso"),
    squadre(),
  ]);
  // "entrato" = ha premuto Entra (o aperto il link di Supabase) e il sito lo ha registrato
  const dentro = new Set((pr ?? []).filter((p) => p.ultimo_accesso).map((p) => String(p.email).toLowerCase()));
  const nome = Object.fromEntries(sq.map((s) => [s.id, s.nome]));
  const righe = (inv ?? []).map((i) => ({ email: i.email, nome: i.nome, squadra: nome[i.squadra_id] ?? "", entrato: dentro.has(i.email.toLowerCase()) }));
  return (
    <Scheda titolo="✉️ Inviti (solo admin)">
      <p className="mb-2 text-xs text-slate-400">&quot;Prepara mail&quot; crea il link personale (vale 24 ore) e apre la tua app di posta con la mail già scritta: controlli e premi Invia.quot;Manda il link&quot;Prepara mail&quot; crea il link personale (vale 24 ore) e apre la tua app di posta con la mail già scritta: controlli e premi Invia.quot; (tocca due volte per confermare) spedisce dalla tua Gmail il link personale per rientrare (vale 24 ore). Gli allenatori possono anche entrare da soli scrivendo la loro email in Accedi.</p>
      <Inviti righe={righe} />
    </Scheda>
  );
}
