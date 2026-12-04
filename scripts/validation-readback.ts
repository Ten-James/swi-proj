/**
 * C11/C12 independent outcome check: read-only SELECT of the committed state, run by the
 * team (never shown to the participant) after each task in which the participant claims done.
 *
 *   npm run validation:readback          # DATABASE_URL defaults to file:./validation.db
 *
 * Prints every Reservation of the participant and every Reservation on 14. 1. 2027 with
 * id, Agent, state, interval in UTC and Europe/Prague and note. It writes nothing.
 */
process.env.DATABASE_URL ??= "file:./validation.db";

interface Row {
  id: string;
  agent: string;
  email: string;
  status: string;
  startTime: Date | string;
  endTime: Date | string;
  note: string | null;
  updatedAt: Date | string;
}

const prague = new Intl.DateTimeFormat("cs-CZ", {
  timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
});

function line(row: Row) {
  const start = new Date(row.startTime);
  const end = new Date(row.endTime);
  return `${row.id}  ${row.agent.padEnd(18)} ${row.status.padEnd(16)} ${prague.format(start)}–${prague.format(end).split(" ").pop()} ` +
    `(UTC ${start.toISOString()}–${end.toISOString()})  ${row.email}  note=${JSON.stringify(row.note)}  updated=${new Date(row.updatedAt).toISOString()}`;
}

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  try {
    await printRows(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

async function printRows(prisma: typeof import("../src/lib/prisma").prisma) {
  console.log(`readback at ${new Date().toISOString()} from ${process.env.DATABASE_URL}`);
  const all = await prisma.$queryRaw<Row[]>`
    SELECT r.id, a.name AS agent, u.email, r.status, r.startTime, r.endTime, r.note, r.updatedAt
    FROM Reservation r JOIN Agent a ON a.id = r.agentId JOIN User u ON u.id = r.userId
    ORDER BY a.name, r.startTime`;
  const dayStart = new Date("2027-01-14T00:00:00+01:00").getTime();
  const dayEnd = new Date("2027-01-15T00:00:00+01:00").getTime();
  const rows = all.filter((row) =>
    row.email === "p1@validace.local" ||
    (new Date(row.startTime).getTime() < dayEnd && new Date(row.endTime).getTime() > dayStart));
  if (rows.length === 0) console.log("  (no rows)");
  for (const row of rows) console.log(`  ${line(row)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
