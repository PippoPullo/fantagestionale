"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { clientBrowser } from "@/lib/supabase-browser";

export default function Conferma() {
  const router = useRouter();
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    (async () => {
      const sb = clientBrowser();
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const query = new URLSearchParams(window.location.search);
      let ok = false;
      if (hash.get("access_token") && hash.get("refresh_token")) {
        ok = !(await sb.auth.setSession({ access_token: hash.get("access_token")!, refresh_token: hash.get("refresh_token")! })).error;
      } else if (query.get("code")) {
        ok = !(await sb.auth.exchangeCodeForSession(query.get("code")!)).error;
      } else if (query.get("token_hash") && query.get("type")) {
        ok = !(await sb.auth.verifyOtp({ token_hash: query.get("token_hash")!, type: query.get("type") as EmailOtpType })).error;
      } else {
        ok = !!(await sb.auth.getSession()).data.session;
      }
      if (ok) { await sb.rpc("segna_accesso"); router.replace("/area"); router.refresh(); } else setErrore(true);
    })();
  }, [router]);

  return errore ? (
    <p className="rounded-xl bg-rose-950 px-4 py-3 text-sm text-rose-300">
      Il link non è valido o è scaduto. <a className="underline" href="/accedi">Richiedine uno nuovo</a>.
    </p>
  ) : (
    <p className="text-slate-400">Accesso in corso…</p>
  );
}
