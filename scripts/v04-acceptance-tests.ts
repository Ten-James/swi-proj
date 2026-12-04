/**
 * Acceptance test cases TC-V04-01 … 07 for Specification v0.4: UC4 / OP-06 Edit Reservation
 * (REQ-14, REQ-15, BR-08) and UC5 / OP-07 Agent administration (REQ-16 … REQ-18).
 *
 * Test basis: docs/specifikace/specifikace.md (OP-06, OP-07) and
 * docs/specifikace/verifikacni-plan.md (v0.4). Expected values come from that contract.
 *
 * Integration boundary: HTTP → Next.js Route Handler → Reservation / Agent Service → SQLite.
 * Every case reads committed rows independently through scripts/lib/db-oracle.ts.
 * Requires a running application on API_URL with the same DATABASE_URL.
 */
import {
  describe,
  describeAgent,
  readAgentByName,
  readAgentReservations,
  readReservation,
} from "./lib/db-oracle";
import { disconnect, fixtureScope, runHeader, step, testCase, type ApiResult, type StepRecord } from "./lib/e2e";

const day = (hour: number, minute = 0) => new Date(Date.UTC(2035, 4, 14, hour, minute)).toISOString();

function show(result: ApiResult) {
  return `${result.status} ${JSON.stringify(result.body)}`;
}

function rejected(result: ApiResult, status: number, code?: string) {
  return result.status === status && (code === undefined || result.body.code === code);
}

async function main() {
  runHeader("v0.4 acceptance test cases (TC-V04-01 … 07: UC4 Edit, UC5 Agent administration)");
  const scope = fixtureScope("v04");
  const results: Array<{ id: string; verdict: string }> = [];

  try {
    results.push(
      await testCase("TC-V04-01", "REQ-14: owner moves a future CONFIRMED Reservation, same id stays CONFIRMED", async (records: StepRecord[]) => {
        const alice = await scope.user("01-alice");
        const agent = await scope.agent("E1 edit");
        const created = await scope.createReservation(alice.cookie, { agentId: agent.id, startTime: day(10), endTime: day(11) });
        step(records, "1 POST [10:00,11:00) as owner", "201, status CONFIRMED", show(created),
          created.status === 201 && created.body.status === "CONFIRMED");
        const id = String(created.body.id);

        const moved = await scope.edit(id, alice.cookie, { agentId: agent.id, startTime: day(12), endTime: day(13), note: "moved" });
        step(records, "2 PATCH /api/reservations/{id} → [12:00,13:00), note", "200, same id, status CONFIRMED", show(moved),
          moved.status === 200 && moved.body.id === id && moved.body.status === "CONFIRMED");

        const rows = await readAgentReservations(agent.id);
        step(records, "3 read committed rows of E1", `exactly 1 row: CONFIRMED [${day(12)}, ${day(13)}), note "moved", same id`,
          rows.map((row) => `${describe(row)} note=${row.note} id=${row.id === id ? "same" : row.id}`).join("; "),
          rows.length === 1 && rows[0].id === id && describe(rows[0]) === `CONFIRMED [${day(12)}, ${day(13)})` && rows[0].note === "moved");

        const shifted = await scope.edit(id, alice.cookie, { agentId: agent.id, startTime: day(12, 30), endTime: day(13, 30) });
        step(records, "4 PATCH → [12:30,13:30), overlapping only its own old interval", "200 (the edited Reservation is excluded from BR-02)",
          show(shifted), shifted.status === 200 && shifted.body.status === "CONFIRMED");

        const after = await readReservation(id);
        step(records, "5 read the row", `CONFIRMED [${day(12, 30)}, ${day(13, 30)}), note cleared`, `${describe(after)} note=${after?.note}`,
          describe(after) === `CONFIRMED [${day(12, 30)}, ${day(13, 30)})` && after?.note === null);
      }),
    );

    results.push(
      await testCase("TC-V04-02", "REQ-14 / BR-02: edit into a CONFIRMED overlap is rejected; adjacent and other Agent pass", async (records: StepRecord[]) => {
        const alice = await scope.user("02-alice");
        const bob = await scope.user("02-bob");
        const agent = await scope.agent("E2 conflict");
        const other = await scope.agent("E2 other");
        const mine = await scope.createReservation(alice.cookie, { agentId: agent.id, startTime: day(10), endTime: day(11) });
        const theirs = await scope.createReservation(bob.cookie, { agentId: agent.id, startTime: day(11), endTime: day(12) });
        step(records, "1 B1 alice [10:00,11:00), B2 bob [11:00,12:00)", "201 + 201", `${mine.status} + ${theirs.status}`,
          mine.status === 201 && theirs.status === 201);
        const id = String(mine.body.id);

        const overlap = await scope.edit(id, alice.cookie, { agentId: agent.id, startTime: day(10, 30), endTime: day(11, 30) });
        step(records, "2 PATCH B1 → [10:30,11:30) overlapping B2", "409, code AGENT_UNAVAILABLE", show(overlap),
          rejected(overlap, 409, "AGENT_UNAVAILABLE"));

        const unchanged = await readReservation(id);
        step(records, "3 read B1", `CONFIRMED [${day(10)}, ${day(11)}) unchanged`, describe(unchanged),
          describe(unchanged) === `CONFIRMED [${day(10)}, ${day(11)})`);

        const adjacent = await scope.edit(id, alice.cookie, { agentId: agent.id, startTime: day(12), endTime: day(13) });
        step(records, "4 PATCH B1 → [12:00,13:00) adjacent to B2", "200, CONFIRMED (half-open intervals)", show(adjacent),
          adjacent.status === 200 && adjacent.body.status === "CONFIRMED");

        const moved = await scope.edit(id, alice.cookie, { agentId: other.id, startTime: day(10, 30), endTime: day(11, 30) });
        step(records, "5 PATCH B1 → other Agent [10:30,11:30)", "200, agentId = other Agent", show(moved),
          moved.status === 200 && moved.body.agentId === other.id);

        const [firstRows, otherRows] = [await readAgentReservations(agent.id), await readAgentReservations(other.id)];
        step(records, "6 read both Agents", "E2: only B2; E2 other: B1 CONFIRMED [10:30,11:30)",
          `E2: ${firstRows.map(describe).join("; ")} | other: ${otherRows.map(describe).join("; ")}`,
          firstRows.length === 1 && firstRows[0].id === theirs.body.id &&
          otherRows.length === 1 && otherRows[0].id === id && describe(otherRows[0]) === `CONFIRMED [${day(10, 30)}, ${day(11, 30)})`);
      }),
    );

    results.push(
      await testCase("TC-V04-03", "REQ-15: rejected edits leave the Reservation unchanged", async (records: StepRecord[]) => {
        const alice = await scope.user("03-alice");
        const carol = await scope.user("03-carol");
        const agent = await scope.agent("E3 rules");
        const inactive = await scope.agent("E3 inactive", { isActive: false });
        const created = await scope.createReservation(alice.cookie, { agentId: agent.id, startTime: day(10), endTime: day(11) });
        const id = String(created.body.id);
        const target = { agentId: agent.id, startTime: day(14), endTime: day(15) };

        const anonymous = await scope.edit(id, undefined, target);
        step(records, "1 PATCH without Session", "401", show(anonymous), anonymous.status === 401);
        const stranger = await scope.edit(id, carol.cookie, target);
        step(records, "2 PATCH by another User", "403, code NOT_OWNER", show(stranger), rejected(stranger, 403, "NOT_OWNER"));
        const byAdmin = await scope.edit(id, await scope.admin(), target);
        step(records, "3 PATCH by the Admin (not the owner)", "403, code NOT_OWNER", show(byAdmin), rejected(byAdmin, 403, "NOT_OWNER"));
        const unaligned = await scope.edit(id, alice.cookie, { ...target, startTime: day(14, 7) });
        step(records, "4 PATCH → [14:07,15:00)", "400, code NOT_SLOT_ALIGNED", show(unaligned), rejected(unaligned, 400, "NOT_SLOT_ALIGNED"));
        const tooLong = await scope.edit(id, alice.cookie, { ...target, endTime: day(19) });
        step(records, "5 PATCH → [14:00,19:00) (5 h)", "400, code DURATION_EXCEEDED", show(tooLong), rejected(tooLong, 400, "DURATION_EXCEEDED"));
        const pastStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
        pastStart.setUTCMinutes(0, 0, 0);
        const past = await scope.edit(id, alice.cookie, {
          agentId: agent.id, startTime: pastStart.toISOString(), endTime: new Date(pastStart.getTime() + 60 * 60 * 1000).toISOString(),
        });
        step(records, "6 PATCH → interval starting in the past", "400, code START_IN_PAST", show(past), rejected(past, 400, "START_IN_PAST"));
        const toInactive = await scope.edit(id, alice.cookie, { ...target, agentId: inactive.id });
        step(records, "7 PATCH → inactive Agent", "404", show(toInactive), toInactive.status === 404);
        const noOffset = await scope.edit(id, alice.cookie, { ...target, startTime: "2035-05-14T14:00:00" });
        step(records, "8 PATCH → startTime without offset", "400", show(noOffset), noOffset.status === 400);

        const unchanged = await readReservation(id);
        step(records, "9 read the Reservation", `CONFIRMED [${day(10)}, ${day(11)}) unchanged`, describe(unchanged),
          describe(unchanged) === `CONFIRMED [${day(10)}, ${day(11)})` && unchanged?.agentId === agent.id);

        const started = await scope.existingReservation({
          userId: alice.id, agentId: agent.id, status: "CONFIRMED",
          startTime: pastStart.toISOString(), endTime: new Date(pastStart.getTime() + 4 * 60 * 60 * 1000).toISOString(),
        });
        const afterStart = await scope.edit(started.id, alice.cookie, target);
        step(records, "10 PATCH a CONFIRMED Reservation that already started (fixture)", "409, code AFTER_START", show(afterStart),
          rejected(afterStart, 409, "AFTER_START"));

        await scope.cancel(id, alice.cookie);
        const cancelled = await scope.edit(id, alice.cookie, target);
        step(records, "11 cancel it, then PATCH", "409, code INVALID_STATE", show(cancelled), rejected(cancelled, 409, "INVALID_STATE"));
        const final = await readReservation(id);
        step(records, "12 read the Reservation", `CANCELLED [${day(10)}, ${day(11)})`, describe(final),
          describe(final) === `CANCELLED [${day(10)}, ${day(11)})`);
      }),
    );

    results.push(
      await testCase("TC-V04-04", "BR-08: no edit bypasses approval; a note-only edit needs no rule check", async (records: StepRecord[]) => {
        const alice = await scope.user("04-alice");
        const immediate = await scope.agent("E4 immediate");
        const approval = await scope.agent("E4 approval", { requiresApproval: true });
        const created = await scope.createReservation(alice.cookie, { agentId: immediate.id, startTime: day(10), endTime: day(11) });
        const id = String(created.body.id);

        const toApproval = await scope.edit(id, alice.cookie, { agentId: approval.id, startTime: day(10), endTime: day(11) });
        step(records, "1 PATCH → approval-required Agent", "409, code APPROVAL_REQUIRED", show(toApproval),
          rejected(toApproval, 409, "APPROVAL_REQUIRED"));
        const unchanged = await readReservation(id);
        step(records, "2 read the Reservation", "agent and interval unchanged", `${describe(unchanged)} agent=${unchanged?.agentId === immediate.id ? "same" : "changed"}`,
          describe(unchanged) === `CONFIRMED [${day(10)}, ${day(11)})` && unchanged?.agentId === immediate.id);

        const approved = await scope.existingReservation({
          userId: alice.id, agentId: approval.id, status: "CONFIRMED", startTime: day(14, 7), endTime: day(14, 52), note: "legacy",
        });
        const noteOnly = await scope.edit(approved.id, alice.cookie, {
          agentId: approval.id, startTime: day(14, 7), endTime: day(14, 52), note: "new note",
        });
        step(records, "3 note-only PATCH of an approved pre-v0.3 unaligned Reservation", "200, CONFIRMED (no BR-07/BR-08 check)", show(noteOnly),
          noteOnly.status === 200 && noteOnly.body.status === "CONFIRMED");
        const noted = await readReservation(approved.id);
        step(records, "4 read it", `CONFIRMED [${day(14, 7)}, ${day(14, 52)}), note "new note"`, `${describe(noted)} note=${noted?.note}`,
          describe(noted) === `CONFIRMED [${day(14, 7)}, ${day(14, 52)})` && noted?.note === "new note");

        const reschedule = await scope.edit(approved.id, alice.cookie, { agentId: approval.id, startTime: day(15), endTime: day(16) });
        step(records, "5 reschedule the approved Reservation on its approval-required Agent", "409, code APPROVAL_REQUIRED",
          show(reschedule), rejected(reschedule, 409, "APPROVAL_REQUIRED"));
      }),
    );

    results.push(
      await testCase("TC-V04-05", "REQ-16: only an Admin may use Agent administration", async (records: StepRecord[]) => {
        const dave = await scope.user("05-dave");
        const name = `v04 forbidden ${scope.runId}`;
        const anonymous = await scope.api("/api/admin/agents");
        step(records, "1 GET /api/admin/agents without Session", "401", show(anonymous), anonymous.status === 401);
        const list = await scope.api("/api/admin/agents", undefined, dave.cookie);
        step(records, "2 GET as a normal User", "403", show(list), list.status === 403);
        const create = await scope.api("/api/admin/agents", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }),
        }, dave.cookie);
        step(records, "3 POST as a normal User", "403", show(create), create.status === 403);
        const target = await scope.agent("E5 target");
        const patch = await scope.api(`/api/admin/agents/${target.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: false }),
        }, dave.cookie);
        step(records, "4 PATCH isActive=false as a normal User", "403", show(patch), patch.status === 403);
        const [created, still] = [await readAgentByName(name), await readAgentByName(target.name)];
        step(records, "5 read Agent rows", "no new Agent; target still active", `${describeAgent(created)} | ${describeAgent(still)}`,
          created === null && still?.isActive === true);
      }),
    );

    results.push(
      await testCase("TC-V04-06", "REQ-17: Admin creates and edits an Agent", async (records: StepRecord[]) => {
        const admin = await scope.admin();
        const name = `v04 Batch Runner ${scope.runId}`;
        const json = (method: string, body: unknown) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

        const created = await scope.api("/api/admin/agents", json("POST", { name, description: "nightly jobs", requiresApproval: false }), admin);
        if (typeof created.body.id === "string") scope.adoptAgent(created.body.id);
        step(records, "1 POST /api/admin/agents", "201, isActive true, requiresApproval false", show(created),
          created.status === 201 && created.body.isActive === true && created.body.requiresApproval === false);
        const row = await readAgentByName(name);
        step(records, "2 read the Agent row", `${name}: active=true approval=false capacity=1`, describeAgent(row),
          row?.isActive === true && row.requiresApproval === false && row.capacity === 1);
        const publicList = await scope.api("/api/agents");
        const contains = Array.isArray(publicList.body) &&
          (publicList.body as unknown as Array<{ id: string }>).some((agent) => agent.id === created.body.id);
        step(records, "3 GET /api/agents (public)", "contains the new Agent", `${publicList.status}, contains=${contains}`,
          publicList.status === 200 && contains);

        const duplicate = await scope.api("/api/admin/agents", json("POST", { name }), admin);
        step(records, "4 POST the same name again", "409", show(duplicate), duplicate.status === 409);
        const invalid = await scope.api("/api/admin/agents", json("POST", { name: "x" }), admin);
        step(records, "5 POST a 1-character name", "400", show(invalid), invalid.status === 400);

        const renamed = `${name} v2`;
        const edited = await scope.api(`/api/admin/agents/${created.body.id}`, json("PATCH", { name: renamed, description: "" }), admin);
        step(records, "6 PATCH name, clear description", "200", show(edited), edited.status === 200 && edited.body.name === renamed && edited.body.description === null);
        const after = await readAgentByName(renamed);
        step(records, "7 read the Agent row", `${renamed}, description null`, `${describeAgent(after)} description=${after?.description}`,
          after?.id === created.body.id && after?.description === null);
        const missing = await scope.api("/api/admin/agents/does-not-exist", json("PATCH", { isActive: false }), admin);
        step(records, "8 PATCH an unknown Agent id", "404", show(missing), missing.status === 404);
        const badFlag = await scope.api(`/api/admin/agents/${created.body.id}`, json("PATCH", { isActive: "no" }), admin);
        step(records, "9 PATCH isActive=\"no\"", "400", show(badFlag), badFlag.status === 400);
      }),
    );

    results.push(
      await testCase("TC-V04-07", "REQ-18: deactivation stops new allocations, keeps history; approval flag applies to new requests", async (records: StepRecord[]) => {
        const admin = await scope.admin();
        const erin = await scope.user("07-erin");
        const json = (method: string, body: unknown) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const created = await scope.api("/api/admin/agents", json("POST", { name: `v04 Lifecycle ${scope.runId}` }), admin);
        const agentId = String(created.body.id);
        scope.adoptAgent(agentId);

        const first = await scope.createReservation(erin.cookie, { agentId, startTime: day(10), endTime: day(11) });
        step(records, "1 POST [10:00,11:00) on the new Agent", "201, CONFIRMED", show(first), first.status === 201 && first.body.status === "CONFIRMED");

        const off = await scope.api(`/api/admin/agents/${agentId}`, json("PATCH", { isActive: false }), admin);
        step(records, "2 Admin PATCH isActive=false", "200, isActive false", show(off), off.status === 200 && off.body.isActive === false);
        const list = await scope.api("/api/agents");
        const listedIds = Array.isArray(list.body) ? (list.body as unknown as Array<{ id: string }>).map((agent) => agent.id) : [];
        step(records, "3 GET /api/agents", "the Agent is not listed", `listed=${listedIds.includes(agentId)}`, !listedIds.includes(agentId));
        const blocked = await scope.createReservation(erin.cookie, { agentId, startTime: day(12), endTime: day(13) });
        step(records, "4 POST [12:00,13:00) on the inactive Agent", "404", show(blocked), blocked.status === 404);
        const availability = await scope.api(`/api/availability?agentId=${agentId}&startTime=${encodeURIComponent(day(12))}&endTime=${encodeURIComponent(day(13))}`);
        step(records, "5 GET availability [12:00,13:00)", "UNAVAILABLE", show(availability), availability.body.availability === "UNAVAILABLE");
        const history = await readReservation(String(first.body.id));
        step(records, "6 read the earlier Reservation", `CONFIRMED [${day(10)}, ${day(11)}) preserved`, describe(history),
          describe(history) === `CONFIRMED [${day(10)}, ${day(11)})`);

        const on = await scope.api(`/api/admin/agents/${agentId}`, json("PATCH", { isActive: true, requiresApproval: true }), admin);
        step(records, "7 Admin PATCH isActive=true, requiresApproval=true", "200", show(on), on.status === 200 && on.body.isActive === true && on.body.requiresApproval === true);
        const pending = await scope.createReservation(erin.cookie, { agentId, startTime: day(12), endTime: day(13) });
        step(records, "8 POST [12:00,13:00) again", "201, PENDING_APPROVAL", show(pending), pending.status === 201 && pending.body.status === "PENDING_APPROVAL");
        const rows = await readAgentReservations(agentId);
        step(records, "9 read committed rows of the Agent", `CONFIRMED [${day(10)}, ${day(11)}); PENDING_APPROVAL [${day(12)}, ${day(13)})`,
          rows.map(describe).join("; "),
          rows.map(describe).join("; ") === `CONFIRMED [${day(10)}, ${day(11)}); PENDING_APPROVAL [${day(12)}, ${day(13)})`);
      }),
    );
  } finally {
    await scope.cleanup();
  }

  console.log("\nSummary");
  for (const result of results) console.log(`  ${result.id}: ${result.verdict}`);
  const failed = results.length !== 7 || results.some((result) => result.verdict !== "PASS");
  console.log(failed ? "\nv0.4 acceptance FAILED" : "\nv0.4 acceptance PASSED");
  if (failed) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("\nv0.4 acceptance FAILED (harness error)");
    console.error(error);
    process.exitCode = 1;
  })
  .finally(disconnect);
