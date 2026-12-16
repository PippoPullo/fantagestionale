// Regole di calcolo del regolamento (vedi DECISIONI.md)

export function gol(punti: number | null): number {
  if (punti === null || punti < 66) return 0; // sez. 10: primo gol a 66
  return Math.floor((punti - 66) / 4) + 1; //     poi ogni 4 punti
}

export function luxuryTax(monte: number, cap: number, pct = 50, minimo = 10): number {
  const ecc = monte - cap;
  if (ecc <= 0) return 0;
  return Math.max(minimo, Math.ceil((ecc * pct) / 100 - 1e-9)); // sez. 4: 50% per eccesso, minimo 10
}

export function bonusFirma(stipendio: number): number {
  // sez. 7: 10% all'intero più vicino, 0,5 per difetto, minimo 1
  const resto = stipendio % 10;
  const base = Math.floor(stipendio / 10);
  return Math.max(1, resto > 5 ? base + 1 : base);
}

const ORDINE_RUOLI: Record<string, number> = { POR: 0, DS: 1, DC: 1, DD: 1, B: 1, E: 2, M: 2, C: 2, W: 3, T: 3, A: 4, PC: 4 };

export function ordineRuolo(ruoli: string): number {
  const primo = (ruoli || "").split("/")[0].trim().toUpperCase();
  return ORDINE_RUOLI[primo] ?? 9;
}

export function coloreRuolo(ruoli: string): string {
  const o = ordineRuolo(ruoli);
  return ["bg-amber-500", "bg-emerald-600", "bg-sky-600", "bg-violet-600", "bg-rose-600"][o] ?? "bg-slate-600";
}

export const STADI: Record<string, string> = {
  Nessuno: "nessuno stadio",
  Piccolo: "15.000 posti · +0,5 in casa",
  Medio: "35.000 posti · +1 in casa",
  Grande: "75.000 posti · +1,5 in casa",
};

// Sez. 10: criteri della Serie A prima degli spareggi.
// A parità di punti: punti negli scontri diretti, differenza reti negli scontri diretti,
// differenza reti generale, gol fatti, punteggio fanta totale.
type RigaCl = { squadra_id: number; punti: number; dr: number; gf: number; fanta_totali: number };
type PartitaCl = { casa_id: number; ospite_id: number; punti_casa: number | null; punti_ospite: number | null };

export function ordinaClassifica<T extends RigaCl>(righe: T[], partite: PartitaCl[]): T[] {
  const giocate = partite.filter((p) => p.punti_casa !== null);
  const gruppi = new Map<number, T[]>();
  for (const r of righe) gruppi.set(r.punti, [...(gruppi.get(r.punti) ?? []), r]);
  const out: T[] = [];
  for (const punti of [...gruppi.keys()].sort((a, b) => b - a)) {
    const g = gruppi.get(punti)!;
    const ids = new Set(g.map((r) => r.squadra_id));
    const h2h = new Map<number, { pt: number; dr: number }>();
    for (const p of giocate) {
      if (!ids.has(p.casa_id) || !ids.has(p.ospite_id)) continue;
      const gc = gol(p.punti_casa), go = gol(p.punti_ospite);
      const c = h2h.get(p.casa_id) ?? { pt: 0, dr: 0 }, o = h2h.get(p.ospite_id) ?? { pt: 0, dr: 0 };
      c.pt += gc > go ? 3 : gc === go ? 1 : 0; o.pt += go > gc ? 3 : gc === go ? 1 : 0;
      c.dr += gc - go; o.dr += go - gc;
      h2h.set(p.casa_id, c); h2h.set(p.ospite_id, o);
    }
    const k = (r: T) => h2h.get(r.squadra_id) ?? { pt: 0, dr: 0 };
    g.sort((a, b) => k(b).pt - k(a).pt || k(b).dr - k(a).dr || b.dr - a.dr || b.gf - a.gf || Number(b.fanta_totali) - Number(a.fanta_totali));
    out.push(...g);
  }
  return out;
}
