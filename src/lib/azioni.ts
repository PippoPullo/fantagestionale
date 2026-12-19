"use client";
import { clientBrowser } from "@/lib/supabase-browser";

/** Chiama una funzione del database con la sessione dell'utente. Le regole le controlla il database. */
export async function chiama<T = Record<string, unknown>>(funzione: string, argomenti: Record<string, unknown>) {
  const { data, error } = await clientBrowser().rpc(funzione, argomenti);
  if (error) return { ok: false as const, errore: error.message.replace(/^.*?ERROR:\s*/, "") };
  return { ok: true as const, dati: data as T };
}

/** Avvisa per email le squadre interessate da un'operazione di mercato (se la posta è configurata). */
export function notifica(op: number | undefined) {
  if (!op) return;
  fetch("/api/notifica", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op }) }).catch(() => {});
}
