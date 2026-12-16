"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clientBrowser } from "@/lib/supabase-browser";

// Il link nella mail porta qui con il codice dopo il "#": i filtri della posta che aprono i link in anticipo
// non premono il pulsante, quindi il codice resta valido finché non lo usa la persona.
export default function Entra() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [stato, setStato] = useState<"pronto" | "attesa" | "errore" | "gia">("pronto");

  useEffect(() => {
    const t = new URLSearchParams(window.location.hash.slice(1)).get("t");
    setToken(t);
    clientBrowser().auth.getSession().then(({ data }) => { if (data.session) setStato("gia"); });
  }, []);

  async function entra() {
    if (!token) return;
    setStato("attesa");
    const sb = clientBrowser();
    let { error } = await sb.auth.verifyOtp({ token_hash: token, type: "magiclink" });
    if (error) ({ error } = await sb.auth.verifyOtp({ token_hash: token, type: "email" }));
    if (error) { setStato("errore"); return; }
    await sb.rpc("segna_accesso");
    router.replace("/area");
    router.refresh();
  }

  if (stato === "gia") {
    return (
      <div className="space-y-4 text-center">
        <p className="text-lg">✅ Sei già dentro.</p>
        <a href="/area" className="block rounded-xl bg-sky-500 px-4 py-4 text-lg font-semibold text-slate-950">Vai al sito</a>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <button disabled={!token || stato === "attesa"} onClick={entra} className="w-full rounded-2xl bg-sky-500 px-4 py-5 text-xl font-bold text-slate-950 disabled:opacity-40">
        {stato === "attesa" ? "Entro…" : "👉 Entra"}
      </button>
      {!token && <p className="text-sm text-rose-400">Link incompleto: riaprilo dalla mail.</p>}
      {stato === "errore" && <p className="text-sm text-rose-400">Questo link è scaduto o già usato. Chiedi a Filippo di mandartene un altro.</p>}
      <div className="rounded-xl bg-slate-800/60 p-4 text-sm text-slate-300">
        <p className="font-semibold">📲 Prima di premere, controlla dove sei:</p>
        <p className="mt-1">se il sito si è aperto <b>dentro l&apos;app Gmail</b> (o un&apos;altra app), tocca <b>⋯</b> / l&apos;icona della bussola e scegli <b>&quot;Apri in Safari&quot;</b> (iPhone) o <b>&quot;Apri in Chrome&quot;</b> (Android), poi premi Entra lì. Così resti collegato e puoi mettere l&apos;icona sulla schermata Home.</p>
      </div>
    </div>
  );
}
