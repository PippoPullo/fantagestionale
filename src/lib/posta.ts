import "server-only";
import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";

// Email di notifica del sito. Partono dalla casella Gmail di Filippo (decisione del 19/12/2026) e subito dopo
// il sito sposta la copia da "Posta inviata" al Cestino, così la sua casella resta pulita.
// Su Vercel servono due variabili segrete: POSTA_UTENTE (l'indirizzo Gmail) e POSTA_PASSWORD
// (la "password per le app" di Google, 16 lettere). Senza, le notifiche semplicemente non partono.
export const postaAttiva = () => !!(process.env.POSTA_UTENTE && process.env.POSTA_PASSWORD);

const auth = () => ({ user: process.env.POSTA_UTENTE!, pass: process.env.POSTA_PASSWORD! });

/** Sposta nel Cestino la copia del messaggio salvata da Gmail in "Posta inviata". Non blocca mai l'invio. */
async function togliDaInviata(messageId: string) {
  const imap = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: auth(), logger: false });
  try {
    await imap.connect();
    const cartelle = await imap.list();
    const inviata = cartelle.find((c) => c.specialUse === "\\Sent")?.path;
    const cestino = cartelle.find((c) => c.specialUse === "\\Trash")?.path;
    if (!inviata || !cestino) return;
    const lock = await imap.getMailboxLock(inviata);
    try {
      for (let tentativo = 0; tentativo < 5; tentativo++) {
        const uid = await imap.search({ header: { "message-id": messageId } }, { uid: true });
        if (uid && uid.length) { await imap.messageMove(uid, cestino, { uid: true }); return; }
        await new Promise((r) => setTimeout(r, 1500));   // Gmail a volte la salva con un attimo di ritardo
      }
    } finally {
      lock.release();
    }
  } catch (e) {
    console.error("pulizia posta inviata:", e);
  } finally {
    await imap.logout().catch(() => {});
  }
}

export async function inviaPosta(a: string[], oggetto: string, testo: string, tieniCopia = false): Promise<boolean> {
  if (!postaAttiva() || !a.length) return false;
  const t = nodemailer.createTransport({ service: "gmail", auth: auth() });
  const info = await t.sendMail({
    from: `"FantaBrucone" <${process.env.POSTA_UTENTE}>`,
    bcc: a,                                   // destinatari nascosti tra loro
    subject: oggetto,
    text: `${testo}\n\n— FantaBrucone · https://fantagestionale.vercel.app/mercato\n(Mail automatica del sito: non serve rispondere.)`,
  });
  if (info.messageId && !tieniCopia) await togliDaInviata(info.messageId);
  return true;
}
