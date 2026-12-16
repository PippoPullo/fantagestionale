"use client";
import { createBrowserClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Client con sessione nei cookie (letta anche dal server). */
export const clientBrowser = () => createBrowserClient(URL_, KEY);

/** Solo per chiedere il link: flusso "implicito", così il link funziona anche se lo apri
 *  in un altro browser (es. dall'app Gmail sul telefono). */
export const clientInvioLink = () =>
  createClient(URL_, KEY, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
