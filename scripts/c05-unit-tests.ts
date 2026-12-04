import assert from "node:assert/strict";
import { readAgentFields } from "../src/lib/agent-fields";
import { beginLoginAttempt, clearLoginFailures } from "../src/lib/login-throttle";
import { parseInstant, parseInterval, readReservationFields } from "../src/lib/request-body";
import {
  assertCanConfirm,
  assertEditNeedsNoApproval,
  assertNoConfirmedOverlap,
  assertSlotGranularity,
  assertStartsInFuture,
  assertWithinQuota,
  initialStatus,
  intervalsOverlap,
  isSlotAligned,
  MAX_DURATION_MINUTES,
  overlapBounds,
  planCancel,
  planDecision,
  planEdit,
  ReservationRuleViolation,
  SLOT_MINUTES,
  type ReservationRuleCode,
} from "../src/lib/reservation-policy";

const at = (hour: number) => new Date(Date.UTC(2026, 9, 20, hour));
const utc = (iso: string) => new Date(iso);
const span = (start: string, end: string) => ({ startTime: utc(start), endTime: utc(end) });
const owner = { id: "u1", role: "USER" as const };
const stranger = { id: "u2", role: "USER" as const };
const admin = { id: "a1", role: "ADMIN" as const };

function expectViolation(work: () => unknown, code: ReservationRuleCode, pattern: RegExp) {
  assert.throws(work, (error) => {
    assert.ok(error instanceof ReservationRuleViolation, "expected ReservationRuleViolation");
    assert.equal(error.code, code);
    assert.match(error.message, pattern);
    return true;
  });
}

const cases: Array<[string, () => void]> = [
  // DD-T1 — BR-01: half-open intervals
  ["overlap: intersecting intervals overlap", () => {
    assert.equal(intervalsOverlap({ startTime: at(9), endTime: at(11) }, { startTime: at(10), endTime: at(12) }), true);
  }],
  ["overlap: touching boundary [9,10) and [10,11) does not overlap", () => {
    assert.equal(intervalsOverlap({ startTime: at(9), endTime: at(10) }, { startTime: at(10), endTime: at(11) }), false);
    assert.equal(intervalsOverlap({ startTime: at(10), endTime: at(11) }, { startTime: at(9), endTime: at(10) }), false);
  }],
  ["overlap: containment overlaps", () => {
    assert.equal(intervalsOverlap({ startTime: at(8), endTime: at(14) }, { startTime: at(10), endTime: at(11) }), true);
  }],
  ["overlap: query bounds are strict (startTime < end, endTime > start)", () => {
    // reservation-service builds the CONFIRMED-overlap query from these bounds with lt/gt.
    assert.deepEqual(overlapBounds({ startTime: at(10), endTime: at(11) }), { startsBefore: at(11), endsAfter: at(10) });
  }],

  // DD-T2 — v0.2 OP-01 change: initial state
  ["initialStatus: approval agent starts PENDING_APPROVAL, others CONFIRMED", () => {
    assert.equal(initialStatus({ requiresApproval: true }), "PENDING_APPROVAL");
    assert.equal(initialStatus({ requiresApproval: false }), "CONFIRMED");
  }],

  // DD-T3 — BR-04: quota
  ["quota: below limit passes, at limit fails (QUOTA_EXCEEDED)", () => {
    assert.doesNotThrow(() => assertWithinQuota(1, 2));
    expectViolation(() => assertWithinQuota(2, 2), "QUOTA_EXCEEDED", /maximum is 2/);
  }],

  // DD-T4 — REQ-08 / BR-03 / REQ-12: cancel transitions
  ["cancel: owner cancels CONFIRMED before startTime", () => {
    assert.equal(planCancel({ userId: "u1", status: "CONFIRMED", startTime: at(10) }, owner, at(9)), "CANCEL");
  }],
  ["cancel: cancellation exactly at startTime is rejected (AFTER_START)", () => {
    expectViolation(
      () => planCancel({ userId: "u1", status: "CONFIRMED", startTime: at(10) }, owner, at(10)),
      "AFTER_START",
      /at or after startTime/,
    );
  }],
  ["cancel: repeated cancel is idempotent", () => {
    assert.equal(planCancel({ userId: "u1", status: "CANCELLED", startTime: at(10) }, owner, at(11)), "ALREADY_CANCELLED");
  }],
  ["cancel: stranger is refused (NOT_OWNER), admin may cancel", () => {
    const reservation = { userId: "u1", status: "CONFIRMED" as const, startTime: at(10) };
    expectViolation(() => planCancel(reservation, stranger, at(9)), "NOT_OWNER", /not authorized/);
    assert.equal(planCancel(reservation, admin, at(9)), "CANCEL");
  }],
  ["cancel: stale PENDING_APPROVAL at startTime expires instead of failing", () => {
    assert.equal(planCancel({ userId: "u1", status: "PENDING_APPROVAL", startTime: at(10) }, owner, at(10)), "EXPIRE");
  }],
  ["cancel: terminal states REJECTED/EXPIRED cannot be cancelled (INVALID_STATE)", () => {
    for (const status of ["REJECTED", "EXPIRED"] as const) {
      expectViolation(() => planCancel({ userId: "u1", status, startTime: at(10) }, owner, at(9)), "INVALID_STATE", /cannot be cancelled/);
    }
  }],

  // DD-T5 — REQ-09 / REQ-11 / REQ-12: decision planning
  ["decision: only PENDING_APPROVAL can be decided (INVALID_STATE)", () => {
    expectViolation(() => planDecision({ status: "CONFIRMED", startTime: at(10) }, "APPROVE", at(9)), "INVALID_STATE", /not PENDING_APPROVAL/);
  }],
  ["decision: at startTime pending expires regardless of decision", () => {
    assert.equal(planDecision({ status: "PENDING_APPROVAL", startTime: at(10) }, "APPROVE", at(10)), "EXPIRE");
    assert.equal(planDecision({ status: "PENDING_APPROVAL", startTime: at(10) }, "REJECT", at(10)), "EXPIRE");
  }],
  ["decision: before startTime REJECT is final, APPROVE needs confirm checks", () => {
    assert.equal(planDecision({ status: "PENDING_APPROVAL", startTime: at(10) }, "REJECT", at(9)), "REJECT");
    assert.equal(planDecision({ status: "PENDING_APPROVAL", startTime: at(10) }, "APPROVE", at(9)), "CONFIRM_CHECKS");
  }],

  // DD-T6 — REQ-09 / BR-02 / BR-05: confirm preconditions
  ["confirm: inactive agent and later overlap are refused; activity is checked first", () => {
    assert.doesNotThrow(() => assertCanConfirm(true, false));
    expectViolation(() => assertCanConfirm(false, false), "AGENT_INACTIVE", /inactive/);
    expectViolation(() => assertCanConfirm(true, true), "AGENT_UNAVAILABLE", /no longer available/);
    expectViolation(() => assertCanConfirm(false, true), "AGENT_INACTIVE", /inactive/);
  }],

  // DD-T7 — BR-02: Create and Approve share one overlap rule
  ["overlap rule: Create reports AGENT_UNAVAILABLE with its own message", () => {
    assert.doesNotThrow(() => assertNoConfirmedOverlap(false));
    expectViolation(() => assertNoConfirmedOverlap(true), "AGENT_UNAVAILABLE", /not free/);
  }],

  // DD-T8 — BR-06: a new Reservation starts strictly in the future
  ["future start: startTime at or before now is refused (START_IN_PAST)", () => {
    assert.doesNotThrow(() => assertStartsInFuture({ startTime: at(10) }, at(9)));
    expectViolation(() => assertStartsInFuture({ startTime: at(10) }, at(10)), "START_IN_PAST", /after the current time/);
    expectViolation(() => assertStartsInFuture({ startTime: at(9) }, at(10)), "START_IN_PAST", /after the current time/);
  }],

  // DD-T9 — BR-07 (v0.3, CR-08): 15-minute UTC grid and at most 4 hours
  ["slot granularity: grid is 15 minutes and the maximum is 240 minutes", () => {
    assert.equal(SLOT_MINUTES, 15);
    assert.equal(MAX_DURATION_MINUTES, 240);
  }],
  ["slot granularity: aligned intervals pass, including the shortest slot and exactly 4 h", () => {
    assert.doesNotThrow(() => assertSlotGranularity(span("2035-01-16T10:00:00Z", "2035-01-16T10:15:00Z")));
    assert.doesNotThrow(() => assertSlotGranularity(span("2035-01-16T10:45:00Z", "2035-01-16T11:30:00Z")));
    assert.doesNotThrow(() => assertSlotGranularity(span("2035-01-16T12:00:00Z", "2035-01-16T16:00:00Z")));
  }],
  ["slot granularity: minute, second and millisecond misalignment is NOT_SLOT_ALIGNED", () => {
    expectViolation(() => assertSlotGranularity(span("2035-01-16T10:07:00Z", "2035-01-16T11:00:00Z")), "NOT_SLOT_ALIGNED", /15-minute/);
    expectViolation(() => assertSlotGranularity(span("2035-01-16T10:00:00Z", "2035-01-16T10:52:00Z")), "NOT_SLOT_ALIGNED", /15-minute/);
    expectViolation(() => assertSlotGranularity(span("2035-01-16T10:00:30Z", "2035-01-16T11:00:00Z")), "NOT_SLOT_ALIGNED", /15-minute/);
    expectViolation(() => assertSlotGranularity(span("2035-01-16T10:00:00.001Z", "2035-01-16T11:00:00Z")), "NOT_SLOT_ALIGNED", /15-minute/);
  }],
  ["slot granularity: longer than 4 h is DURATION_EXCEEDED (4:15 and 72 h)", () => {
    expectViolation(() => assertSlotGranularity(span("2035-01-16T12:00:00Z", "2035-01-16T16:15:00Z")), "DURATION_EXCEEDED", /at most 4 hours/);
    expectViolation(() => assertSlotGranularity(span("2035-01-14T00:00:00Z", "2035-01-17T00:00:00Z")), "DURATION_EXCEEDED", /at most 4 hours/);
  }],
  ["slot granularity: misalignment is reported before excessive duration", () => {
    expectViolation(() => assertSlotGranularity(span("2035-01-16T10:07:00Z", "2035-01-16T20:00:00Z")), "NOT_SLOT_ALIGNED", /15-minute/);
  }],
  ["slot granularity: alignment is judged on the instant, whatever the offset", () => {
    assert.equal(isSlotAligned(utc("2035-01-16T19:45:00+05:45")), true);
    assert.equal(isSlotAligned(utc("2035-01-16T15:30:00+05:30")), true);
    assert.equal(isSlotAligned(utc("2035-01-16T11:00:00+01:00")), true);
    assert.equal(isSlotAligned(utc("2035-01-16T11:07:00+01:00")), false);
  }],

  // Adapter — BR-01 input format: explicit offset required, start < end
  ["interval input: offsets required, start < end", () => {
    assert.equal(parseInstant("2030-01-01T10:00:00Z")?.toISOString(), "2030-01-01T10:00:00.000Z");
    assert.equal(parseInstant("2030-01-01T11:00:00+01:00")?.toISOString(), "2030-01-01T10:00:00.000Z");
    assert.equal(parseInstant("2030-01-01T10:00:00"), null);
    assert.equal(parseInstant("2030-01-01"), null);
    assert.equal(parseInstant("not a date"), null);
    assert.equal(parseInstant("2030-02-31T10:00:00Z"), null);
    assert.equal(parseInstant("2030-01-01T24:00Z"), null);
    assert.ok(parseInstant("2028-02-29T10:00Z"));
    assert.equal(parseInterval("2030-01-01T10:00Z", "2030-01-01T10:00Z"), null);
    assert.ok(parseInterval("2030-01-01T10:00Z", "2030-01-01T11:00Z"));
  }],

  // Adapter — login throttle: five failures lock the email until the window ends
  ["login throttle: 5 attempts pass, 6th is locked; success or window end unlocks", () => {
    const email = "throttle@test.local";
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i += 1) assert.equal(beginLoginAttempt(email, t0), 0);
    assert.equal(beginLoginAttempt(email, t0), 15 * 60);
    assert.equal(beginLoginAttempt(email, t0 + 15 * 60 * 1000), 0);
    clearLoginFailures(email);
    for (let i = 0; i < 5; i += 1) beginLoginAttempt(email, t0);
    clearLoginFailures(email);
    assert.equal(beginLoginAttempt(email, t0), 0);
  }],

  // v0.4 — UC4 / OP-06 Edit (planEdit, BR-08)
  ["edit: only the owner may edit; an Admin is not the owner", () => {
    const reservation = { userId: "u1", agentId: "g1", status: "CONFIRMED" as const, startTime: at(10), endTime: at(11) };
    const target = { agentId: "g1", startTime: at(12), endTime: at(13) };
    assert.equal(planEdit(reservation, target, owner, at(8)), "REVALIDATE");
    expectViolation(() => planEdit(reservation, target, stranger, at(8)), "NOT_OWNER", /owner/);
    expectViolation(() => planEdit(reservation, target, admin, at(8)), "NOT_OWNER", /owner/);
  }],
  ["edit: only a CONFIRMED Reservation strictly before startTime is editable", () => {
    const base = { userId: "u1", agentId: "g1", startTime: at(10), endTime: at(11) };
    const target = { agentId: "g1", startTime: at(12), endTime: at(13) };
    for (const status of ["PENDING_APPROVAL", "CANCELLED", "REJECTED", "EXPIRED"] as const) {
      expectViolation(() => planEdit({ ...base, status }, target, owner, at(8)), "INVALID_STATE", new RegExp(status));
    }
    expectViolation(() => planEdit({ ...base, status: "CONFIRMED" }, target, owner, at(10)), "AFTER_START", /startTime/);
    assert.equal(planEdit({ ...base, status: "CONFIRMED" }, target, owner, new Date(at(10).getTime() - 1)), "REVALIDATE");
  }],
  ["edit: same Agent and interval is NOTE_ONLY, any other change is REVALIDATE", () => {
    const reservation = { userId: "u1", agentId: "g1", status: "CONFIRMED" as const, startTime: at(10), endTime: at(11) };
    assert.equal(planEdit(reservation, { agentId: "g1", startTime: at(10), endTime: at(11) }, owner, at(8)), "NOTE_ONLY");
    assert.equal(planEdit(reservation, { agentId: "g2", startTime: at(10), endTime: at(11) }, owner, at(8)), "REVALIDATE");
    assert.equal(planEdit(reservation, { agentId: "g1", startTime: at(10), endTime: at(12) }, owner, at(8)), "REVALIDATE");
  }],
  ["edit: BR-08 an approval-required target Agent is APPROVAL_REQUIRED", () => {
    assert.doesNotThrow(() => assertEditNeedsNoApproval(false));
    expectViolation(() => assertEditNeedsNoApproval(true), "APPROVAL_REQUIRED", /approval/);
  }],
  ["adapter: Create/Edit fields share BR-01 parsing, 500-char note and empty note = none", () => {
    const valid = readReservationFields({ agentId: "g1", startTime: "2035-01-01T10:00Z", endTime: "2035-01-01T11:00Z", note: "" });
    assert.ok(valid.ok && valid.note === undefined);
    assert.equal(readReservationFields({ startTime: "2035-01-01T10:00Z", endTime: "2035-01-01T11:00Z" }).ok, false);
    assert.equal(readReservationFields({ agentId: "g1", startTime: "2035-01-01T10:00", endTime: "2035-01-01T11:00Z" }).ok, false);
    assert.equal(readReservationFields({ agentId: "g1", startTime: "2035-01-01T10:00Z", endTime: "2035-01-01T11:00Z", note: "x".repeat(501) }).ok, false);
  }],

  // v0.4 — UC5 / OP-07 Agent administration (transport validation)
  ["adapter: Agent fields require a 2–100 char name on create and typed flags", () => {
    assert.equal(readAgentFields({}, true).ok, false);
    assert.equal(readAgentFields({ name: "A" }, true).ok, false);
    assert.equal(readAgentFields({ name: "x".repeat(101) }, true).ok, false);
    assert.equal(readAgentFields({ name: "Agent", isActive: "yes" }, true).ok, false);
    assert.equal(readAgentFields({ name: "Agent", description: "x".repeat(501) }, true).ok, false);
    const created = readAgentFields({ name: "  Batch Runner ", requiresApproval: true }, true);
    assert.ok(created.ok && created.name === "Batch Runner" && created.requiresApproval === true);
    const cleared = readAgentFields({ description: "" }, false);
    assert.ok(cleared.ok && cleared.description === null && cleared.name === undefined);
  }],
];

let failed = 0;
for (const [name, work] of cases) {
  try {
    work();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}

if (failed > 0) {
  console.error(`C05 unit tests FAILED: ${failed}/${cases.length}`);
  process.exit(1);
}
console.log(`C05 unit tests PASSED: ${cases.length}/${cases.length}`);
