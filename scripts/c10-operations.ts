/**
 * C10 — operational situations against an isolated test instance.
 *
 *   DATABASE_URL=file:./c10-test.db API_URL=http://localhost:3010 \
 *   C10_STATE=<file outside the repo> tsx scripts/c10-operations.ts <phase>
 *
 * Phases: setup | s1 | s2 | s3 | s4. State (ids, test session cookies) is kept
 * in C10_STATE between phases so S4 can run after the app was restarted.
 * Every state claim is checked directly in the database, not through the log.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { testDatabase } from "./c10-test-db.mjs";

const API_URL = process.env.API_URL ?? "http://localhost:3010";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
const STATE_FILE = process.env.C10_STATE ?? "";
const PASSWORD = "C10Test123!";
const LOCK_SECONDS = 8; // > better-sqlite3 default busy timeout (5 s)

const TEST_DB = testDatabase(DATABASE_URL);
if (!TEST_DB) {
  console.error(`Refusing: '${DATABASE_URL}' is not an isolated test database (file name must contain the word 'test').`);
  process.exit(2);
}
const DB_PATH = TEST_DB.path;
if (!STATE_FILE) {
  console.error("C10_STATE must point to a state file outside the repository.");
  process.exit(2);
}

interface State {
  runId: string;
  agentId: string;
  adminCookie: string;
  user1Cookie: string;
  user2Cookie: string;
  reservations: Record<string, string>;
}

const loadState = (): State => JSON.parse(readFileSync(STATE_FILE, "utf8")) as State;
const saveState = (state: State) => writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

let failures = 0;
function check(label: string, ok: boolean, detail: string) {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label} — ${detail}`);
}
function note(message: string) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function call(path: string, method = "GET", body?: unknown, cookie?: string) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  const started = Date.now();
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return {
    status: response.status,
    json,
    text,
    ms: Date.now() - started,
    cookie: response.headers.get("set-cookie")?.split(";", 1)[0],
  };
}

/** A failed create must stop the phase, not leave the id "undefined" for later steps. */
function requireId(label: string, result: { status: number; json: Record<string, unknown> | null }) {
  const id = result.json?.id;
  if (typeof id !== "string") throw new Error(`${label}: no Reservation id (HTTP ${result.status}) - stopping phase`);
  return id;
}

function storedId(state: State, key: string) {
  const id = state.reservations[key];
  if (!id) throw new Error(`Reservation ${key} missing from state - run the earlier phase first`);
  return id;
}

const rowsOf = (json: unknown) =>
  Array.isArray(json) ? (json as Array<{ id: string; status: string }>) : [];
const short = (text: string) => (text.length > 160 ? `${text.slice(0, 160)}…` : text);
const iso = (hour: number, minute = 0) => new Date(Date.UTC(2036, 2, 10, hour, minute)).toISOString();

async function dbStatus(id: string) {
  return (await prisma.reservation.findUnique({ where: { id }, select: { status: true } }))?.status ?? "MISSING";
}

/** One DB read per check, so the verdict and the printed state are the same value. */
async function checkDbStatus(label: string, name: string, id: string, expected: string) {
  const status = await dbStatus(id);
  check(label, status === expected, `${name}=${status}`);
  return status;
}

async function create(state: State, cookie: string, start: string, end: string) {
  return call("/api/reservations", "POST", { agentId: state.agentId, startTime: start, endTime: end }, cookie);
}

async function approve(state: State, id: string) {
  return call(`/api/reservations/${id}/decision`, "PATCH", { decision: "APPROVE" }, state.adminCookie);
}

async function setup() {
  const runId = Date.now().toString(36);
  const admin = await call("/api/auth/login", "POST", { email: "admin@agents.local", password: "Admin123!" });
  check("setup admin login", admin.status === 200 && !!admin.cookie, `status ${admin.status}`);
  if (!admin.cookie) throw new Error("setup: admin login failed - nothing created");

  const register = async (label: string) => {
    const r = await call("/api/auth/register", "POST", {
      name: `C10 ${label}`,
      email: `c10-${label}-${runId}@test.local`,
      password: PASSWORD,
    });
    check(`setup register ${label}`, r.status === 201 && !!r.cookie, `status ${r.status}`);
    if (!r.cookie) throw new Error(`setup: registration of ${label} failed - no Agent or state created`);
    return r.cookie;
  };
  const user1Cookie = await register("user1");
  const user2Cookie = await register("user2");

  // Created only after all sessions exist, so a failed setup leaves no orphan Agent or state file.
  const agent = await prisma.agent.create({
    data: { name: `C10 Approval ${runId}`, capacity: 1, requiresApproval: true },
  });
  saveState({ runId, agentId: agent.id, adminCookie: admin.cookie, user1Cookie, user2Cookie, reservations: {} });
  note(`setup done: runId=${runId} agentId=${agent.id}`);
}

/** S1 — create a valid Reservation and confirm it (OP-01 + OP-05 APPROVE). */
async function s1() {
  const state = loadState();
  const created = await create(state, state.user1Cookie, iso(10), iso(11));
  check("S1 create A", created.status === 201 && created.json?.status === "PENDING_APPROVAL",
    `${created.status} ${short(created.text)}`);
  const id = requireId("S1 create A", created);
  state.reservations.A = id;

  // Overlapping request of another User while A is still pending: allowed, PENDING_APPROVAL does
  // not block (REQ-09). It becomes the collision candidate for S2.
  const pending = await create(state, state.user2Cookie, iso(10, 30), iso(11, 30));
  check("S1 create overlapping B while A pending", pending.status === 201 && pending.json?.status === "PENDING_APPROVAL",
    `${pending.status} ${short(pending.text)}`);
  state.reservations.B = requireId("S1 create B", pending);
  saveState(state);

  const approved = await approve(state, id);
  check("S1 approve A", approved.status === 200 && approved.json?.status === "CONFIRMED",
    `${approved.status} ${short(approved.text)}`);
  await checkDbStatus("S1 DB state A", "A", id, "CONFIRMED");

  const list = await call("/api/reservations");
  check("S1 public list shows A CONFIRMED", rowsOf(list.json).some((r) => r.id === id && r.status === "CONFIRMED"),
    `GET /api/reservations ${list.status}`);
}

/** S2 — confirming an overlapping Reservation must be refused, data unchanged. */
async function s2() {
  const state = loadState();
  const id = storedId(state, "B");
  const idA = storedId(state, "A");
  const approved = await approve(state, id);
  check("S2 approve overlapping B refused", approved.status === 409 && approved.json?.code === "AGENT_UNAVAILABLE",
    `${approved.status} ${short(approved.text)}`);
  await checkDbStatus("S2 DB state B unchanged", "B", id, "PENDING_APPROVAL");

  // Same collision on the Create path (BR-02 is checked at Create too): nothing may be stored.
  const before = await prisma.reservation.count({ where: { agentId: state.agentId } });
  const created = await create(state, state.user2Cookie, iso(10, 45), iso(11, 15));
  check("S2 overlapping Create refused", created.status === 409 && created.json?.code === "AGENT_UNAVAILABLE",
    `${created.status} ${short(created.text)}`);
  const afterCount = await prisma.reservation.count({ where: { agentId: state.agentId } });
  check("S2 DB no row stored by refused Create", afterCount === before, `rows ${before} -> ${afterCount}`);
  await checkDbStatus("S2 DB state A unchanged", "A", idA, "CONFIRMED");

  const confirmed = await prisma.reservation.count({
    where: { agentId: state.agentId, status: "CONFIRMED", startTime: { lt: new Date(iso(11, 30)) }, endTime: { gt: new Date(iso(10, 30)) } },
  });
  check("S2 DB exactly one CONFIRMED in the overlapping window", confirmed === 1, `count=${confirmed}`);
}

interface LockSignal {
  ok: boolean;
  line: string;
}

/**
 * Starts the lock holder. `locked` settles with ok=false on spawn error, early
 * exit, signal or timeout, so S3 never runs its "outage" request without a lock
 * and never hangs waiting for one.
 */
function holdLock() {
  const script = path.join(process.cwd(), "scripts", "c10-db-lock.mjs");
  const child = spawn(process.execPath, [script, DB_PATH, String(LOCK_SECONDS)]);
  let resolveLocked: (signal: LockSignal) => void = () => {};
  let resolveReleased: (signal: LockSignal) => void = () => {};
  const locked = new Promise<LockSignal>((resolve) => (resolveLocked = resolve));
  const released = new Promise<LockSignal>((resolve) => (resolveReleased = resolve));
  const fail = (line: string) => {
    resolveLocked({ ok: false, line });
    resolveReleased({ ok: false, line });
  };
  const timer = setTimeout(() => {
    child.kill();
    fail("LOCK FAILED: no LOCKED line within 5 s");
  }, 5000);

  child.stdout.on("data", (chunk: Buffer) => {
    for (const line of chunk.toString().split(/\r?\n/).filter(Boolean)) {
      if (line.startsWith("LOCKED")) {
        clearTimeout(timer);
        resolveLocked({ ok: true, line });
      }
      if (line.startsWith("RELEASED")) resolveReleased({ ok: true, line });
    }
  });
  child.stderr.on("data", (chunk: Buffer) => console.error(`lock: ${chunk.toString().trim()}`));
  child.on("error", (error) => {
    clearTimeout(timer);
    fail(`LOCK FAILED: ${error.message}`);
  });
  // 'close' (not 'exit') fires only after stdout is drained, so RELEASED is always seen first.
  child.on("close", (code, signal) => {
    clearTimeout(timer);
    // Promises settle once: after a normal LOCKED/RELEASED this is a no-op.
    if (code !== 0) fail(`LOCK FAILED: exit code ${code} signal ${signal}`);
    else resolveReleased({ ok: false, line: "LOCK FAILED: exited without RELEASED" });
  });
  return { locked, released };
}

/** S3 — DB unavailable during Approve, then restored. No blind retry. */
async function s3() {
  const state = loadState();
  const created = await create(state, state.user1Cookie, iso(13), iso(14));
  check("S3 create C (before outage)", created.status === 201, `${created.status} ${short(created.text)}`);
  const id = requireId("S3 create C", created);
  state.reservations.C = id;
  saveState(state);

  const { locked, released } = holdLock();
  const lock = await locked;
  note(lock.line);
  if (!lock.ok) {
    check("S3 database lock acquired", false, lock.line);
    return;
  }
  const during = await approve(state, id);
  note(`approve C during outage -> ${during.status} after ${during.ms} ms, content-type body: ${short(during.text) || "<empty>"}`);
  check("S3 approve during outage fails with 5xx", during.status >= 500, `status ${during.status}`);
  check("S3 client gets JSON error body", during.json?.error === "Internal server error",
    during.json ? JSON.stringify(during.json) : "non-JSON body");
  const release = await released;
  note(release.line);
  if (!release.ok) {
    check("S3 database lock released", false, release.line);
    return;
  }

  // Outcome of the write is unknown to the client: inspect the DB before any retry.
  const after = await checkDbStatus("S3 DB state C after outage", "C", id, "PENDING_APPROVAL");
  if (after !== "PENDING_APPROVAL") {
    note("C is not PENDING_APPROVAL - not retrying the write");
    return;
  }
  const retry = await approve(state, id);
  check("S3 retry after restore", retry.status === 200 && retry.json?.status === "CONFIRMED",
    `${retry.status} ${short(retry.text)}`);
  await checkDbStatus("S3 DB state C after retry", "C", id, "CONFIRMED");
}

/** S4 — after the app was stopped and started again. */
async function s4() {
  const state = loadState();
  const idA = storedId(state, "A");
  const idC = storedId(state, "C");
  await checkDbStatus("S4 DB A still CONFIRMED", "A", idA, "CONFIRMED");
  await checkDbStatus("S4 DB C still CONFIRMED", "C", idC, "CONFIRMED");

  const mine = await call("/api/reservations/mine", "GET", undefined, state.user1Cookie);
  const rows = rowsOf(mine.json);
  check("S4 pre-restart session still accepted", mine.status === 200, `GET /api/reservations/mine ${mine.status}`);
  check("S4 API shows A CONFIRMED", rows.some((r) => r.id === idA && r.status === "CONFIRMED"),
    `${rows.length} rows`);

  const created = await create(state, state.user1Cookie, iso(15), iso(16));
  check("S4 create D after restart", created.status === 201, `${created.status} ${short(created.text)}`);
  const id = requireId("S4 create D", created);
  state.reservations.D = id;
  saveState(state);
  const approved = await approve(state, id);
  check("S4 approve D after restart", approved.status === 200 && approved.json?.status === "CONFIRMED",
    `${approved.status} ${short(approved.text)}`);
  await checkDbStatus("S4 DB state D", "D", id, "CONFIRMED");
}

const phases: Record<string, () => Promise<void>> = { setup, s1, s2, s3, s4 };

async function main() {
  const phase = process.argv[2] ?? "";
  const run = phases[phase];
  if (!run) throw new Error(`Unknown phase '${phase}'. Use: ${Object.keys(phases).join(", ")}`);
  if (phase !== "setup" && !existsSync(STATE_FILE)) throw new Error("Run 'setup' first.");
  note(`C10 phase ${phase} against ${API_URL}`);
  await run();
  console.log(failures === 0 ? `C10 ${phase}: all checks PASS` : `C10 ${phase}: ${failures} check(s) FAIL`);
}

main()
  .catch((error) => {
    failures += 1;
    console.error(error);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exitCode = failures === 0 ? 0 : 1;
  });
