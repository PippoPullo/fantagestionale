"use client";
import { useState } from "react";

type Riga = { email: string; nome: string | null; squadra: string; entrato: boolean };

const OGGETTO = "Fanta a Contratti: il tuo link personale per entrare nella nuova app (da Filippo)";
const testo = (nome: string | null, link: string) =>
  `Ciao${nome ? " " + nome : ""}, scusa la mail: ho ricreato l'app del Fanta a Contratti.\n\n` +
  `Apri questo link e premi \"Entra\": rimani loggato per un anno, senza dover rimettere la password:\n${link}\n\n` +
  `Il link è personale, non girarlo a nessuno, e vale 24 ore: se scade chiedimene un altro.\n\n` +
  `Ti consiglio di aggiungere il collegamento sullo sfondo del telefono, così ce l'hai tipo l'app del Bruco:\n` +
  `- iPhone (Safari): tasto Condividi → Aggiungi alla schermata Home\n` +
  `- Android (Chrome): menu ⋮ → Aggiungi a schermata Home\n` +
  `Se il link si apre dentro l'app Gmail, prima di premere Entra scegli \"Apri in Safari\" (iPhone) o \"Apri in Chrome\" (Android).\n\nFilippo`;

export default function Inviti({ righe }: { righe: Riga[] }) {
  const [stato, setStato] = useState<Record<string, string>>({});
  const [link, setLink] = useState<Record<string, string>>({});

  async function genera(r: Riga) {
    setStato((s) => ({ ...s, [r.email]: "Genero…" }));
    const res = await fetch("/api/admin/link", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: r.email }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.link) { setStato((s) => ({ ...s, [r.email]: j.errore || "Errore" })); return; }
    setLink((l) => ({ ...l, [r.email]: j.link }));
    setStato((s) => ({ ...s, [r.email]: "" }));
    window.location.href = `mailto:${r.email}?subject=${encodeURIComponent(OGGETTO)}&body=${encodeURIComponent(testo(r.nome, j.link))}`;
  }

  return (
    <ul className="divide-y divide-slate-800 text-sm">
      {righe.map((r) => (
        <li key={r.email} className="flex flex-wrap items-center gap-2 py-2">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{r.nome || r.email} <span className="text-xs text-slate-400">· {r.squadra}</span></div>
            <div className="truncate text-xs text-slate-500">{r.email} {r.entrato ? "· ✅ già entrato" : ""}</div>
          </div>
          <button onClick={() => genera(r)} className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950">✉️ Prepara mail</button>
          {link[r.email] && (
            <button onClick={() => navigator.clipboard.writeText(link[r.email])} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs">Copia link</button>
          )}
          {stato[r.email] && <span className="w-full text-xs text-amber-300">{stato[r.email]}</span>}
        </li>
      ))}
    </ul>
  );
}
