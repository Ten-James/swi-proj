// C10: makes the SQLite test database temporarily unavailable by holding an
// EXCLUSIVE lock, then releases it (restores access). Never writes data: the
// transaction is rolled back. Use only on an isolated test database.
//
//   node scripts/c10-db-lock.mjs <path-to-test.db> <holdSeconds>
import Database from "better-sqlite3";
import { testDatabase } from "./c10-test-db.mjs";

const [dbArg, holdSecondsArg = "8"] = process.argv.slice(2);

const target = testDatabase(dbArg);
if (!target) {
  console.error(`Refusing: '${dbArg ?? ""}' is not an isolated test database (file name must contain the word 'test').`);
  process.exit(2);
}
const dbPath = target.path;

// setTimeout(NaN) fires at once, which would silently skip the outage.
const holdSeconds = Number(holdSecondsArg);
if (!Number.isFinite(holdSeconds) || holdSeconds <= 0) {
  console.error(`Refusing: holdSeconds must be a positive number, got '${holdSecondsArg}'.`);
  process.exit(2);
}

const db = new Database(dbPath, { fileMustExist: true, timeout: 1000 });
const journalMode = String(db.pragma("journal_mode", { simple: true })).toLowerCase();
// In WAL mode an EXCLUSIVE transaction does not block readers, so the
// session lookup would still succeed and S3 would measure a different failure.
if (journalMode === "wal") {
  db.close();
  console.error("Refusing: journal_mode=wal - an EXCLUSIVE lock would not block readers.");
  process.exit(3);
}

db.exec("BEGIN EXCLUSIVE");
console.log(`LOCKED ${new Date().toISOString()} journal_mode=${journalMode} hold=${holdSeconds}s`);

setTimeout(() => {
  db.exec("ROLLBACK");
  db.close();
  console.log(`RELEASED ${new Date().toISOString()}`);
}, holdSeconds * 1000);
