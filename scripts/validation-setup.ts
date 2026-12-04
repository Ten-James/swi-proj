/**
 * C11/C12: prepares the isolated validation database with seed data and the study fixture.
 *
 *   npm run validation:setup                 # file:./validation.db (deleted and recreated)
 *   DATABASE_URL=file:./validation.db npm start   # then run the app on that database
 *
 * Fixture (times Europe/Prague, winter time = UTC+1), see docs/evidence/c11-validacni-plany.md:
 *   - participant account p1@validace.local / Validace123!
 *   - P1 owns CONFIRMED "Vision Analyst" 14. 1. 2027 13:00–14:00 (note "Týdenní report")
 *   - another User owns CONFIRMED "Claude Sonnet 5" 14. 1. 2027 9:00–10:00
 * Never touches dev.db. Running it again is the reset between sessions.
 */
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

const databaseUrl = process.env.VALIDATION_DATABASE_URL ?? "file:./validation.db";
if (!databaseUrl.startsWith("file:")) throw new Error(`Refusing non-file database ${databaseUrl}`);
const file = path.resolve(databaseUrl.slice("file:".length));
if (path.basename(file) === "dev.db") throw new Error("Refusing to reset dev.db");

process.env.DATABASE_URL = databaseUrl;
for (const suffix of ["", "-journal", "-wal", "-shm"]) rmSync(`${file}${suffix}`, { force: true });
const env = { ...process.env, DATABASE_URL: databaseUrl };
execSync("npm run db:deploy", { stdio: "inherit", env });
execSync("npm run db:seed", { stdio: "inherit", env });

const PARTICIPANT_EMAIL = "p1@validace.local";
const PARTICIPANT_PASSWORD = "Validace123!";

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  const { hashPassword } = await import("../src/lib/password");
  try {
    const agent = (name: string) => prisma.agent.findUniqueOrThrow({ where: { name } });
    const participant = await prisma.user.create({
      data: { name: "Účastník P1", email: PARTICIPANT_EMAIL, passwordHash: await hashPassword(PARTICIPANT_PASSWORD) },
    });
    const colleague = await prisma.user.create({
      data: { name: "Kolega", email: "kolega@validace.local", passwordHash: await hashPassword("Kolega12345!") },
    });
    await prisma.reservation.create({
      data: {
        userId: participant.id,
        agentId: (await agent("Vision Analyst")).id,
        startTime: new Date("2027-01-14T12:00:00Z"),
        endTime: new Date("2027-01-14T13:00:00Z"),
        status: "CONFIRMED",
        note: "Týdenní report",
      },
    });
    await prisma.reservation.create({
      data: {
        userId: colleague.id,
        agentId: (await agent("Claude Sonnet 5")).id,
        startTime: new Date("2027-01-14T08:00:00Z"),
        endTime: new Date("2027-01-14T09:00:00Z"),
        status: "CONFIRMED",
        note: "kolega",
      },
    });
    console.log(`\nValidation fixture ready in ${path.relative(process.cwd(), file)}`);
    console.log(`  participant: ${PARTICIPANT_EMAIL} / ${PARTICIPANT_PASSWORD}`);
    console.log("  P1: CONFIRMED Vision Analyst 2027-01-14 13:00–14:00 Europe/Prague");
    console.log("  colleague: CONFIRMED Claude Sonnet 5 2027-01-14 9:00–10:00 Europe/Prague");
    console.log(`  start the app: DATABASE_URL=${databaseUrl} npm run build && DATABASE_URL=${databaseUrl} npm start`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
