import ExcelJS from "exceljs";
import { leggi } from "@/lib/db";
import { classifica, contratti, squadre } from "@/lib/dati";
import type { Movimento, Operazione } from "@/lib/tipi";

// Esporta tutti i dati della lega in un file Excel (vale anche come copia di sicurezza).
export async function GET() {
  const [sq, ctt, cl, mov, ops] = await Promise.all([
    squadre(), contratti(), classifica(),
    leggi<Movimento>("movimenti", { order: [["creato_il"]] }),
    leggi<Operazione>("operazioni", { order: [["creato_il"]] }),
  ]);
  const nome = Object.fromEntries(sq.map((s) => [s.id, s.nome]));
  const wb = new ExcelJS.Workbook();
  wb.creator = "FantaBrucone";
  const foglio = (titolo: string, colonne: { header: string; key: string; width?: number }[], righe: Record<string, unknown>[]) => {
    const ws = wb.addWorksheet(titolo);
    ws.columns = colonne.map((c) => ({ width: 14, ...c }));
    ws.addRows(righe);
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: "frozen", ySplit: 1 }];
  };
  foglio("Squadre", [
    { header: "Squadra", key: "nome", width: 24 }, { header: "Cassa", key: "cassa" }, { header: "Monte ingaggi", key: "monte_ingaggi" },
    { header: "Anni contratto", key: "anni_contratto" }, { header: "Giocatori", key: "giocatori" }, { header: "Stadio", key: "stadio_livello" },
  ], sq as unknown as Record<string, unknown>[]);
  foglio("Classifica", [
    { header: "Squadra", key: "nome", width: 24 }, { header: "Punti", key: "punti" }, { header: "G", key: "g" },
    { header: "V", key: "v" }, { header: "N", key: "n" }, { header: "P", key: "p" }, { header: "GF", key: "gf" }, { header: "GS", key: "gs" },
    { header: "DR", key: "dr" }, { header: "Fanta totali", key: "fanta_totali" }, { header: "Penalità", key: "penalita" },
  ], cl as unknown as Record<string, unknown>[]);
  foglio("Rose", [
    { header: "Squadra", key: "squadra", width: 22 }, { header: "Giocatore", key: "nome", width: 22 }, { header: "Ruoli", key: "ruoli" },
    { header: "Squadra A", key: "squadra_a" }, { header: "Quotazione", key: "quotazione" }, { header: "Stipendio", key: "stipendio" },
    { header: "Anni residui", key: "anni_residui" }, { header: "Scadenza (30/6)", key: "scadenza" }, { header: "Prezzo acquisto", key: "prezzo_acquisto" },
    { header: "Rinnovo anni", key: "rinnovo_anni" }, { header: "Rinnovo stipendio", key: "rinnovo_stipendio" }, { header: "In prestito a", key: "prestito" },
  ], ctt.map((c) => ({ ...c, squadra: nome[c.squadra_id], scadenza: c.stagione_fine + 1, prestito: c.in_prestito_a ? nome[c.in_prestito_a] : "" }))
    .sort((a, b) => String(a.squadra).localeCompare(String(b.squadra))) as unknown as Record<string, unknown>[]);
  foglio("Movimenti", [
    { header: "Data", key: "data", width: 18 }, { header: "Squadra", key: "squadra", width: 22 }, { header: "Importo", key: "importo" },
    { header: "Tipo", key: "tipo" }, { header: "Descrizione", key: "descrizione", width: 60 },
  ], mov.map((m) => ({ ...m, data: new Date(m.creato_il), squadra: nome[m.squadra_id] })) as unknown as Record<string, unknown>[]);
  foglio("Operazioni", [
    { header: "Data", key: "data", width: 18 }, { header: "Tipo", key: "tipo" }, { header: "Stato", key: "stato" },
    { header: "Da", key: "da", width: 22 }, { header: "A", key: "a", width: 22 }, { header: "Dettagli", key: "dettagli", width: 80 },
  ], ops.map((o) => ({ ...o, data: new Date(o.creato_il), da: nome[o.da_squadra_id ?? 0] ?? "", a: nome[o.a_squadra_id ?? 0] ?? "", dettagli: JSON.stringify(o.dettagli) })) as unknown as Record<string, unknown>[]);

  const buf = await wb.xlsx.writeBuffer();
  const oggi = new Date().toISOString().slice(0, 10);
  return new Response(buf as ArrayBuffer, {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="FantaBrucone_${oggi}.xlsx"`,
    },
  });
}
