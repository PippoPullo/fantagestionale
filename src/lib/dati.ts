import "server-only";
import { funzione, leggi } from "@/lib/db";
import { ordinaClassifica } from "@/lib/calcoli";
import type { Operazione, Contratto, ContrattoStorico, Giocatore, PuntoFvm, QuotazioneGiornata, PuntoQuotazione, Statistica, Movimento, Partita, Regola, RigaClassifica, Squadra, Stagione, Under21 } from "@/lib/tipi";

export async function stagioneAttiva() {
  const s = await leggi<Stagione>("stagioni", { eq: { attiva: true } });
  return s[0];
}

export async function regole() {
  const r = await leggi<Regola>("regole");
  return Object.fromEntries(r.map((x) => [x.chiave, x.valore])) as Record<string, number>;
}

export const squadre = () => leggi<Squadra>("v_squadre", { order: [["nome"]] });

export async function classifica() {
  const [c, p] = await Promise.all([leggi<RigaClassifica>("v_classifica"), partite()]);
  return ordinaClassifica(c, p);
}

export async function partite() {
  const s = await stagioneAttiva();
  return leggi<Partita>("partite", { eq: { stagione_id: s.id }, order: [["giornata"], ["id"]] });
}

export const contratti = (squadraId?: number) =>
  leggi<Contratto>("v_contratti", squadraId ? { eq: { squadra_id: squadraId } } : {});

export const giocatori = () => leggi<Giocatore>("giocatori", { order: [["nome"]] });

export const movimenti = (squadraId: number) =>
  leggi<Movimento>("movimenti", { eq: { squadra_id: squadraId }, order: [["creato_il", false]], limit: 30 });

export const under21 = (squadraId?: number) =>
  leggi<Under21>("under21", { eq: squadraId ? { squadra_id: squadraId, stato: "attivo" } : { stato: "attivo" } });

export async function giocatore(id: number) {
  const g = await leggi<Giocatore>("giocatori", { eq: { id } });
  return g[0];
}
export const statistiche = (id: number) => leggi<Statistica>("statistiche", { eq: { giocatore_id: id }, order: [["stagione_id", false]] });
export const storicoQuotazioni = (id: number) => leggi<PuntoQuotazione>("quotazioni_storico", { eq: { giocatore_id: id }, order: [["data"]] });
export const contrattiGiocatore = (id: number) => leggi<ContrattoStorico>("contratti", { eq: { giocatore_id: id }, order: [["creato_il", false]] });
export const contrattoAttivo = async (id: number) => (await leggi<Contratto>("v_contratti", { eq: { giocatore_id: id } }))[0];
export const under21Giocatore = (id: number) => leggi<Under21>("under21", { eq: { giocatore_id: id } });
export const storicoFvm = (id: number) => leggi<PuntoFvm>("fvm_storico", { eq: { giocatore_id: id }, order: [["data"]] });
export const quotazioniGiornata = (id: number) => leggi<QuotazioneGiornata>("quotazioni_giornata", { eq: { giocatore_id: id }, order: [["giornata"]] });
export const operazioni = (limit = 80) => leggi<Operazione>("operazioni", { order: [["creato_il", false]], limit });

export const cassaGiorno = (squadraId: number) =>
  leggi<{ squadra_id: number; giorno: string; cassa: number }>("v_cassa_giorno", { eq: { squadra_id: squadraId }, order: [["giorno"]] });

export const presidenti = () => funzione<{ squadra_id: number; nomi: string }>("presidenti");
