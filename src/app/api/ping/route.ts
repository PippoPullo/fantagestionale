import { supabase } from "@/lib/supabase";
import { clientAdmin } from "@/lib/admin";

// Chiamata ogni giorno da Vercel (vedi vercel.json):
// 1) tiene sveglio il progetto Supabase gratuito;
// 2) esegue le scadenze del calendario economico arrivate a data (tranche, prima rata stipendi). Ognuna una sola volta.
export async function GET() {
  const { count, error } = await supabase.from("squadre").select("id", { count: "exact", head: true });
  let scadenze: unknown = "chiave admin mancante";
  const admin = clientAdmin();
  if (admin) {
    const r = await admin.rpc("esegui_scadenze_dovute");
    scadenze = r.error ? `errore: ${r.error.message}` : r.data;
  }
  return Response.json({ ok: !error, squadre: count ?? 0, scadenze, quando: new Date().toISOString() });
}
