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
import { prisma } from "../src/lib/prisma";

const API_URL = process.env.API_URL ?? "http://localhost:3010";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
const STATE_FILE = process.env.C10_STATE ?? "";
const PASSWORD = "C10Test123!";
const LOCK_SECONDS = 8; // > better-sqlite3 default busy timeout (5 s)

if (!/test/i.test(DATABASE_URL)) {
  console.error("Refusing: DATABASE_URL must point to an isolated test database (name contains 'test').");
  process.exit(2);
}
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

const rowsOf = (json: unknown) =>
  Array.isArray(json) ? (json as Array<{ id: string; status: string }>) : [];
const short = (text: string) => (text.length > 160 ? `${text.slice(0, 160)}…` : text);
const iso = (hour: number, minute = 0) => new Date(Date.UTC(2036, 2, 10, hour, minute)).toISOString();

async function dbStatus(id: string) {
  return (await prisma.reservation.findUnique({ where: { id }, select: { status: true } }))?.status ?? "MISSING";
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

  const register = async (label: string) => {
    const r = await call("/api/auth/register", "POST", {
      name: `C10 ${label}`,
      email: `c10-${label}-${runId}@test.local`,
      password: PASSWORD,
    });
    check(`setup register ${label}`, r.status === 201 && !!r.cookie, `status ${r.status}`);
    return r.cookie ?? "";
  };

  const agent = await prisma.agent.create({
    data: { name: `C10 Approval ${runId}`, capacity: 1, requiresApproval: true },
  });
  saveState({
    runId,
    agentId: agent.id,
    adminCookie: admin.cookie ?? "",
    user1Cookie: await register("user1"),
    user2Cookie: await register("user2"),
    reservations: {},
  });
  note(`setup done: runId=${runId} agentId=${agent.id}`);
}

/** S1 — create a valid Reservation and confirm it (OP-01 + OP-05 APPROVE). */
async function s1() {
  const state = loadState();
  const created = await create(state, state.user1Cookie, iso(10), iso(11));
  check("S1 create A", created.status === 201 && created.json?.status === "PENDING_APPROVAL",
    `${created.status} ${short(created.text)}`);
  const id = String(created.json?.id);
  state.reservations.A = id;

  // Overlapping request of another User while A is still pending: allowed, PENDING_APPROVAL does
  // not block (REQ-09). It becomes the collision candidate for S2.
  const pending = await create(state, state.user2Cookie, iso(10, 30), iso(11, 30));
  check("S1 create overlapping B while A pending", pending.status === 201 && pending.json?.status === "PENDING_APPROVAL",
    `${pending.status} ${short(pending.text)}`);
  state.reservations.B = String(pending.json?.id);
  saveState(state);

  const approved = await approve(state, id);
  check("S1 approve A", approved.status === 200 && approved.json?.status === "CONFIRMED",
    `${approved.status} ${short(approved.text)}`);
  check("S1 DB state A", (await dbStatus(id)) === "CONFIRMED", `A=${await dbStatus(id)}`);

  const list = await call("/api/reservations");
  check("S1 public list shows A CONFIRMED", rowsOf(list.json).some((r) => r.id === id && r.status === "CONFIRMED"),
    `GET /api/reservations ${list.status}`);
}

/** S2 — confirming an overlapping Reservation must be refused, data unchanged. */
async function s2() {
  const state = loadState();
  const id = state.reservations.B;
  const approved = await approve(state, id);
  check("S2 approve overlapping B refused", approved.status === 409 && approved.json?.code === "AGENT_UNAVAILABLE",
    `${approved.status} ${short(approved.text)}`);
  check("S2 DB state B unchanged", (await dbStatus(id)) === "PENDING_APPROVAL", `B=${await dbStatus(id)}`);

  // Same collision on the Create path (BR-02 is checked at Create too): nothing may be stored.
  const before = await prisma.reservation.count({ where: { agentId: state.agentId } });
  const created = await create(state, state.user2Cookie, iso(10, 45), iso(11, 15));
  check("S2 overlapping Create refused", created.status === 409 && created.json?.code === "AGENT_UNAVAILABLE",
    `${created.status} ${short(created.text)}`);
  const afterCount = await prisma.reservation.count({ where: { agentId: state.agentId } });
  check("S2 DB no row stored by refused Create", afterCount === before, `rows ${before} -> ${afterCount}`);
  check("S2 DB state A unchanged", (await dbStatus(state.reservations.A)) === "CONFIRMED",
    `A=${await dbStatus(state.reservations.A)}`);

  const confirmed = await prisma.reservation.count({
    where: { agentId: state.agentId, status: "CONFIRMED", startTime: { lt: new Date(iso(11, 30)) }, endTime: { gt: new Date(iso(10, 30)) } },
  });
  check("S2 DB exactly one CONFIRMED in the overlapping window", confirmed === 1, `count=${confirmed}`);
}

function holdLock(): Promise<{ locked: Promise<string>; released: Promise<string> }> {
  const dbPath = DATABASE_URL.replace(/^file:/, "");
  const child = spawn(process.execPath, ["scripts/c10-db-lock.mjs", dbPath, String(LOCK_SECONDS)]);
  let resolveLocked: (line: string) => void = () => {};
  let resolveReleased: (line: string) => void = () => {};
  const locked = new Promise<string>((resolve) => (resolveLocked = resolve));
  const released = new Promise<string>((resolve) => (resolveReleased = resolve));
  child.stdout.on("data", (chunk: Buffer) => {
    for (const line of chunk.toString().split(/\r?\n/).filter(Boolean)) {
      if (line.startsWith("LOCKED")) resolveLocked(line);
      if (line.startsWith("RELEASED")) resolveReleased(line);
    }
  });
  child.stderr.on("data", (chunk: Buffer) => console.error(`lock: ${chunk.toString().trim()}`));
  child.on("exit", (code) => {
    if (code !== 0) {
      resolveLocked(`LOCK FAILED exit ${code}`);
      resolveReleased(`LOCK FAILED exit ${code}`);
    }
  });
  return Promise.resolve({ locked, released });
}

/** S3 — DB unavailable during Approve, then restored. No blind retry. */
async function s3() {
  const state = loadState();
  const created = await create(state, state.user1Cookie, iso(13), iso(14));
  check("S3 create C (before outage)", created.status === 201, `${created.status} ${short(created.text)}`);
  const id = String(created.json?.id);
  state.reservations.C = id;
  saveState(state);

  const { locked, released } = await holdLock();
  note(await locked);
  const during = await approve(state, id);
  note(`approve C during outage -> ${during.status} after ${during.ms} ms, content-type body: ${short(during.text) || "<empty>"}`);
  check("S3 approve during outage fails with 5xx", during.status >= 500, `status ${during.status}`);
  check("S3 client gets JSON error body", during.json?.error === "Internal server error",
    during.json ? JSON.stringify(during.json) : "non-JSON body");
  note(await released);

  // Outcome of the write is unknown to the client: inspect the DB before any retry.
  const after = await dbStatus(id);
  check("S3 DB state C after outage", after === "PENDING_APPROVAL", `C=${after}`);
  if (after !== "PENDING_APPROVAL") {
    note("C is not PENDING_APPROVAL - not retrying the write");
    return;
  }
  const retry = await approve(state, id);
  check("S3 retry after restore", retry.status === 200 && retry.json?.status === "CONFIRMED",
    `${retry.status} ${short(retry.text)}`);
  check("S3 DB state C after retry", (await dbStatus(id)) === "CONFIRMED", `C=${await dbStatus(id)}`);
}

/** S4 — after the app was stopped and started again. */
async function s4() {
  const state = loadState();
  check("S4 DB A still CONFIRMED", (await dbStatus(state.reservations.A)) === "CONFIRMED",
    `A=${await dbStatus(state.reservations.A)}`);
  check("S4 DB C still CONFIRMED", (await dbStatus(state.reservations.C)) === "CONFIRMED",
    `C=${await dbStatus(state.reservations.C)}`);

  const mine = await call("/api/reservations/mine", "GET", undefined, state.user1Cookie);
  const rows = rowsOf(mine.json);
  check("S4 pre-restart session still accepted", mine.status === 200, `GET /api/reservations/mine ${mine.status}`);
  check("S4 API shows A CONFIRMED", rows.some((r) => r.id === state.reservations.A && r.status === "CONFIRMED"),
    `${rows.length} rows`);

  const created = await create(state, state.user1Cookie, iso(15), iso(16));
  check("S4 create D after restart", created.status === 201, `${created.status} ${short(created.text)}`);
  const id = String(created.json?.id);
  state.reservations.D = id;
  saveState(state);
  const approved = await approve(state, id);
  check("S4 approve D after restart", approved.status === 200 && approved.json?.status === "CONFIRMED",
    `${approved.status} ${short(approved.text)}`);
  check("S4 DB state D", (await dbStatus(id)) === "CONFIRMED", `D=${await dbStatus(id)}`);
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
