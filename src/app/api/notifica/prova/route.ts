import { NextResponse } from "next/server";
import { utenteCorrente } from "@/lib/sessione";
import { inviaPosta, postaAttiva } from "@/lib/posta";

// Prova delle notifiche: manda una mail solo all'admin che la chiede.
export async function POST() {
  const { email, profilo } = await utenteCorrente();
  if (profilo?.ruolo !== "admin" || !email) return NextResponse.json({ ok: false, errore: "Solo l'admin" }, { status: 403 });
  if (!postaAttiva()) return NextResponse.json({ ok: false, errore: "Mancano POSTA_UTENTE e POSTA_PASSWORD su Vercel" });
  try {
    await inviaPosta([email], "📬 Prova notifiche FantaBrucone", "Se leggi questa mail, le notifiche del sito funzionano.");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, errore: String(e) });
  }
}
