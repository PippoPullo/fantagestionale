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

export function penaleSvincolo(stipendio: number, anni: number, pct = 10): number {
  // D7: pct% dello stipendio per ogni anno residuo, arrotondata come il bonus alla firma, minimo 1
  if (anni <= 0) return 0;
  const num = stipendio * anni * pct;
  const q = Math.floor(num / 100), r = num % 100;
  return Math.max(1, r > 50 ? q + 1 : q);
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

// Ordine a parità di punti: come Leghe Fantacalcio (decisione D29 del 16/12/2026):
// differenza reti, gol fatti, punteggio fanta totale.
type RigaCl = { squadra_id: number; punti: number; dr: number; gf: number; fanta_totali: number };

export function ordinaClassifica<T extends RigaCl>(righe: T[], _partite?: unknown): T[] {
  void _partite;
  return [...righe].sort((a, b) => b.punti - a.punti || b.dr - a.dr || b.gf - a.gf || Number(b.fanta_totali) - Number(a.fanta_totali));
}
