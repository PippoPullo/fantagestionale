"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { clientBrowser, clientInvioLink } from "@/lib/supabase-browser";

export default function Modulo() {
  const [email, setEmail] = useState("");
  const [codice, setCodice] = useState("");
  const [fase, setFase] = useState<"email" | "codice">("email");
  const [msg, setMsg] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);
  const router = useRouter();

  async function invia(e: React.FormEvent) {
    e.preventDefault();
    setAttesa(true); setMsg(null);
    const { error } = await clientInvioLink().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${location.origin}/auth/conferma` },
    });
    setAttesa(false);
    if (error) setMsg(error.message.includes("rate") ? "Troppe richieste: riprova tra qualche minuto." : `Errore: ${error.message}`);
    else setFase("codice");
  }

  async function verifica(e: React.FormEvent) {
    e.preventDefault();
    setAttesa(true); setMsg(null);
    const { error } = await clientBrowser().auth.verifyOtp({ email: email.trim(), token: codice.trim(), type: "email" });
    setAttesa(false);
    if (error) setMsg("Codice non valido o scaduto.");
    else { router.push("/area"); router.refresh(); }
  }

  const campo = "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-base outline-none focus:border-sky-400";
  const bottone = "w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50";

  return fase === "email" ? (
    <form onSubmit={invia} className="space-y-3">
      <input type="email" required autoComplete="email" placeholder="la tua email" value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
      <button disabled={attesa} className={bottone}>{attesa ? "Invio…" : "Mandami il link"}</button>
      {msg && <p className="text-sm text-rose-400">{msg}</p>}
    </form>
  ) : (
    <form onSubmit={verifica} className="space-y-3">
      <p className="text-sm text-slate-300">Ti ho mandato una mail a <b>{email}</b>. Tocca il link nella mail <b>oppure</b> scrivi qui il codice che contiene.</p>
      <input inputMode="numeric" autoComplete="one-time-code" placeholder="codice" value={codice} onChange={(e) => setCodice(e.target.value)} className={`${campo} text-center tracking-[0.4em]`} />
      <button disabled={attesa || codice.length < 6} className={bottone}>{attesa ? "Verifico…" : "Entra"}</button>
      {msg && <p className="text-sm text-rose-400">{msg}</p>}
      <button type="button" onClick={() => setFase("email")} className="w-full text-sm text-slate-400">← cambia email</button>
    </form>
  );
}
