// ==========================================================
// rows.ts: sessions as the server stores them, and back.
// ==========================================================
import type { SessionRecord } from "../history.svelte";

export interface SessionRow {
  id: string;
  started_at: string;
  ended_at: string;
  planned_min: number;
  worked_min: number;
  extra_min: number;
  pauses: number;
  outcome: SessionRecord["outcome"];
}

export function toRow(r: SessionRecord): SessionRow {
  return {
    id: r.id,
    started_at: new Date(r.start).toISOString(),
    ended_at: new Date(r.end).toISOString(),
    planned_min: r.plannedMin,
    worked_min: r.workedMin,
    extra_min: r.extraMin,
    pauses: r.pauses,
    outcome: r.outcome,
  };
}

export function fromRow(row: SessionRow): SessionRecord {
  return {
    id: row.id,
    start: Date.parse(row.started_at),
    end: Date.parse(row.ended_at),
    plannedMin: row.planned_min,
    workedMin: row.worked_min,
    extraMin: row.extra_min,
    pauses: row.pauses,
    outcome: row.outcome,
  };
}
