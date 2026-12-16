import { createClient } from "@supabase/supabase-js";

// Chiave "anon": è pubblica per natura (finisce nel browser). I permessi veri li fa il database (Row Level Security).
// La chiave service_role NON va mai messa qui né su GitHub.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(url, anonKey, { auth: { persistSession: false } });
