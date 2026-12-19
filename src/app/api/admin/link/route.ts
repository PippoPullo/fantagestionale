import { NextResponse, type NextRequest } from "next/server";
import { utenteCorrente } from "@/lib/sessione";
import { clientAdmin } from "@/lib/admin";
import { inviaPosta, postaAttiva } from "@/lib/posta";

// Genera il link d'accesso personale di un invitato. Solo l'admin collegato può chiamarlo.
export async function POST(request: NextRequest) {
  const { profilo } = await utenteCorrente();
  if (profilo?.ruolo !== "admin") return NextResponse.json({ errore: "Solo l'admin" }, { status: 403 });
  const admin = clientAdmin();
  if (!admin) return NextResponse.json({ errore: "Manca la chiave SUPABASE_SERVICE_ROLE_KEY su Vercel" }, { status: 500 });

  const { email, invia } = (await request.json().catch(() => ({}))) as { email?: string; invia?: boolean };
  const mail = String(email || "").trim().toLowerCase();
  const { data: invito } = await admin.from("inviti").select("email, nome").eq("email", mail).maybeSingle();
  if (!invito) return NextResponse.json({ errore: "Email non tra gli invitati" }, { status: 400 });

  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: mail,
    options: { redirectTo: `${request.nextUrl.origin}/auth/conferma` },
  });
  const codice = data?.properties?.hashed_token;
  if (error || !codice) return NextResponse.json({ errore: error?.message || "Link non generato" }, { status: 500 });
  // il codice va dopo "#": non arriva a nessun server e si usa solo premendo "Entra"
  const link = `${request.nextUrl.origin}/entra#t=${codice}`;
  if (invia) {
    // l'admin ha premuto "Manda il link" per questa persona: la mail parte dalla Gmail di Filippo
    if (!postaAttiva()) return NextResponse.json({ errore: "Posta non configurata su Vercel" }, { status: 500 });
    await inviaPosta([mail], "🔑 FantaBrucone: il tuo link per rientrare (da Filippo)",
      `Ciao${invito.nome ? " " + invito.nome : ""}, ecco il link per rientrare nell'app del Fanta a Contratti:\n${link}\n\n` +
      `Aprilo e premi "Entra". Vale 24 ore e una sola volta.\n\n` +
      `Più semplice ancora: vai su ${request.nextUrl.origin}/accedi, scrivi la tua email e premi Entra.\n\nFilippo`);
    return NextResponse.json({ ok: true, inviata: true, link });
  }
  return NextResponse.json({ link });
}
