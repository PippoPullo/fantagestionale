import "server-only";
import { leggi } from "@/lib/db";
import { ordinaClassifica } from "@/lib/calcoli";
import type { Contratto, Giocatore, Movimento, Partita, Regola, RigaClassifica, Squadra, Stagione, Under21 } from "@/lib/tipi";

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
