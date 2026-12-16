import { NextResponse, type NextRequest } from "next/server";
import { utenteCorrente } from "@/lib/sessione";
import { clientAdmin } from "@/lib/admin";

// Genera il link d'accesso personale di un invitato. Solo l'admin collegato può chiamarlo.
export async function POST(request: NextRequest) {
  const { profilo } = await utenteCorrente();
  if (profilo?.ruolo !== "admin") return NextResponse.json({ errore: "Solo l'admin" }, { status: 403 });
  const admin = clientAdmin();
  if (!admin) return NextResponse.json({ errore: "Manca la chiave SUPABASE_SERVICE_ROLE_KEY su Vercel" }, { status: 500 });

  const { email } = (await request.json().catch(() => ({}))) as { email?: string };
  const mail = String(email || "").trim().toLowerCase();
  const { data: invito } = await admin.from("inviti").select("email").eq("email", mail).maybeSingle();
  if (!invito) return NextResponse.json({ errore: "Email non tra gli invitati" }, { status: 400 });

  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: mail,
    options: { redirectTo: `${request.nextUrl.origin}/auth/conferma` },
  });
  const codice = data?.properties?.hashed_token;
  if (error || !codice) return NextResponse.json({ errore: error?.message || "Link non generato" }, { status: 500 });
  // il codice va dopo "#": non arriva a nessun server e si usa solo premendo "Entra"
  return NextResponse.json({ link: `${request.nextUrl.origin}/entra#t=${codice}` });
}
