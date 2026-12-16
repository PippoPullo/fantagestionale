"use client";
import { useState } from "react";
import { clientInvioLink } from "@/lib/supabase-browser";

export default function Modulo() {
  const [email, setEmail] = useState("");
  const [inviata, setInviata] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);

  async function invia(e: React.FormEvent) {
    e.preventDefault();
    setAttesa(true); setMsg(null);
    const { error } = await clientInvioLink().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${location.origin}/auth/conferma` },
    });
    setAttesa(false);
    if (error) setMsg(error.message.includes("rate") ? "Troppe richieste: riprova tra qualche minuto." : `Errore: ${error.message}`);
    else setInviata(true);
  }

  const campo = "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-base outline-none focus:border-sky-400";
  const bottone = "w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50";

  return inviata ? (
    <div className="space-y-3 rounded-xl bg-slate-800/60 p-4 text-sm">
      <p>📧 Ti ho mandato una mail a <b>{email}</b> (mittente Supabase: guarda anche nello spam).</p>
      <p><b>Tocca il link nella mail</b>: entri subito, anche se la apri da un altro dispositivo. Il link vale una sola volta e scade dopo un&apos;ora.</p>
      <button type="button" onClick={() => setInviata(false)} className="text-slate-400 underline">Non è arrivata? Riprova</button>
    </div>
  ) : (
    <form onSubmit={invia} className="space-y-3">
      <input type="email" required autoComplete="email" placeholder="la tua email" value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
      <button disabled={attesa} className={bottone}>{attesa ? "Invio…" : "Mandami il link"}</button>
      {msg && <p className="text-sm text-rose-400">{msg}</p>}
    </form>
  );
}
