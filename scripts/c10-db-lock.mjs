// C10: makes the SQLite test database temporarily unavailable by holding an
// EXCLUSIVE lock, then releases it (restores access). Never writes data: the
// transaction is rolled back. Use only on an isolated test database.
//
//   node scripts/c10-db-lock.mjs <path-to-test.db> <holdSeconds>
import Database from "better-sqlite3";

const [dbPath, holdSecondsArg] = process.argv.slice(2);
const holdSeconds = Number(holdSecondsArg ?? "8");
if (!dbPath || !/test/i.test(dbPath)) {
  console.error("Refusing: pass an isolated test database (file name must contain 'test').");
  process.exit(2);
}

const db = new Database(dbPath, { fileMustExist: true, timeout: 1000 });
const journalMode = db.pragma("journal_mode", { simple: true });
db.exec("BEGIN EXCLUSIVE");
console.log(`LOCKED ${new Date().toISOString()} journal_mode=${journalMode} hold=${holdSeconds}s`);

setTimeout(() => {
  db.exec("ROLLBACK");
  db.close();
  console.log(`RELEASED ${new Date().toISOString()}`);
}, holdSeconds * 1000);
