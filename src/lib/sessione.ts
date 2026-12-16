import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export async function clientServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try { lista.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* chiamato da una pagina: ci pensa proxy.ts */ }
      },
    },
  });
}

export type Profilo = { user_id: string; squadra_id: number | null; ruolo: "allenatore" | "admin"; nome: string | null; email: string | null };

/** Utente collegato e suo profilo (null se visitatore). */
export async function utenteCorrente() {
  if (process.env.LOCAL_PG) return { email: null as string | null, profilo: null as Profilo | null };
  const sb = await clientServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { email: null, profilo: null };
  const { data: p } = await sb.from("profili").select("*").eq("user_id", data.user.id).maybeSingle();
  return { email: data.user.email ?? null, profilo: (p as Profilo) ?? null };
}
