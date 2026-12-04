export type ReservationStatus =
  | "PENDING_APPROVAL"
  | "CONFIRMED"
  | "REJECTED"
  | "CANCELLED"
  | "EXPIRED";

export interface TimeInterval {
  startTime: Date;
  endTime: Date;
}

export interface PolicyActor {
  id: string;
  role: "USER" | "ADMIN";
}

export interface CancellableReservation {
  userId: string;
  status: ReservationStatus;
  startTime: Date;
}

export interface EditableReservation {
  userId: string;
  agentId: string;
  status: ReservationStatus;
  startTime: Date;
  endTime: Date;
}

export interface ReservationTarget {
  agentId: string;
  startTime: Date;
  endTime: Date;
}

export type CancelPlan = "CANCEL" | "ALREADY_CANCELLED" | "EXPIRE";
export type DecisionPlan = "EXPIRE" | "REJECT" | "CONFIRM_CHECKS";
export type EditPlan = "NOTE_ONLY" | "REVALIDATE";

/** Domain reasons for a refused lifecycle step; adapters map them to transport codes. */
export type ReservationRuleCode =
  | "NOT_OWNER"
  | "QUOTA_EXCEEDED"
  | "INVALID_STATE"
  | "AFTER_START"
  | "START_IN_PAST"
  | "NOT_SLOT_ALIGNED"
  | "DURATION_EXCEEDED"
  | "AGENT_INACTIVE"
  | "AGENT_UNAVAILABLE"
  | "APPROVAL_REQUIRED";

export class ReservationRuleViolation extends Error {
  code: ReservationRuleCode;

  constructor(code: ReservationRuleCode, message: string) {
    super(message);
    this.name = "ReservationRuleViolation";
    this.code = code;
  }
}

/**
 * BR-01: bounds an existing interval must satisfy to overlap `interval`
 * under half-open [start, end) semantics. Single source for the in-memory
 * check below and for the persistence query in reservation-service.
 */
export function overlapBounds(interval: TimeInterval): { startsBefore: Date; endsAfter: Date } {
  return { startsBefore: interval.endTime, endsAfter: interval.startTime };
}

/** BR-01 / BR-02: half-open intervals [start, end) overlap. */
export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  const bounds = overlapBounds(b);
  return a.startTime < bounds.startsBefore && a.endTime > bounds.endsAfter;
}

/** v0.2 change (OP-01): Agent configuration decides the first state of a new Reservation. */
export function initialStatus(agent: { requiresApproval: boolean }): ReservationStatus {
  return agent.requiresApproval ? "PENDING_APPROVAL" : "CONFIRMED";
}

/** REQ-12: a pending Reservation expires once currentTime >= startTime. */
export function isPendingExpired(
  reservation: { status: ReservationStatus; startTime: Date },
  now: Date,
): boolean {
  return reservation.status === "PENDING_APPROVAL" && now >= reservation.startTime;
}

/** BR-06: a new Reservation must start strictly after currentTime. */
export function assertStartsInFuture(interval: { startTime: Date }, now: Date): void {
  if (interval.startTime <= now) {
    throw new ReservationRuleViolation(
      "START_IN_PAST",
      "Reservation must start after the current time",
    );
  }
}

/** BR-07 (v0.3, CR-08): length of one slot of the reservation grid. */
export const SLOT_MINUTES = 15;

/** BR-07 (v0.3, CR-08): longest allowed new Reservation; exactly this length is allowed. */
export const MAX_DURATION_MINUTES = 4 * 60;

const MINUTE_MS = 60 * 1000;

/**
 * BR-07: an instant lies on the 15-minute grid in UTC. Every real-world offset is a
 * multiple of 15 minutes, so this also holds in the client's local time.
 */
export function isSlotAligned(instant: Date): boolean {
  return instant.getTime() % (SLOT_MINUTES * MINUTE_MS) === 0;
}

/**
 * BR-07: a new Reservation lies on the slot grid and lasts at most MAX_DURATION_MINUTES.
 * Checked by Create only, after BR-01/BR-06; stored Reservations are never re-validated.
 */
export function assertSlotGranularity(interval: TimeInterval): void {
  if (!isSlotAligned(interval.startTime) || !isSlotAligned(interval.endTime)) {
    throw new ReservationRuleViolation(
      "NOT_SLOT_ALIGNED",
      `startTime and endTime must lie on the ${SLOT_MINUTES}-minute grid (UTC, no seconds)`,
    );
  }
  if (interval.endTime.getTime() - interval.startTime.getTime() > MAX_DURATION_MINUTES * MINUTE_MS) {
    throw new ReservationRuleViolation(
      "DURATION_EXCEEDED",
      `A Reservation may last at most ${MAX_DURATION_MINUTES / 60} hours`,
    );
  }
}

/** BR-04: active Reservations must stay below the User limit before a new one. */
export function assertWithinQuota(activeCount: number, maxReservations: number): void {
  if (activeCount >= maxReservations) {
    throw new ReservationRuleViolation(
      "QUOTA_EXCEEDED",
      `User already has ${activeCount} active reservation(s), the maximum is ${maxReservations}`,
    );
  }
}

/** REQ-08 + BR-03 + REQ-12: decides what a cancel request does to a Reservation. */
export function planCancel(
  reservation: CancellableReservation,
  actor: PolicyActor,
  now: Date,
): CancelPlan {
  if (actor.id !== reservation.userId && actor.role !== "ADMIN") {
    throw new ReservationRuleViolation("NOT_OWNER", "Actor is not authorized to cancel this Reservation");
  }
  if (reservation.status === "CANCELLED") return "ALREADY_CANCELLED";
  if (isPendingExpired(reservation, now)) return "EXPIRE";
  if (reservation.status !== "CONFIRMED" && reservation.status !== "PENDING_APPROVAL") {
    throw new ReservationRuleViolation(
      "INVALID_STATE",
      `Reservation in state ${reservation.status} cannot be cancelled`,
    );
  }
  if (now >= reservation.startTime) {
    throw new ReservationRuleViolation("AFTER_START", "Reservation cannot be cancelled at or after startTime");
  }
  return "CANCEL";
}

/**
 * REQ-09 / REQ-11 / REQ-12: first phase of Approve/Reject. Needs no database
 * state besides the Reservation itself. `CONFIRM_CHECKS` means the caller must
 * still verify Agent activity and overlap with {@link assertCanConfirm}.
 */
export function planDecision(
  reservation: { status: ReservationStatus; startTime: Date },
  decision: "APPROVE" | "REJECT",
  now: Date,
): DecisionPlan {
  if (reservation.status !== "PENDING_APPROVAL") {
    throw new ReservationRuleViolation(
      "INVALID_STATE",
      `Reservation is ${reservation.status}, not PENDING_APPROVAL`,
    );
  }
  if (now >= reservation.startTime) return "EXPIRE";
  return decision === "REJECT" ? "REJECT" : "CONFIRM_CHECKS";
}

/** BR-02: an overlapping CONFIRMED Reservation blocks both Create and Approve. */
export function assertNoConfirmedOverlap(
  hasConfirmedOverlap: boolean,
  message = "Agent is not free in the requested time window",
): void {
  if (hasConfirmedOverlap) {
    throw new ReservationRuleViolation("AGENT_UNAVAILABLE", message);
  }
}

/**
 * UC4 / REQ-14 (v0.4): first phase of Edit. Only the owner may edit a future CONFIRMED
 * Reservation. A change of the note alone keeps Agent and interval and needs no rule check;
 * a new Agent or interval is `REVALIDATE`: the caller applies BR-06, BR-07, BR-05, BR-08
 * and BR-02 to the target exactly as Create would, excluding the edited Reservation itself.
 */
export function planEdit(
  reservation: EditableReservation,
  target: ReservationTarget,
  actor: PolicyActor,
  now: Date,
): EditPlan {
  if (actor.id !== reservation.userId) {
    throw new ReservationRuleViolation("NOT_OWNER", "Only the owner may edit this Reservation");
  }
  if (reservation.status !== "CONFIRMED") {
    throw new ReservationRuleViolation(
      "INVALID_STATE",
      `Reservation in state ${reservation.status} cannot be edited`,
    );
  }
  if (now >= reservation.startTime) {
    throw new ReservationRuleViolation("AFTER_START", "Reservation cannot be edited at or after startTime");
  }
  const unchanged =
    target.agentId === reservation.agentId &&
    target.startTime.getTime() === reservation.startTime.getTime() &&
    target.endTime.getTime() === reservation.endTime.getTime();
  return unchanged ? "NOTE_ONLY" : "REVALIDATE";
}

/**
 * BR-08 (v0.4): an edit that changes Agent or interval must not bypass approval. When the
 * target Agent requires approval the User cancels and creates a new request instead.
 */
export function assertEditNeedsNoApproval(targetRequiresApproval: boolean): void {
  if (targetRequiresApproval) {
    throw new ReservationRuleViolation(
      "APPROVAL_REQUIRED",
      "The target Agent requires approval; cancel this Reservation and create a new request",
    );
  }
}

/** REQ-09 + BR-02 / BR-05: second phase of Approve, evaluated against current state. */
export function assertCanConfirm(agentIsActive: boolean, hasConfirmedOverlap: boolean): void {
  if (!agentIsActive) {
    throw new ReservationRuleViolation("AGENT_INACTIVE", "Agent is inactive; approval rejected");
  }
  assertNoConfirmedOverlap(hasConfirmedOverlap, "Agent is no longer available; approval rejected");
}
