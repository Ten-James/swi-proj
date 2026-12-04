# C06 — Naše hodnocení týmu TaksiRezervuj

> **Cvičení:** C06 · **Platí pro:** hodnocený commit `4a23ff7c63fd859fed42b4d523e1f053468f968e` projektu TaksiRezervuj · **Stav:** historický záznam (2026-10-20)

Hodnocení, které náš tým (IND0040) vypracoval pro projekt jiného týmu. Text je převzat beze
změny v jazyce, ve kterém byl odevzdán (angličtina). Cesty v textu (`SPEC`, `RS`, …) odkazují do
repozitáře hodnoceného týmu. Vypořádání (owner disposition) vyplňuje hodnocený tým; v
našem repozitáři není. Hodnocení, které jsme dostali my, je v [c06-assessment.md](c06-assessment.md).

## Hodnocení (originál, anglicky)

### Project

```text
Reviewing team: IND0040
Assessed team: <fill in> (project TaksiRezervuj)
Project: TaksiRezervuj – taxi reservation system (Spring Boot 4.1.1 / Java 25 / H2 backend,
  React + Vite frontend)
Assessed commit/tag: 4a23ff7c63fd859fed42b4d523e1f053468f968e
Date: 2026-10-20
```

### Status

`YES / PARTLY / NO / N/A`

Every row must include Evidence.

Review basis: Review of `docs/`, `src/` and `frontend/`; the test suite was executed once (see B2).
Path aliases: 
- `SPEC` = docs/1-full-specs-for-every-base-operation.md
- `BR` = docs/baseline-v01/8-rules-and-invariances.md
- `ARCH` = docs/architecture-and-decisions.md
- `EVID` = docs/evidence-and-evolution.md
- `RS` = src/main/java/cz/vsb/taksirezervuj/reservation/ReservationService.java · other Java files are cited by class name.

### Baseline

| ID | Answer | Evidence / comment |
|---|---|---|
| B1 Same identified baseline for docs/code/tests | PARTLY | The spec exists only as baseline v0.1 (`docs/baseline-v01/`, `reservation-state-diagram.puml:2`) with no explicit "accepted by team" mark. There is no v0.2 (C02 change, approval workflow), which the team notes itself (`ARCH:15`). C03 Part A references match this code (spot-checked `RS:102-126`, `ReservationController:52-55`, `ApiExceptionHandler:10-16`, `Reservation:40-48`). The C05 DD and its 5 derived tests describe code that is not in this snapshot (see D2, D4). |
| B2 Relevant product or tests can be executed | YES | Build: Gradle wrapper 9.7.1, Spring Boot 4.1.1, Java 25 toolchain (`build.gradle`). Data: in-memory H2 with demo users, 1 driver and 2 vehicles seeded at startup (`application.yaml:5,11`, `AuthConfiguration:60-74`). The README gives the backend, frontend and test commands. Suite: 4 tests in 3 classes. One `./gradlew test` run in the reviewer environment, before switching to a static-only review: BUILD SUCCESSFUL, 4/4 passed. Note: `frontend/package.json` pins every dependency to `latest` (a lockfile is present). |

### C02 — Engineering Specification

Selected operation: OP-02 — Check Availability (`SPEC:65-120`)

Selected business rule / invariant: BR-02 — Exclusive Resource invariant for driver and vehicle, using BR-01 `[start,end)` (`BR:11-20`)

| ID | Answer | Evidence / comment |
|---|---|---|
| R1 Operation: input + precondition + postcondition/state | PARTLY | Explicit: preconditions (start not in the past, passengers ≥ 1), postcondition (a result only, nothing persisted) and state change (none) (`SPEC:79-88`). Inconsistent input: R1 takes pickup time + passenger count (`SPEC:72`). Main step 3 derives the window as start + "estimated ride duration (with buffer)" and never defines the estimate (`SPEC:99`). OP-01 (`SPEC:19`) and the API (`ReservationController:35-37`) use an explicit end time. Contradiction: R3 lists "time in the past" as a reason for "unavailable" (`SPEC:74`), but the alternative flow calls it a validation error, not "unavailable" (`SPEC:105`). Rationale/source is empty and the TBD template text is still there (`SPEC:117-120`). |
| R2 Business rule/invariant is unambiguous | YES | BR-02 is precise. Two CONFIRMED reservations that share a driver or a vehicle must not overlap in `[start,end)`, and each CONFIRMED reservation has exactly one driver + vehicle pair. Overlap comes from BR-01, including the back-to-back example (`BR:8`). Minor: the OP slices restate rules in their own words instead of citing BR IDs (`SPEC:90-94`). The stricter blocking policy (WFC also blocks) appears only in OP-02 step 5 and the activity diagram (`SPEC:101`, `activity-check-availability.puml:12`). |
| R3 Operation/rule is consistent with state model | PARTLY | The Reservation lifecycle is consistent: WFC/CONFIRMED block, DRAFT/CANCELLED do not (`reservation-state-diagram.puml`, `SPEC:101,109`). The driver state model is not. It is one global lifecycle UNAVAILABLE → AVAILABLE → AWAITING_CONFIRMATION → ASSIGNED/AVAILABLE (`intent-and-change.md:43`), and BR-04 offers rides only to an AVAILABLE driver (`BR:49`). OP-02, however, excludes a driver only for an overlapping WFC/CONFIRMED reservation or status UNAVAILABLE (`SPEC:76,101`), and BR-04 itself says ASSIGNED "pre daný časový úsek" (= for that time slot). Neither model has a transition out of ASSIGNED when a ride ends. |
| R4 Implementation matches specified semantics | NO | Matches the spec: half-open overlap check (`RS:165-167`), blocking set WFC + CONFIRMED (`RS:21-22`), capacity → `CAPACITY` (`RS:40-42`), read-only transaction (`RS:37`). The core exclusion rule is wrong. `findAvailablePair` uses only drivers whose global status is AVAILABLE (`RS:145`). Create sets AWAITING_CONFIRMATION (`RS:74`), confirm sets ASSIGNED (`RS:98`), and only cancel resets the driver (`RS:121-124`). With the single seeded driver (`AuthConfiguration:66-69`), every query after the first reservation returns `{available:false, reason:"OCCUPIED"}` for any time window (→ F1). |
| R5 Suitable verification evidence exists | NO | No test calls `/api/reservations/availability` (grep of `src/test`: no hits). `EVID` has no C02 evidence section (C02 §15 asks for executed verification examples, mismatches and the commit/tag). The OP-02 examples (`SPEC:111-115`) have no positive case for a non-overlapping or back-to-back window (BR-01, `BR:8`). That is exactly the case that would expose F1. |

### C03 — Architecture

Selected responsibility: OP-04 cancellation decision + lifecycle transition (authorize, check BR-03, set CANCELLED, release the driver)

Selected interaction: Cancel Reservation call path as mapped in C03 Part A (A2/A7): UI → BearerTokenFilter → ReservationController.cancel → ReservationService.cancel → JPA repositories (H2); 403/409 via ApiExceptionHandler

Selected ADR/decision: The repository has no ADR (C03 step F was not delivered). Assessed instead: the recorded concurrency decision "synchronized + @Transactional, kept for the baseline, valid within one JVM" (`ARCH:367`, `EVID:58`)

| ID | Answer | Evidence / comment |
|---|---|---|
| A1 Responsibility + owner are explicit | PARTLY | The AS-IS owner is explicit: `ReservationService.cancel` decides and executes the transition (`ARCH:64-75`). Target owners exist only at DD level (C05 table `ARCH:166-177`: CancellationPolicy decides, ReservationService orchestrates, AssignmentReleaser releases). The architecture-level outputs are missing (C2 responsibility table, G2 TO-BE view with `owns:`, G3 transition ownership). As a result, no architectural element owns the Reservation lifecycle or the driver state. |
| A2 Actual code ownership matches architecture | PARTLY | The code matches the AS-IS description (A2/A5 references verified). It does not match the intended ownership. Decision logic and driver release are inline in `ReservationService.cancel` (`RS:106-119`, `RS:121-124`). No lifecycle owner exists: `Reservation.setStatus` is public (`Reservation:81-83`) and three service methods call it (`RS:73,97,120`), and `DriverProfile.setStatus` is used the same way (`RS:74,98,123`). The team records this gap itself (`ARCH:366`). |
| A3 Dynamic interaction matches actual call path | YES | The A2 table and A7 diagram (`ARCH:17-28,86-112`) follow the real path: `frontend/src/main.jsx:181-190` → `BearerTokenFilter:30-39` / `AuthConfiguration:41-44` → `ReservationController:52-55` → `RS:102-126` (+ `currentUser` `RS:181-187`) → repositories; 403 via `ApiExceptionHandler:13-16`. Minor issues: the DB is drawn as an "External JPA database" (`ARCH:97`), but it is in-process H2 (`application.yaml:5`). The prose at `ARCH:40` says the driver release has no evidence, but it is at `RS:121-124`. C03 has no design sequence diagram (H1), and the C05 TO-BE sequence does not match the code (see D2). |
| A4 ADR/decision matches current implementation | PARTLY | The mechanism is implemented as recorded (`RS:48-49,79-80,102-103`), with no DB-level guard (grep: no `@Version`, lock or unique constraint). The decision claims check-then-act is serialized within one instance, but it is not. On the proxied `@Service` the transaction commits only after the `synchronized` method has returned and released the monitor. A second create can therefore run its availability check before that commit (H2 default READ COMMITTED) and get the same driver + vehicle, contrary to the OP-01 concurrency outcome "exactly one succeeds, the other gets the overlap result" (`SPEC:49`). This is static reasoning only; a two-thread `CountDownLatch` test against `POST /api/reservations` would reproduce it. The decision is not in ADR form (no context, drivers, alternatives or consequences). C03 parts B–M are missing: drivers, decision question, 2 alternatives, ADR, context/static/state-ownership/runtime views, H1/H2, cross-view check, AS-IS → TO-BE delta, L2 rule check, C03 evidence. |

### C04 — Quality & Measurement

Quality concern: Modifiability, "future pressure C": a new vehicle/transport type, i.e. reserving objects other than taxis (`ARCH:1-4`). The C04 assignment is not in `input/` and `docs/` has no C04 section, so this is the only quality concern the team declared.

Criterion: The team states none. The nearest statement (C05) is that cancellation and resource-release rules must not be hard-wired to taxi (driver + vehicle), and that a new type is added through a new `CancellationPolicy`/`AssignmentReleaser` implementation (`ARCH:151,172-173`).

| ID | Answer | Evidence / comment |
|---|---|---|
| Q1 Criterion is actually evaluable | PARTLY | It could become a binary check, e.g. "adding a 2nd object type changes no existing class except wiring; `ReservationService` has no dependency on `DriverProfile`/`DriverStatus`/`Vehicle`". The team declares no response measure, threshold or method, and "nesmú byť zadrôtované" (= must not be hard-wired) needs interpretation. |
| Q2 Measurement evaluates the criterion in the declared context | NO | No measurement exists: `EVID` has no measurement entry and lists the point as unverified (`EVID:60`). A static check against the inferred criterion fails today. `ReservationService` depends directly on `DriverProfileRepository`, `DriverStatus` and `VehicleRepository` (`RS:25-27,74,93-98,121-124,139-155`), and the designed abstractions are not in the code (grep: no hits). |
| Q3 Decision follows the measurement result | NO | There is no measurement result, so the decision to introduce `CancellationPolicy`/`AssignmentReleaser` does not follow from data; it is a design proposal. It is not implemented, and no acceptance or reconsider rule is tied to a measured value. |

### C05 — Detailed Design & Unit Verification

Selected software unit: Cancel Reservation: `ReservationService.cancel` with the designed collaborators `CancellationPolicy`/`TaxiCancellationPolicy`, `AssignmentReleaser`, `NotificationPort`, `Clock` (`ARCH:128-368`)

| ID | Answer | Evidence / comment |
|---|---|---|
| D1 Design intent is explicit and understandable | YES | The DD covers: responsibilities (`ARCH:153-164`), ownership (`ARCH:166-177`), contracts with a decision enum (`ARCH:179-196`), class view (`ARCH:198-238`), sequence with alt branches (`ARCH:240-276`), per-operation pre/post/failure behaviour (`ARCH:278-314`). Its pseudocode fixes the order authorization → idempotency → whitelist → time (`ARCH:316-353`). Minor gaps: (1) the DD signature is `cancel(id, actorId)`, the code has `cancel(long, Authentication)`; (2) `now: Instant` meets `LocalDateTime startTime` with no time zone defined, so the BR-01 time source is still open; (3) the "after commit + retry" notification mechanism is not designed; (4) the section "DD decisions intentionally left to code" (`ARCH:355-368`) holds the design ↔ code comparison, so nothing says what is deliberately left to code. |
| D2 DD matches actual implementation | NO | None of the TO-BE elements are in `src/main` (grep for CancellationPolicy, AssignmentReleaser, NotificationPort, CancellationDecision, markCancelled, Clock: no hits). The order is still idempotency → authorization (`RS:106-114`). There is no state whitelist: `RS:115-117` re-checks CANCELLED, which is dead code after `RS:106`, and `null`, which a non-null column with a default rules out (`Reservation:43-45`). Time comes from `LocalDateTime.now()` (`RS:117`), and nothing sends notifications. The team's own table marks these NO/PARTLY → "update code" (`ARCH:357-368`), but the assessed baseline does not have the change. Because the order is unchanged, any authenticated user, whatever their role, gets the full `ReservationResponse` (pickup, destination, times, driver, vehicle) of any CANCELLED reservation (`RS:106-108,203-207`). IDs are sequential (`Reservation:18-20`), whereas `list` shows a passenger only their own reservations (`RS:128-137`). |
| D3 Unit/component tests are derivable from DD | YES | Five test cases are derived with level and target (`EVID:23-29`), two with a level rationale (`EVID:31-41`): authorization matrix, boundary `start == now` with a fixed Clock, authorization before idempotency, CONFIRMED → CANCELLED with driver release, 403 with no state change and no notification. Gap: the DD failure behaviour "a notification failure must not undo the cancellation" (`ARCH:287,314`) has no derived test in the table. |
| D4 Relevant branches/boundaries/states/failures are verified | NO | None of the 5 derived tests exists; `src/test` has 4 tests in 3 classes. The team's evidence confirms only the happy-path integration test was run (`EVID:43-44`). Not verified: FORBIDDEN/403, ALREADY_CANCELLED, RIDE_STARTED incl. `start == now`, non-cancellable state, driver release from AWAITING_CONFIRMATION/ASSIGNED, slot release, notification failure. |
| D5 Selected test has a meaningful oracle/expected result | PARTLY | Selected test: `ReservationControllerIntegrationTest.passengerCanCreateDriverCanConfirmAndPassengerCanCancelReservation` (`:28-64`). The oracle is explicit and comes from the spec (HTTP 200 + `$.status == "CANCELLED"`, `:60-63`). It ignores the unit's other postconditions (driver back to AVAILABLE, slot free, notification), so the test would still pass with a broken driver release. |

### Candidate findings

#### F1

```text
Source: C02 – OP-02 Check Availability (step 5, R5) and BR-02/BR-01 vs. implementation;
  OP-01 Create uses the same algorithm
Engineering claim: A driver/vehicle is excluded only if it has an overlapping
  WAITING_FOR_CONFIRMATION/CONFIRMED reservation in the requested window, or the driver is
  UNAVAILABLE (SPEC:76,101). Back-to-back rides do not collide (BR:8). A driver is ASSIGNED
  "pre daný časový úsek" (= for that time slot) (BR:49).
Expected: The only driver has R1 tomorrow [10:00,10:30). A query or create for next week
  [10:00,10:30) with 2 passengers returns "available" / 201 with that driver.
Observed: findAvailablePair uses only drivers whose global status is AVAILABLE (RS:145).
  Create sets AWAITING_CONFIRMATION (RS:74) and confirm sets ASSIGNED (RS:98). The only way
  back to AVAILABLE is cancel (RS:121-124), which is refused once start <= now (RS:115-119).
  Confirm is refused then too (RS:90-92), and no ride-finished transition exists.
  With the seeded data (one driver, AuthConfiguration:66-69):
  - after the first create, every availability query returns
    {available:false, reason:"OCCUPIED"} and create returns 409, for any window;
  - once an assigned ride reaches its start time, its driver never becomes AVAILABLE again,
    so no new reservation is possible until the application restarts.
  Part of the cause is in the spec: the global driver state machine (intent-and-change.md:43)
  plus BR-04 "offer only to an AVAILABLE driver" contradict OP-02 step 5.
Evidence: RS:74, 90-92, 98, 115-119, 121-124, 139-155; DriverProfile:17-19;
  AuthConfiguration:66-72; grep: DriverProfile.setStatus is called only at RS:74, 98, 123.
Verification performed: Static trace, with the seeded data, of every writer of
  DriverProfile.status and of checkAvailability/create/confirm/cancel, walking through the
  example above. Not executed (static-only review).
Result: VERIFIED FINDING
```

#### F2

```text
Source: C02 – OP-03 Confirm Reservation, rejection branch "Zamietnuť" (= Reject)
  (SPEC:128-169) vs. implementation, UI and C02 diagrams. C02 §11: the app is built
  according to baseline v0.1 and demonstrates all four core operations.
Engineering claim: The driver opens a WAITING_FOR_CONFIRMATION request and chooses
  "Potvrdiť" (= Confirm) or "Zamietnuť" (= Reject) (SPEC:128). After a rejection the
  reservation stays WAITING_FOR_CONFIRMATION, the driver goes AWAITING_CONFIRMATION →
  AVAILABLE, and the slot stays occupied "pre ďalšie potvrdenie" (= for a further
  confirmation) (SPEC:134, 145, 149-150, 166-169; driver lifecycle intent-and-change.md:43).
Expected: Reservation R is WAITING_FOR_CONFIRMATION and assigned to driver D, who is
  AWAITING_CONFIRMATION. D rejects R → success; R is still WAITING_FOR_CONFIRMATION and D is
  AVAILABLE, so D can be offered rides outside R's window.
Observed: Rejection is not implemented anywhere:
  - ReservationController maps only availability, create, confirm, cancel and list (:33-60),
    the same list as README.md:50-54; ReservationService has no reject method; grep of src/
    and frontend/src for reject|zamiet|odmiet|declin|refus: no hits;
  - the driver UI offers only "Confirm" and "Cancel" (main.jsx:226-227) and says
    "Confirm the requests assigned to you." (main.jsx:202);
  - the C02 diagrams leave it out as well: the confirm activity starts with the driver asking
    for a confirmation and has no reject decision, only failed conditions
    (activity-confirm-reservation.puml:4-26), and the driver transition AWAITING_CONFIRMATION
    → AVAILABLE is in no diagram (only the reservation state diagram exists).
  The driver's only way to decline is Cancel (the assigned driver may cancel, RS:109-111).
  That moves R to the terminal CANCELLED (RS:120) instead of keeping it
  WAITING_FOR_CONFIRMATION. If the driver does nothing, D stays AWAITING_CONFIRMATION, so
  findAvailablePair skips D for every other ride (RS:145, see F1). Once R's start time has
  passed, neither confirm (RS:90-92) nor cancel (RS:115-119) is possible, and D stays blocked.
  The spec is incomplete too. After a rejection R keeps the rejecting driver (there is no
  reassignment step), only the assigned driver may decide (SPEC:131), and confirm requires
  that driver to be AWAITING_CONFIRMATION (SPEC:140), which the rejection has just ended
  (SPEC:150). R therefore keeps blocking the slot (SPEC:101) with no path to CONFIRMED; only
  a Cancel ends it.
Evidence: SPEC:128-169; intent-and-change.md:43; ReservationController:33-60;
  README.md:50-54; RS:79-126, 145; main.jsx:202, 226-227;
  activity-confirm-reservation.puml:4-26.
Verification performed: Static: list of all request mappings; grep of src/ and frontend/src
  for rejection terms; reading of the driver UI, the C02 diagrams and OP-03; trace of what
  the driver can do with a WAITING_FOR_CONFIRMATION reservation (confirm, cancel or
  nothing). Not executed.
Result: VERIFIED FINDING
```

#### F3

```text
Source: C02 – OP-01 Create Reservation, outcome "connection lost after sending" (SPEC:52),
  and the C01 spike decision (EVID:1-15) vs. frontend implementation
Engineering claim: "Pri opakovanom odoslaní tej istej požiadavky nesmie vzniknúť duplicita
  (idempotencia)" (= a repeated submission of the same request must not create a duplicate)
  (SPEC:52). C01 found that disabling the button alone is not enough and decided on both: the
  button is disabled after submit and the backend checks whether the same reservation already
  exists (EVID:9-15). README: reusing a passenger's clientRequestId returns the existing
  reservation (README.md:56-58).
Expected: The passenger submits form X. The server stores R (201), but the connection drops
  before the response arrives. The passenger presses "Request taxi" again with the unchanged
  form → the request carries the same clientRequestId → the server returns R and creates no
  second reservation.
Observed: The backend part works: clientRequestId is mandatory (CreateReservationRequest:9)
  and a known one returns the stored reservation (RS:54-59). The UI never reuses it:
  handleCreate generates a new crypto.randomUUID() on every submit (main.jsx:169). After a
  failed request the form keeps its values (it is cleared only on success, main.jsx:172) and
  the button is enabled again (main.jsx:177), so the backend sees the retry as a new request:
  - if another driver and a suitable vehicle are free (the seed has one driver): a second
    WAITING_FOR_CONFIRMATION reservation for the same passenger and time, which blocks a
    second driver and vehicle;
  - with the seeded single driver: 409 "No driver and vehicle are available for this time"
    (RS:65-68), because R has made that driver AWAITING_CONFIRMATION (F1). The passenger is
    told nothing is available while their own R exists; the list shows R only after
    "Refresh" (main.jsx:171, 221).
  From the UI, the only working protection is the button disabled while a request is in
  flight (main.jsx:217), which the team's own spike found insufficient (EVID:10-11).
  Nothing tests the retry: the integration test sends its clientRequestId once
  (ReservationControllerIntegrationTest:32-43), and the frontend has no tests.
Evidence: main.jsx:161-179, 217; RS:54-59, 65-68; CreateReservationRequest:9;
  ReservationRepository:11; SPEC:52; EVID:1-15; README.md:56-58.
Verification performed: Static: reading of handleCreate and request in main.jsx and of the
  backend idempotency branch; trace of a lost-response retry with the seeded data and with a
  second free driver; grep for clientRequestId in src/ and frontend/src (the UI sets it only
  at main.jsx:169). Not executed.
Result: VERIFIED FINDING
```

### Owner disposition

To be completed by the assessed team.

| Finding | ACCEPTED / REJECTED / DEFERRED | Reason/evidence | Action / no-change |
|---|---|---|---|
| F1 | | | |
| F2 | | | |
| F3 | | | |
