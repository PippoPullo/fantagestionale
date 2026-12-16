import { Suspense } from "react";
import { connection } from "next/server";
import { supabase } from "@/lib/supabase";

async function StatoDatabase() {
  await connection();
  const { data, error } = await supabase.from("teams").select("id,name").order("name");
  if (error) {
    return <p className="text-red-400">Database non raggiungibile: {error.message}</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-emerald-400">✅ Collegato al database: {data.length} squadre</p>
      <ul className="grid grid-cols-2 gap-2 text-sm">
        {data.map((t) => (
          <li key={t.id} className="rounded-lg bg-slate-800 px-3 py-2">{t.name}</li>
        ))}
      </ul>
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-6 p-5">
      <h1 className="text-2xl font-bold">⚽ FantaBrucone</h1>
      <p className="text-slate-300">Il nuovo gestionale della lega è in costruzione.</p>
      <Suspense fallback={<p className="text-slate-400">Controllo il database…</p>}>
        <StatoDatabase />
      </Suspense>
    </main>
  );
}
