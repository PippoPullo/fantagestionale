import { supabase } from "@/lib/supabase";

// Chiamata ogni giorno da Vercel (vedi vercel.json) per non far mettere in pausa il progetto Supabase gratuito.
export async function GET() {
  const { count, error } = await supabase.from("teams").select("id", { count: "exact", head: true });
  return Response.json({ ok: !error, squadre: count ?? 0, quando: new Date().toISOString() });
}
