import "server-only";
import { connection } from "next/server";
import { supabase } from "@/lib/supabase";

// Lettura dal database. In produzione usa Supabase; in locale (variabile LOCAL_PG) un Postgres di prova.
type Ordine = [colonna: string, crescente?: boolean];
type Opzioni = { eq?: Record<string, string | number | boolean>; order?: Ordine[]; limit?: number; isNull?: string[]; notNull?: string[] };

export async function leggi<T>(tabella: string, opz: Opzioni = {}): Promise<T[]> {
  await connection();
  if (process.env.LOCAL_PG) return leggiLocale<T>(tabella, opz);
  let q = supabase.from(tabella).select("*");
  for (const [k, v] of Object.entries(opz.eq ?? {})) q = q.eq(k, v);
  for (const k of opz.isNull ?? []) q = q.is(k, null);
  for (const k of opz.notNull ?? []) q = q.not(k, "is", null);
  for (const [k, asc] of opz.order ?? []) q = q.order(k, { ascending: asc ?? true });
  if (opz.limit) q = q.limit(opz.limit);
  const { data, error } = await q;
  if (error) throw new Error(`Errore leggendo ${tabella}: ${error.message}`);
  return (data ?? []) as T[];
}

async function leggiLocale<T>(tabella: string, opz: Opzioni): Promise<T[]> {
  const { Pool } = await import("pg");
  const g = globalThis as unknown as { __pool?: InstanceType<typeof Pool> };
  g.__pool ??= new Pool({ connectionString: process.env.LOCAL_PG });
  const where: string[] = [];
  const vals: unknown[] = [];
  for (const [k, v] of Object.entries(opz.eq ?? {})) { vals.push(v); where.push(`"${k}" = $${vals.length}`); }
  for (const k of opz.isNull ?? []) where.push(`"${k}" is null`);
  for (const k of opz.notNull ?? []) where.push(`"${k}" is not null`);
  const order = (opz.order ?? []).map(([k, asc]) => `"${k}" ${asc === false ? "desc" : "asc"}`).join(", ");
  const sql = `select * from "${tabella}"${where.length ? " where " + where.join(" and ") : ""}${order ? " order by " + order : ""}${opz.limit ? " limit " + opz.limit : ""}`;
  const res = await g.__pool.query(sql, vals);
  // numeric → number, come fa Supabase
  return res.rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) && k !== "nome" ? Number(v) : v]))) as T[];
}

/** Funzione del database senza parametri (es. presidenti()). */
export async function funzione<T>(nome: string): Promise<T[]> {
  await connection();
  if (process.env.LOCAL_PG) {
    const { Pool } = await import("pg");
    const g = globalThis as unknown as { __pool?: InstanceType<typeof Pool> };
    g.__pool ??= new Pool({ connectionString: process.env.LOCAL_PG });
    return (await g.__pool.query(`select * from ${nome.replace(/[^a-z_]/g, "")}()`)).rows as T[];
  }
  const { data, error } = await supabase.rpc(nome);
  if (error) throw new Error(`Errore in ${nome}: ${error.message}`);
  return (data ?? []) as T[];
}
