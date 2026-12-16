import Entra from "./Entra";

export const metadata = { title: "Entra" };

export default function Pagina() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-5 px-4 pb-24 pt-10">
      <h1 className="text-2xl font-bold">⚽ FantaBrucone</h1>
      <p className="text-sm text-slate-400">Tocca il pulsante per entrare: resti collegato su questo telefono per un anno.</p>
      <Entra />
    </main>
  );
}
