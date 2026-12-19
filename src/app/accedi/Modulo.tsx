"use client";
import { useState } from "react";

// Si scrive l'email: se è di un allenatore della lega si entra subito; l'admin riceve un link per mail.
export default function Modulo() {
  const [email, setEmail] = useState("");
  const [mail, setMail] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);

  async function entra(e: React.FormEvent) {
    e.preventDefault();
    setAttesa(true); setMsg(null);
    const r = await fetch("/api/accedi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
    const j = await r.json().catch(() => ({}));
    setAttesa(false);
    if (j.entrato) { window.location.href = "/area"; return; }
    if (j.mail) { setMail(true); return; }
    setMsg(j.errore || "Qualcosa non ha funzionato, riprova.");
  }

  const campo = "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-base outline-none focus:border-sky-400";
  const bottone = "w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50";

  return mail ? (
    <div className="space-y-3 rounded-xl bg-slate-800/60 p-4 text-sm">
      <p>🔑 Sei l&apos;admin: per sicurezza ti ho mandato il link per entrare a <b>{email}</b>.</p>
      <p>Aprilo <b>su questo dispositivo</b> e premi &quot;Entra&quot;.</p>
      <button type="button" onClick={() => setMail(false)} className="text-slate-400 underline">Torna indietro</button>
    </div>
  ) : (
    <form onSubmit={entra} className="space-y-3">
      <input type="email" required autoComplete="email" placeholder="la tua email" value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
      <button disabled={attesa} className={bottone}>{attesa ? "Entro…" : "Entra"}</button>
      {msg && <p className="text-sm text-rose-400">{msg}</p>}
      <p className="text-xs text-slate-500">Usa l&apos;email che hai dato a Filippo. Una volta dentro resti collegato su questo dispositivo.</p>
    </form>
  );
}
