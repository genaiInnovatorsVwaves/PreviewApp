import type { Blueprint } from "../../blueprints/blueprint";

/** Hand-written records for a blueprint's supporting record types: entity name → rows (values in field order, then the status). */
export type SampleRows = Record<string, string[][]>;

/** Gives every record type that has no hand-written records the ones written for it here. */
export function withSampleRows(bp: Blueprint, rows: SampleRows): Blueprint {
  return { ...bp, entities: bp.entities.map((e) => (e.rows?.length || !rows[e.name] ? e : { ...e, rows: rows[e.name] })) };
}
