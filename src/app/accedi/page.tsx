import { Suspense } from "react";
import Modulo from "./Modulo";

export const metadata = { title: "Accedi · FantaBrucone" };

export default function Accedi({ searchParams }: { searchParams: Promise<{ errore?: string }> }) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-5 px-4 pb-24 pt-8">
      <h1 className="text-2xl font-bold">🔑 Accedi</h1>
      <p className="text-sm text-slate-400">Niente password: scrivi la tua email e ti arriva un link (o un codice) per entrare. Resti collegato su questo dispositivo.</p>
      <Suspense fallback={null}><Errore searchParams={searchParams} /></Suspense>
      <Modulo />
    </main>
  );
}

async function Errore({ searchParams }: { searchParams: Promise<{ errore?: string }> }) {
  const { errore } = await searchParams;
  return errore ? <p className="rounded-xl bg-rose-950 px-4 py-3 text-sm text-rose-300">Il link non è valido o è scaduto: richiedine uno nuovo.</p> : null;
}
