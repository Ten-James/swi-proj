/**
 * Independent persisted-state oracle for C08/C09 test cases.
 *
 * Reads committed rows with plain SQL over the test process's own database
 * connection (the application server runs in a different process), so a passing
 * check never depends on the application's response or on its domain code.
 * The overlap condition is written out here again on purpose instead of calling
 * `reservation-policy.ts`: the oracle must not share the implementation under test.
 */
import { prisma } from "../../src/lib/prisma";

export interface StoredReservation {
  id: string;
  agentId: string;
  status: string;
  startTime: Date;
  endTime: Date;
  note: string | null;
}

interface RawRow {
  id: string;
  agentId: string;
  status: string;
  startTime: Date | string;
  endTime: Date | string;
  note: string | null;
}

function toStored(row: RawRow): StoredReservation {
  return {
    id: row.id,
    agentId: row.agentId,
    status: row.status,
    startTime: new Date(row.startTime),
    endTime: new Date(row.endTime),
    note: row.note,
  };
}

export async function readReservation(id: string): Promise<StoredReservation | null> {
  const rows = await prisma.$queryRaw<RawRow[]>`
    SELECT id, agentId, status, startTime, endTime, note FROM Reservation WHERE id = ${id}`;
  return rows[0] ? toStored(rows[0]) : null;
}

export async function readAgentReservations(agentId: string): Promise<StoredReservation[]> {
  const rows = await prisma.$queryRaw<RawRow[]>`
    SELECT id, agentId, status, startTime, endTime, note FROM Reservation
    WHERE agentId = ${agentId} ORDER BY startTime`;
  return rows.map(toStored);
}

export interface StoredAgent {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  isActive: boolean;
  requiresApproval: boolean;
}

/** v0.4 (UC5): committed Agent row; SQLite stores booleans as 0/1. */
export async function readAgentByName(name: string): Promise<StoredAgent | null> {
  const rows = await prisma.$queryRaw<Array<Omit<StoredAgent, "isActive" | "requiresApproval"> & { isActive: number | boolean; requiresApproval: number | boolean }>>`
    SELECT id, name, description, capacity, isActive, requiresApproval FROM Agent WHERE name = ${name}`;
  const row = rows[0];
  return row ? { ...row, capacity: Number(row.capacity), isActive: Boolean(row.isActive), requiresApproval: Boolean(row.requiresApproval) } : null;
}

export function describeAgent(row: StoredAgent | null) {
  if (!row) return "no row";
  return `${row.name}: active=${row.isActive} approval=${row.requiresApproval} capacity=${row.capacity}`;
}

/** BR-02 oracle (C04 QC-04): pairs of CONFIRMED rows of one Agent with a.start < b.end and b.start < a.end. */
export async function confirmedOverlapPairs(agentId: string): Promise<Array<[string, string]>> {
  const confirmed = (await readAgentReservations(agentId)).filter((row) => row.status === "CONFIRMED");
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i < confirmed.length; i += 1) {
    for (let j = i + 1; j < confirmed.length; j += 1) {
      const a = confirmed[i];
      const b = confirmed[j];
      if (a.startTime.getTime() < b.endTime.getTime() && b.startTime.getTime() < a.endTime.getTime()) {
        pairs.push([a.id, b.id]);
      }
    }
  }
  return pairs;
}

export function describe(row: StoredReservation | null | undefined) {
  if (!row) return "no row";
  return `${row.status} [${row.startTime.toISOString()}, ${row.endTime.toISOString()})`;
}
