import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Client con la chiave service_role: SOLO lato server, mai nel browser.
 *  La chiave sta nelle variabili d'ambiente segrete di Vercel (SUPABASE_SERVICE_ROLE_KEY). */
export function clientAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
