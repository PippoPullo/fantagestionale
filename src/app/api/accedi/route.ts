import { NextResponse, type NextRequest } from "next/server";
import { clientAdmin } from "@/lib/admin";
import { clientServer } from "@/lib/sessione";
import { inviaPosta } from "@/lib/posta";

// Accesso con la sola email (scelta di Filippo, 19/12/2026):
// - email di un allenatore invitato → entra subito, la sessione resta salvata sul dispositivo;
// - email dell'admin → per sicurezza gli arriva una mail con il link personale (l'admin può modificare tutto);
// - email non invitata → rifiutata.
export async function POST(request: NextRequest) {
  const admin = clientAdmin();
  if (!admin) return NextResponse.json({ errore: "Accesso non configurato: manca la chiave su Vercel." }, { status: 500 });
  const { email, codice: cod } = (await request.json().catch(() => ({}))) as { email?: string; codice?: string };
  const mail = String(email || "").trim().toLowerCase();
  const { data: invito } = await admin.from("inviti").select("email, ruolo, nome").eq("email", mail).maybeSingle();
  if (!invito) return NextResponse.json({ errore: "Questa email non è tra quelle della lega. Controlla di averla scritta giusta." }, { status: 403 });

  // secondo passo dell'admin: il codice della mail, scritto nel sito (serve all'app sulla schermata Home
  // dell'iPhone, che non condivide l'accesso con Safari: lì il link non basta)
  if (cod) {
    const sb = await clientServer();
    const token = String(cod).replace(/\D/g, "");
    let { error: e } = await sb.auth.verifyOtp({ email: mail, token, type: "email" });
    if (e) ({ error: e } = await sb.auth.verifyOtp({ email: mail, token, type: "magiclink" }));
    if (e) return NextResponse.json({ errore: "Codice sbagliato o scaduto: usa quello dell'ultima mail." }, { status: 400 });
    await sb.rpc("segna_accesso");
    return NextResponse.json({ ok: true, entrato: true });
  }

  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: mail });
  const codice = data?.properties?.hashed_token;
  if (error || !codice) return NextResponse.json({ errore: "Non riesco a farti entrare adesso, riprova tra un minuto." }, { status: 500 });

  if (invito.ruolo === "admin") {
    const link = `${request.nextUrl.origin}/entra#t=${codice}`;
    const otp = data.properties.email_otp;
    await inviaPosta([mail], `🔑 FantaBrucone: codice ${otp}`,
      `Ciao${invito.nome ? " " + invito.nome : ""}, per entrare come admin:\n\n` +
      `• dall'app sulla schermata Home: scrivi questo codice nella pagina Accedi → ${otp}\n` +
      `• dal browser: apri il link e premi "Entra" → ${link}\n\nVale 24 ore e una sola volta.`);
    return NextResponse.json({ ok: true, mail: true });
  }

  // allenatore: la sessione si crea qui, sul server, e resta nei cookie del dispositivo (fino a 400 giorni)
  const sb = await clientServer();
  let { error: e2 } = await sb.auth.verifyOtp({ token_hash: codice, type: "magiclink" });
  if (e2) ({ error: e2 } = await sb.auth.verifyOtp({ token_hash: codice, type: "email" }));
  if (e2) return NextResponse.json({ errore: "Non riesco a farti entrare adesso, riprova tra un minuto." }, { status: 500 });
  await sb.rpc("segna_accesso");
  return NextResponse.json({ ok: true, entrato: true });
}
