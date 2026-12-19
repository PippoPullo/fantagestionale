import "server-only";
import nodemailer from "nodemailer";

// Email di notifica, inviate da una casella Gmail dedicata al sito (non da quella di Filippo).
// Su Vercel servono due variabili segrete: POSTA_UTENTE (l'indirizzo Gmail) e POSTA_PASSWORD
// (la "password per le app" di Google, 16 lettere). Senza, le notifiche semplicemente non partono.
export const postaAttiva = () => !!(process.env.POSTA_UTENTE && process.env.POSTA_PASSWORD);

export async function inviaPosta(a: string[], oggetto: string, testo: string): Promise<boolean> {
  if (!postaAttiva() || !a.length) return false;
  const t = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.POSTA_UTENTE, pass: process.env.POSTA_PASSWORD },
  });
  await t.sendMail({
    from: `"FantaBrucone" <${process.env.POSTA_UTENTE}>`,
    bcc: a,                                   // destinatari nascosti tra loro
    subject: oggetto,
    text: `${testo}\n\n— FantaBrucone · https://fantagestionale.vercel.app/mercato\n(Mail automatica del sito: non serve rispondere.)`,
  });
  return true;
}
