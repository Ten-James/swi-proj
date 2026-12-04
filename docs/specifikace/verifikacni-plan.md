# Verifikační plán

> **Cvičení:** C02–C09, v0.4 · **Platí pro:** Specification Baseline v0.4 · **Stav:** aktuální

Plán obsahuje verifikační případy pro identitu a přístup, operace OP-01–OP-07, UC1 a změny baseline
v0.2, v0.3 (CR-08) a v0.4. U každého případu je odkaz na automatický test, který ho ověřuje, nebo poctivě
uvedeno, že test neexistuje. Pravidla a požadavky jsou ve [specifikaci](specifikace.md), use cases
v [use case modelu](use-case-model.md).

## 1. Jak se plán spouští

Celý plán se spouští jedním příkazem `npm run verify`. Ten postupně (fail-fast) spustí lint, typecheck,
`npm run test:c05`, `npm run test:architecture`, připraví izolovanou databázi (`file:./verify.db`,
migrace + seed), udělá produkční build, spustí `next start` na portu 3100 a proti němu pustí
`test:api-persistence`, `test:c02`, `test:c08`, `test:cr08` a `test:v04`; nakonec server zastaví,
spustí provozní trials `npm run trial:c10` a zapíše výsledky do `release/verify-results.json`.

Jednotlivé sady lze spustit i samostatně:

| Sada | Příkaz | Skript | Typ | Běžící aplikace |
|---|---|---|---|---|
| Unit testy (C05 + `BR-07` + v0.4, 32 testů) | `npm run test:c05` | `scripts/c05-unit-tests.ts` | čisté funkce policy a adapterů | ne |
| Architektonická pravidla | `npm run test:architecture` | `scripts/architecture-check.ts` | statická kontrola zdrojů | ne |
| C01 API persistence spike | `npm run test:api-persistence` | `scripts/api-persistence-spike.ts` | HTTP + čtení DB | ano |
| Ověření chování C02 | `npm run test:c02` | `scripts/c02-verification.ts` | HTTP + čtení DB | ano |
| Baseline regrese TC-C08-01/02 | `npm run test:c08` | `scripts/c08-baseline-tests.ts` | HTTP + nezávislý DB oracle | ano |
| Akceptace CR-08 TC-CR08-01 … 06 | `npm run test:cr08` | `scripts/cr08-acceptance-tests.ts` | HTTP + nezávislý DB oracle | ano |
| Akceptace v0.4 TC-V04-01 … 07 | `npm run test:v04` | `scripts/v04-acceptance-tests.ts` | HTTP + nezávislý DB oracle | ano |

E2E sady potřebují běžící aplikaci na `API_URL` (výchozí `http://localhost:3000`) se stejnou
`DATABASE_URL`, připravenou přes `npm run db:deploy && npm run db:seed` (sady se přihlašují jako Admin
ze seedu). Poslední celý běh `npm run verify`: **PASS** 2026-12-04 (lokálně, Linux, Node 22).

Ve sloupci „Automatický test“ je sada a doslovný název scénáře, např. `test:c02` „OP-01 rejects an
inactive Agent“; u sad s test cases je ID, název a případně čísla kroků. Názvy C04 QC scénářů jsou
uvedeny tak, jak je skript vypíše (`QC_K = 10`, `QC_R = 5`).

## 2. Identita a přístup

### 2.1 Registrace a přihlášení

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | platná registrace → vznikne účet Usera a přihlášená Session | `test:c02` „Authentication registers a User and returns the current session“ |
| Pozitivní | platné přihlašovací údaje → přihlášení vytvoří Session | bez samostatného scénáře; ověřuje příprava `test:c02` (přihlášení Admina ze seedu musí vrátit 200) a přihlášení Admina v `test:cr08` / `test:v04` |
| Pozitivní | odhlášení → Session je zneplatněna (`GET /api/auth/me` → 401) | `test:c02` „Logout invalidates the active Session“ |
| Negativní | špatné heslo → odmítnuto (401), Session nevznikne | `test:c02` „Authentication rejects an invalid password“ |
| Negativní | registrace e-mailu existujícího účtu bez hesla → 409, bez Session, účet beze změny | `test:c02` „Registration cannot claim an existing account without a password“ |
| Hraniční | 5 neúspěšných pokusů za 15 min na e-mail → další pokus (i se správným heslem) 429 + `Retry-After` | `test:c02` „Login is throttled after repeated failures“; `test:c05` „login throttle: 5 attempts pass, 6th is locked; success or window end unlocks“ |
| Souběh | případ není definován | — |

### 2.2 Autorizace

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | přihlášený Admin otevře administrativní přehled Reservation (200) | `test:c02` „Admin API requires the ADMIN role“ |
| Pozitivní | přihlášený Admin provede OP-05 | `test:c02` „OP-05 approves a valid pending Reservation“ |
| Pozitivní | veřejný Gantt je čitelný bez přihlášení a neobsahuje identitu Usera ani poznámku | `test:c02` „Global overview omits Reservation owner identity“ |
| Negativní | anonymní Create → 401 | `test:c02` „Reservation creation requires authentication“ |
| Negativní | běžný User otevře Admin API → 403 | `test:c02` „Admin API requires the ADMIN role“ |
| Negativní | běžný User provede OP-05 → 403, stav beze změny | `test:c02` „OP-05 rejects an unauthorized decision“ |
| Negativní | zrušení jiným běžným Userem → 403 | `test:c02` „OP-04 cancels a future CONFIRMED Reservation idempotently“ (krok s cizím Userem); `test:c05` „cancel: stranger is refused (NOT_OWNER), admin may cancel“ |
| Negativní | poškozené tělo požadavku (`null`, `[]`, `42`, špatný typ) → 400, ne 500 | `test:c02` „Malformed JSON payloads are rejected with 400, not 500“ |
| Hraniční | hesla uložená jen jako solené hashe; Session cookie `HttpOnly`, `SameSite=Lax` | bez automatického testu (jen code review / ruční ověření) |
| Souběh | případ není definován | — |

## 3. OP-01 — Create Reservation

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | aktivní Agent, platný volný interval, User pod limitem → úspěch, uložena právě jedna Reservation ve stavu `CONFIRMED`, vrácené ID = uložené ID | `test:c02` „OP-01 creates a CONFIRMED Reservation without approval“; `test:api-persistence` (C01 spike: ID z API = ID v DB, hodnoty a vlastník sedí); `test:c08` TC-C08-01 |
| Negativní | překryv s existující `CONFIRMED` → odmítnuto (409 `AGENT_UNAVAILABLE`), nic neuloženo | `test:c08` TC-C08-02 „negative overlapping Create is rejected (BR-02)“ |
| Negativní | neaktivní Agent → odmítnuto (404) | `test:c02` „OP-01 rejects an inactive Agent“ |
| Negativní | User už má limit aktivních Reservation → odmítnuto (403) | `test:c02` „OP-01 enforces the active Reservation limit“; `test:c05` „quota: below limit passes, at limit fails (QUOTA_EXCEEDED)“ |
| Negativní | začátek v minulosti → 400 `START_IN_PAST` (`BR-06`) | `test:c02` „OP-01 rejects a Reservation starting in the past (BR-06)“; `test:c05` „future start: startTime at or before now is refused (START_IN_PAST)“ |
| Negativní | čas bez offsetu → 400 (`BR-01`) | `test:c02` „OP-01 and OP-02 reject instants without an explicit offset“; `test:c05` „interval input: offsets required, start < end“ |
| Negativní | poznámka delší než 500 znaků → 400 | `test:c02` „OP-01 rejects a note longer than 500 characters“ |
| Hraniční | `startTime == endTime` → odmítnuto (400), žádná Reservation nevznikne | `test:c02` „OP-01 rejects an invalid zero-length interval“ |
| Hraniční | sousední interval `[11:00,12:00)` k `CONFIRMED` `[10:00,11:00)` → 201 `CONFIRMED` | `test:c08` TC-C08-01 „positive adjacent Create keeps BR-02“ |
| Souběh | viz OP-03 (sekce 5) | — |

Případy pro `BR-07` (mřížka a maximální délka) jsou v sekci 10.

## 4. OP-02 — Check Availability

Existující `CONFIRMED`: `[10:00,11:00)`.

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | `[11:00,12:00)` → `AVAILABLE` | `test:c02` „OP-02 applies half-open interval boundaries“ (navazující interval) |
| Negativní | `[10:30,11:30)` → `UNAVAILABLE` | `test:c02` „OP-02 applies half-open interval boundaries“ (překrývající interval) |
| Negativní | neaktivní Agent → `UNAVAILABLE` | `test:v04` TC-V04-07 krok 5 |
| Negativní | čas bez offsetu → 400 | `test:c02` „OP-01 and OP-02 reject instants without an explicit offset“ |
| Hraniční | `[09:00,10:00)` → `AVAILABLE` | `test:c05` „overlap: touching boundary [9,10) and [10,11) does not overlap“ (obě strany hranice); E2E ověřuje jen hranici na konci existující Reservation |
| Souběh | výsledek je jen snímek; samostatný případ není definován | — |

## 5. OP-03 — Confirm Reservation

V baseline v0.1 je potvrzení součástí Create.

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | platný Create → Reservation uložena jako `CONFIRMED` | `test:c02` „OP-01 creates a CONFIRMED Reservation without approval“ |
| Negativní | překrývající Create → odmítnut, konfliktní Reservation nevznikne | `test:c08` TC-C08-02 „negative overlapping Create is rejected (BR-02)“; `test:c05` „overlap rule: Create reports AGENT_UNAVAILABLE with its own message“ |
| Hraniční | hranice intervalu viz OP-01 a OP-02 | — |
| Souběh | dva souběžné konfliktní požadavky → nejvýše jeden `CONFIRMED` | `test:c02` „OP-03 allows at most one concurrent conflicting Create“; `test:c02` „C04 QC-01 10 concurrent conflicting Creates confirm exactly one (x5)“; `test:c02` „C04 QC-04 database holds no overlapping CONFIRMED Reservations“ |
| Souběh | souběžné Create jednoho Usera nepřekročí limit `BR-04` | `test:c02` „C04 QC-03 10 concurrent Creates cannot exceed the BR-04 limit (x5)“ |

## 6. OP-04 — Cancel Reservation

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | budoucí `CONFIRMED` → `CANCELLED` | `test:c02` „OP-04 cancels a future CONFIRMED Reservation idempotently“; `test:c05` „cancel: owner cancels CONFIRMED before startTime“ |
| Pozitivní | Admin zruší cizí budoucí Reservation → `CANCELLED` | `test:c05` „cancel: stranger is refused (NOT_OWNER), admin may cancel“ (jen unit test, přes HTTP bez testu) |
| Negativní | jiný běžný User → 403 | `test:c02` „OP-04 cancels a future CONFIRMED Reservation idempotently“; `test:c05` „cancel: stranger is refused (NOT_OWNER), admin may cancel“ |
| Negativní | `REJECTED` nebo `EXPIRED` → `INVALID_STATE` | `test:c05` „cancel: terminal states REJECTED/EXPIRED cannot be cancelled (INVALID_STATE)“ |
| Hraniční | `currentTime == startTime` → odmítnuto, stav beze změny | `test:c05` „cancel: cancellation exactly at startTime is rejected (AFTER_START)“; `test:c02` „OP-04 rejects cancellation at or after startTime“ (E2E se `startTime` minutu v minulosti) |
| Hraniční | už `CANCELLED` → idempotentní úspěch | `test:c02` „OP-04 cancels a future CONFIRMED Reservation idempotently“; `test:c05` „cancel: repeated cancel is idempotent“ |
| Souběh | zrušení souběžně s jinou operací (např. rozhodnutím OP-05) → konzistentní konečný stav | bez testu |

## 7. UC1 — Vyhledávání / Gantt přehled

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | v systému jsou Reservation několika Userů a Agentů → User vidí všechny, seskupené podle Agenta, intervaly na časové ose jako Gantt | API částečně: `test:c02` „Global overview omits Reservation owner identity“ (veřejný seznam není prázdný a neobsahuje `user`, `userId`, `note`); zobrazení Ganttu jen ruční ověření |
| Pozitivní | viditelnost napříč Usery: Reservation A patří Userovi A, B Userovi B → User A vidí A i B | jen ruční ověření |
| Hraniční | v systému není žádná Reservation → prázdný přehled bez chyby | jen ruční ověření |
| Souběh | read-only, případ není definován | — |

## 8. UC4 / OP-06 — Edit Reservation

`PATCH /api/reservations/{id}`; vlastník upraví Agenta, interval a poznámku budoucí `CONFIRMED`
Reservation (`REQ-14`, `REQ-15`, `BR-08`). Podrobné kroky jsou v sekci 11.2.

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | budoucí `CONFIRMED`, nový interval je volný → tatáž Reservation (stejné `id`) aktualizovaná, zůstává `CONFIRMED` | `test:v04` TC-V04-01 kroky 1–3; `test:c05` „edit: same Agent and interval is NOTE_ONLY, any other change is REVALIDATE“ |
| Pozitivní | přesun na jiného aktivního Agenta bez schvalování → 200, změněný `agentId` | `test:v04` TC-V04-02 kroky 5–6 |
| Pozitivní | změna jen poznámky → žádná další kontrola, i u staré nezarovnané schválené Reservation u Agenta se schvalováním | `test:v04` TC-V04-04 kroky 3–4 |
| Negativní | nový interval se překrývá s jinou `CONFIRMED` → 409 `AGENT_UNAVAILABLE`, původní hodnoty beze změny | `test:v04` TC-V04-02 kroky 2–3 |
| Negativní | bez Session → 401; cizí User i Admin → 403 `NOT_OWNER` | `test:v04` TC-V04-03 kroky 1–3; `test:c05` „edit: only the owner may edit; an Admin is not the owner“ |
| Negativní | nezarovnaný interval → 400 `NOT_SLOT_ALIGNED`; > 4 h → 400 `DURATION_EXCEEDED`; začátek v minulosti → 400 `START_IN_PAST`; bez offsetu → 400; neaktivní Agent → 404; Reservation beze změny | `test:v04` TC-V04-03 kroky 4–9; `test:c05` „adapter: Create/Edit fields share BR-01 parsing, 500-char note and empty note = none“ |
| Negativní | cílový Agent vyžaduje schválení → 409 `APPROVAL_REQUIRED` (`BR-08`), Reservation beze změny | `test:v04` TC-V04-04 kroky 1–2 a 5; `test:c05` „edit: BR-08 an approval-required target Agent is APPROVAL_REQUIRED“ |
| Negativní | Reservation není `CONFIRMED` → 409 `INVALID_STATE` | `test:v04` TC-V04-03 kroky 11–12 (zrušená); `test:c05` „edit: only a CONFIRMED Reservation strictly before startTime is editable“ (`PENDING_APPROVAL`, `CANCELLED`, `REJECTED`, `EXPIRED`) |
| Negativní | neexistující Reservation → 404 | bez testu |
| Hraniční | úprava v okamžiku `startTime` → 409 `AFTER_START`; 1 ms před `startTime` je povolená | `test:c05` „edit: only a CONFIRMED Reservation strictly before startTime is editable“; `test:v04` TC-V04-03 krok 10 (už začatá Reservation) |
| Hraniční | nový interval se překrývá jen s vlastním původním intervalem → 200 | `test:v04` TC-V04-01 kroky 4–5 |
| Hraniční | nový interval sousedí s cizí `CONFIRMED` → 200 (polootevřené intervaly) | `test:v04` TC-V04-02 krok 4 |
| Hraniční | úprava bez poznámky dosavadní poznámku odstraní | `test:v04` TC-V04-01 krok 5 |
| Souběh | souběžná úprava a Create (nebo jiná úprava) do stejného intervalu → invariant `BR-02` platí, nejvýše jedna `CONFIRMED` | bez testu |

## 9. Baseline v0.2 — změněné chování

### 9.1 OP-01 — Create s nutným schválením

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | platný požadavek + `Agent.requiresApproval = true` → uložena jedna `PENDING_APPROVAL` Reservation, která ještě nealokuje Agenta | `test:c02` „v0.2 Create persists PENDING_APPROVAL without blocking availability“; `test:c05` „initialStatus: approval agent starts PENDING_APPROVAL, others CONFIRMED“ |
| Negativní | User na limitu (`PENDING_APPROVAL` se do limitu počítá) → odmítnuto, nic nevznikne | `test:c02` „BR-04 counts PENDING_APPROVAL toward the User limit“ |
| Negativní | neplatný interval, neaktivní Agent nebo aktuální překryv u Agenta se schvalováním → odmítnuto, nic nevznikne | bez samostatného testu pro Agenta se schvalováním; stejné kontroly ověřuje sekce 3 u Agenta bez schvalování |
| Hraniční | viz sekce 3 a 10 | — |
| Souběh | viz 9.4 | — |

### 9.2 OP-02 — dostupnost při čekajícím schválení

Existuje `PENDING_APPROVAL` pro `[10:00,11:00)` a žádný `CONFIRMED` překryv.

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | dotaz `[10:30,10:45)` → `AVAILABLE` | `test:c02` „v0.2 Create persists PENDING_APPROVAL without blocking availability“ |
| Negativní | po schválení té Reservation → stejný dotaz vrací `UNAVAILABLE` | `test:c02` „OP-05 approves a valid pending Reservation“ |
| Hraniční | případ není definován | — |
| Souběh | případ není definován | — |

### 9.3 OP-04 — zrušení čekající Reservation

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | `PENDING_APPROVAL` před `startTime` → `CANCELLED` | `test:c02` „OP-04 cancels a future PENDING_APPROVAL Reservation“ |
| Negativní / Hraniční | `PENDING_APPROVAL` v `startTime` → zrušení odmítnuto, Reservation se uloží jako `EXPIRED` | `test:c02` „OP-04 expires PENDING_APPROVAL at the cancellation boundary“; `test:c05` „cancel: stale PENDING_APPROVAL at startTime expires instead of failing“ |
| Souběh | viz sekce 6 | — |

### 9.4 OP-05 — Approve / Reject Reservation

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | schválení: `PENDING_APPROVAL` + autorizovaný Admin + `currentTime < startTime` + aktivní Agent + bez překryvu → `CONFIRMED` | `test:c02` „OP-05 approves a valid pending Reservation“; `test:c05` „decision: before startTime REJECT is final, APPROVE needs confirm checks“ |
| Pozitivní | zamítnutí autorizovaným Adminem před `startTime` → `REJECTED` | `test:c02` „OP-05 persists an Admin rejection“ |
| Negativní | během čekání vznikl překryv → schválení odmítnuto, zůstává `PENDING_APPROVAL` | `test:c02` „OP-05 rechecks overlap that appeared while waiting“; `test:c05` „confirm: inactive agent and later overlap are refused; activity is checked first“ |
| Negativní | neaktivní Agent → schválení odmítnuto, zůstává `PENDING_APPROVAL` | `test:c02` „OP-05 rechecks Agent activity at decision time“; `test:c05` „confirm: inactive agent and later overlap are refused; activity is checked first“ |
| Negativní | neautorizovaný User → odmítnuto, stav beze změny | `test:c02` „OP-05 rejects an unauthorized decision“ |
| Negativní | Reservation není `PENDING_APPROVAL` → `INVALID_STATE` | `test:c05` „decision: only PENDING_APPROVAL can be decided (INVALID_STATE)“ |
| Hraniční | schválení při `currentTime == startTime` → `EXPIRED`, schválení odmítnuto | `test:c05` „decision: at startTime pending expires regardless of decision“; `test:c02` „REQ-12 expires pending approval at the start boundary“ (E2E se `startTime` minutu v minulosti) |
| Souběh | dvě souběžná konfliktní Approve → nejvýše jedna Reservation dosáhne `CONFIRMED` | `test:c02` „REQ-10 allows at most one conflicting concurrent approval“ |
| Souběh | souběžné konfliktní Create a Approve → nejvýše jedna `CONFIRMED` | Create × Create viz sekce 5; kombinace Create × Approve bez testu |

## 10. Baseline v0.3 — CR-08 granularita slotů (`BR-07` / `REQ-13`)

Spustitelné případy: `npm run test:cr08` (TC-CR08-01 … 06, HTTP + nezávislé čtení DB), TC-CR08-07 je
`npm run test:c08`, unit případy `BR-07` v `npm run test:c05`.

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | `[10:00,11:00)` u volného aktivního Agenta → 201, uloženo | `test:cr08` TC-CR08-01 „AC-01 / AC-03: aligned interval and exactly 4 h are created“ |
| Pozitivní | přesně 4 hodiny `[12:00,16:00)` → 201 | `test:cr08` TC-CR08-01; `test:c05` „slot granularity: aligned intervals pass, including the shortest slot and exactly 4 h“ |
| Pozitivní | `2035-…T19:45:00+05:45` – `20:45+05:45` (= `14:00Z`–`15:00Z`) → 201, uloženo jako `14:00Z` | `test:cr08` TC-CR08-04 „AC-05: alignment is judged on the instant, offsets included“; `test:c05` „slot granularity: alignment is judged on the instant, whatever the offset“ |
| Negativní | `[10:07,10:52)`, `[10:00:30,11:00)`, `[10:00:00.001,11:00)` → 400 `NOT_SLOT_ALIGNED`, u Agenta žádný nový řádek | `test:cr08` TC-CR08-02 „AC-02: unaligned minute / second / millisecond is rejected, nothing stored“; `test:c05` „slot granularity: minute, second and millisecond misalignment is NOT_SLOT_ALIGNED“ |
| Negativní | `[12:00,16:15)` a 72hodinový interval → 400 `DURATION_EXCEEDED`, u Agenta žádný nový řádek | `test:cr08` TC-CR08-03 „AC-03: longer than 4 h is rejected, nothing stored“; `test:c05` „slot granularity: longer than 4 h is DURATION_EXCEEDED (4:15 and 72 h)“ |
| Hraniční | 4:00 přijato, 4:15 odmítnuto (další bod mřížky za maximem) | `test:cr08` TC-CR08-01 a TC-CR08-03; `test:c05` „slot granularity: grid is 15 minutes and the maximum is 240 minutes“ |
| Hraniční (pořadí pravidel) | minulý a nezarovnaný začátek → 400 `START_IN_PAST` (`BR-06` před `BR-07`); nezarovnaný interval u neaktivního Agenta → 400 `NOT_SLOT_ALIGNED`, ne 404 | `test:cr08` TC-CR08-06 „AC-07: rule order BR-06 → BR-07 → BR-05“; `test:c05` „slot granularity: misalignment is reported before excessive duration“ |
| Hraniční (data před v0.3) | uložená nezarovnaná `PENDING_APPROVAL` → Admin schválí → `CONFIRMED`; uložená 72hodinová `CONFIRMED` → vlastník zruší → `CANCELLED` | `test:cr08` TC-CR08-05 „AC-06: Reservations stored before v0.3 stay approvable and cancellable“ |
| Regrese | TC-C08-01 / TC-C08-02 a celá sada C02 zůstávají **PASS** | TC-CR08-07 = `npm run test:c08`; `npm run test:c02` |
| Souběh | netýká se — `BR-07` se vyhodnocuje před transakcí | — |

## 11. Baseline v0.4 — UC4 Edit a UC5 správa agentů

Spustitelné případy: `npm run test:v04` (TC-V04-01 … 07). Integrační hranice je HTTP → Next.js Route
Handler → Reservation / Agent service → SQLite; každý případ čte uložené řádky nezávisle přes
`scripts/lib/db-oracle.ts`. Unit případy v0.4 jsou v `npm run test:c05`. Operační pohled na OP-06 je
v sekci 8. Poslední běh: **PASS** v `npm run verify` 2026-12-04.

### 11.1 OP-07 — Agent administration (UC5)

| Typ | Případ → očekávání | Automatický test |
|---|---|---|
| Pozitivní | Admin vytvoří Agenta → 201, aktivní, `requiresApproval` podle požadavku, kapacita 1, Agent je ve veřejném `GET /api/agents` | `test:v04` TC-V04-06 kroky 1–3 |
| Pozitivní | Admin změní název a smaže popis (`""`) → 200, popis `null` | `test:v04` TC-V04-06 kroky 6–7 |
| Pozitivní | deaktivace → Agent zmizí z veřejného seznamu, nový Create 404, Availability `UNAVAILABLE`, dřívější Reservation zůstává | `test:v04` TC-V04-07 kroky 2–6 |
| Pozitivní | aktivace s `requiresApproval = true` → nový Create vytvoří `PENDING_APPROVAL` | `test:v04` TC-V04-07 kroky 7–9 |
| Negativní | bez Session → 401; běžný User (GET, POST, PATCH) → 403, nic se nezmění | `test:v04` TC-V04-05 |
| Negativní | duplicitní název → 409 | `test:v04` TC-V04-06 krok 4 |
| Negativní | neznámé `id` Agenta → 404 | `test:v04` TC-V04-06 krok 8 |
| Negativní | příznak jiného typu než boolean (`isActive: "no"`) → 400 | `test:v04` TC-V04-06 krok 9; `test:c05` „adapter: Agent fields require a 2–100 char name on create and typed flags“ |
| Hraniční | název 1 znak → 400 (minimum 2); název 101 znaků a popis 501 znaků → neplatné | `test:v04` TC-V04-06 krok 5; `test:c05` „adapter: Agent fields require a 2–100 char name on create and typed flags“ |
| Hraniční | změna `requiresApproval` u Agenta s čekající `PENDING_APPROVAL` → ta dál čeká na rozhodnutí | bez testu |
| Souběh | případ není definován | — |
| Architektura | Agenty zapisuje jen `src/lib/agent-service.ts` | `npm run test:architecture` |

### 11.2 Test cases TC-V04-01 … 07

| ID a název testu | Typ | Kroky → očekávání | Pokrývá |
|---|---|---|---|
| TC-V04-01 „REQ-14: owner moves a future CONFIRMED Reservation, same id stays CONFIRMED“ | Pozitivní, Hraniční | 1 POST `[10:00,11:00)` jako vlastník → 201 `CONFIRMED`; 2 PATCH → `[12:00,13:00)` s poznámkou „moved“ → 200, stejné `id`, `CONFIRMED`; 3 DB: právě 1 řádek `CONFIRMED [12:00,13:00)`, poznámka „moved“, stejné `id`; 4 PATCH → `[12:30,13:30)` (překryv jen s vlastním starým intervalem) → 200; 5 DB: `CONFIRMED [12:30,13:30)`, poznámka smazána | `REQ-14`, `BR-02` |
| TC-V04-02 „REQ-14 / BR-02: edit into a CONFIRMED overlap is rejected; adjacent and other Agent pass“ | Negativní, Pozitivní, Hraniční | 1 B1 (alice) `[10:00,11:00)`, B2 (bob) `[11:00,12:00)` → 201 + 201; 2 PATCH B1 → `[10:30,11:30)` → 409 `AGENT_UNAVAILABLE`; 3 DB: B1 `CONFIRMED [10:00,11:00)` beze změny; 4 PATCH B1 → `[12:00,13:00)` → 200 `CONFIRMED`; 5 PATCH B1 → jiný Agent `[10:30,11:30)` → 200, `agentId` = jiný Agent; 6 DB: původní Agent má jen B2, druhý Agent B1 `CONFIRMED [10:30,11:30)` | `REQ-14`, `REQ-15`, `BR-01`, `BR-02` |
| TC-V04-03 „REQ-15: rejected edits leave the Reservation unchanged“ | Negativní, Hraniční | 1 bez Session → 401; 2 jiný User → 403 `NOT_OWNER`; 3 Admin (není vlastník) → 403 `NOT_OWNER`; 4 `[14:07,15:00)` → 400 `NOT_SLOT_ALIGNED`; 5 `[14:00,19:00)` (5 h) → 400 `DURATION_EXCEEDED`; 6 začátek v minulosti → 400 `START_IN_PAST`; 7 neaktivní Agent → 404; 8 `startTime` bez offsetu → 400; 9 DB: `CONFIRMED [10:00,11:00)` a Agent beze změny; 10 už začatá `CONFIRMED` (fixture) → 409 `AFTER_START`; 11 po zrušení PATCH → 409 `INVALID_STATE`; 12 DB: `CANCELLED [10:00,11:00)` | `REQ-15`, `AR-01`, `BR-01`, `BR-05`, `BR-06`, `BR-07` |
| TC-V04-04 „BR-08: no edit bypasses approval; a note-only edit needs no rule check“ | Negativní, Pozitivní | 1 PATCH → Agent se schvalováním → 409 `APPROVAL_REQUIRED`; 2 DB: Agent a interval beze změny; 3 změna jen poznámky u schválené nezarovnané Reservation z doby před v0.3 `[14:07,14:52)` → 200 `CONFIRMED` (bez kontroly `BR-07` / `BR-08`); 4 DB: interval beze změny, poznámka „new note“; 5 přeplánování té Reservation na jejím Agentovi se schvalováním → 409 `APPROVAL_REQUIRED` | `BR-08`, `REQ-15` |
| TC-V04-05 „REQ-16: only an Admin may use Agent administration“ | Negativní | 1 GET `/api/admin/agents` bez Session → 401; 2 GET jako běžný User → 403; 3 POST jako běžný User → 403; 4 PATCH `isActive=false` jako běžný User → 403; 5 DB: žádný nový Agent, cílový Agent stále aktivní | `REQ-16`, `AR-01` |
| TC-V04-06 „REQ-17: Admin creates and edits an Agent“ | Pozitivní, Negativní, Hraniční | 1 POST → 201, `isActive` true, `requiresApproval` false; 2 DB: aktivní, bez schvalování, kapacita 1; 3 veřejný `GET /api/agents` obsahuje nového Agenta; 4 POST se stejným názvem → 409; 5 POST s 1znakovým názvem → 400; 6 PATCH název + prázdný popis → 200, popis `null`; 7 DB: nový název, popis `null`; 8 PATCH neznámého `id` → 404; 9 PATCH `isActive="no"` → 400 | `REQ-17` |
| TC-V04-07 „REQ-18: deactivation stops new allocations, keeps history; approval flag applies to new requests“ | Pozitivní, Negativní | 1 POST `[10:00,11:00)` u nového Agenta → 201 `CONFIRMED`; 2 Admin PATCH `isActive=false` → 200; 3 `GET /api/agents` Agenta neobsahuje; 4 POST `[12:00,13:00)` → 404; 5 Availability `[12:00,13:00)` → `UNAVAILABLE`; 6 DB: dřívější `CONFIRMED [10:00,11:00)` zachována; 7 Admin PATCH `isActive=true`, `requiresApproval=true` → 200; 8 POST `[12:00,13:00)` → 201 `PENDING_APPROVAL`; 9 DB: `CONFIRMED [10:00,11:00)`; `PENDING_APPROVAL [12:00,13:00)` | `REQ-18`, `REQ-05`, `BR-05` |

### 11.3 Unit testy v0.4 (`npm run test:c05`)

| Test | Pokrývá |
|---|---|
| „edit: only the owner may edit; an Admin is not the owner“ | `REQ-14`, `NOT_OWNER` i pro Admina |
| „edit: only a CONFIRMED Reservation strictly before startTime is editable“ | `INVALID_STATE`, `AFTER_START` |
| „edit: same Agent and interval is NOTE_ONLY, any other change is REVALIDATE“ | rozlišení změny poznámky a přeplánování |
| „edit: BR-08 an approval-required target Agent is APPROVAL_REQUIRED“ | `BR-08` |
| „adapter: Create/Edit fields share BR-01 parsing, 500-char note and empty note = none“ | `BR-01`, limit poznámky |
| „adapter: Agent fields require a 2–100 char name on create and typed flags“ | `REQ-17` (validace vstupu) |

## 12. Pokrytí požadavků a pravidel

| ID | Obsah | Automatické testy | Mezery |
|---|---|---|---|
| `AR-01` | identita a přístup | `test:c02` „Authentication registers a User and returns the current session“, „Authentication rejects an invalid password“, „Registration cannot claim an existing account without a password“, „Login is throttled after repeated failures“, „Logout invalidates the active Session“, „Reservation creation requires authentication“, „Admin API requires the ADMIN role“, „Global overview omits Reservation owner identity“; `test:c05` „login throttle: 5 attempts pass, 6th is locked; success or window end unlocks“; `test:v04` TC-V04-03, TC-V04-05 | solené hashe hesel a příznaky cookie `HttpOnly` / `SameSite=Lax` bez testu |
| `BR-01` | polootevřený interval, `startTime < endTime`, offset povinný | `test:c05` 4 testy „overlap: …“, „interval input: offsets required, start < end“; `test:c02` „OP-01 rejects an invalid zero-length interval“, „OP-01 and OP-02 reject instants without an explicit offset“, „OP-02 applies half-open interval boundaries“; `test:c08` TC-C08-01; `test:v04` TC-V04-02, TC-V04-03 | — |
| `BR-02` | žádné dvě překrývající se `CONFIRMED` u jednoho Agenta | `test:c08` TC-C08-01, TC-C08-02; `test:c02` „OP-03 allows at most one concurrent conflicting Create“, „C04 QC-01 10 concurrent conflicting Creates confirm exactly one (x5)“, „C04 QC-04 database holds no overlapping CONFIRMED Reservations“, „OP-05 rechecks overlap that appeared while waiting“, „REQ-10 allows at most one conflicting concurrent approval“; `test:c05` „overlap rule: Create reports AGENT_UNAVAILABLE with its own message“; `test:v04` TC-V04-01, TC-V04-02 | souběžná úprava (OP-06) bez testu |
| `BR-03` | zrušení jen před `startTime`, idempotence | `test:c05` „cancel: …“ (6 testů); `test:c02` „OP-04 cancels a future CONFIRMED Reservation idempotently“, „OP-04 rejects cancellation at or after startTime“; `test:cr08` TC-CR08-05 | — |
| `BR-04` | nejvýše `N` aktivních Reservation | `test:c05` „quota: below limit passes, at limit fails (QUOTA_EXCEEDED)“; `test:c02` „OP-01 enforces the active Reservation limit“, „BR-04 counts PENDING_APPROVAL toward the User limit“, „C04 QC-03 10 concurrent Creates cannot exceed the BR-04 limit (x5)“ | že se `CANCELLED`, `REJECTED`, `EXPIRED` a skončené Reservation do limitu nepočítají, není testováno |
| `BR-05` | jen aktivní Agent dostane novou Reservation | `test:c02` „OP-01 rejects an inactive Agent“, „OP-05 rechecks Agent activity at decision time“; `test:c05` „confirm: inactive agent and later overlap are refused; activity is checked first“; `test:cr08` TC-CR08-06; `test:v04` TC-V04-03, TC-V04-07 | — |
| `BR-06` | nová Reservation začíná v budoucnu | `test:c05` „future start: startTime at or before now is refused (START_IN_PAST)“; `test:c02` „OP-01 rejects a Reservation starting in the past (BR-06)“; `test:cr08` TC-CR08-06; `test:v04` TC-V04-03 | — |
| `BR-07` | 15minutová mřížka, nejvýše 4 h | `test:c05` 6 testů „slot granularity: …“; `test:cr08` TC-CR08-01 … 06; `test:v04` TC-V04-03, TC-V04-04 | — |
| `BR-08` | úprava nesmí obejít schválení | `test:c05` „edit: BR-08 an approval-required target Agent is APPROVAL_REQUIRED“; `test:v04` TC-V04-04 | — |
| `REQ-01` | Create jen při splnění všech pravidel | `test:c02` „OP-01 creates a CONFIRMED Reservation without approval“; `test:api-persistence`; `test:c08` TC-C08-01 | — |
| `REQ-02` | úspěšný Create je `CONFIRMED` | `test:c02` „OP-01 creates a CONFIRMED Reservation without approval“; `test:api-persistence`; `test:c08` TC-C08-01 | — |
| `REQ-03` | při chybě nevznikne Reservation | `test:c08` TC-C08-02; `test:cr08` TC-CR08-02, TC-CR08-03, TC-CR08-06 (čtení DB); `test:c02` negativní OP-01 scénáře (ověřují jen HTTP stav) | — |
| `REQ-04` | Create nepřekročí `BR-04` | `test:c02` „OP-01 enforces the active Reservation limit“, „C04 QC-03 10 concurrent Creates cannot exceed the BR-04 limit (x5)“ | — |
| `REQ-05` | dostupnost podle `CONFIRMED`, neaktivní Agent `UNAVAILABLE` | `test:c02` „OP-02 applies half-open interval boundaries“, „v0.2 Create persists PENDING_APPROVAL without blocking availability“, „OP-05 approves a valid pending Reservation“; `test:v04` TC-V04-07 krok 5 | — |
| `REQ-06` | podmínky potvrzení | jako `REQ-01`–`REQ-04`; `test:c05` „confirm: inactive agent and later overlap are refused; activity is checked first“ | — |
| `REQ-07` | souběžné konfliktní Create → nejvýše jeden `CONFIRMED` | `test:c02` „OP-03 allows at most one concurrent conflicting Create“, „C04 QC-01 10 concurrent conflicting Creates confirm exactly one (x5)“, „C04 QC-04 database holds no overlapping CONFIRMED Reservations“ | — |
| `REQ-08` | zrušení `CONFIRMED` / `PENDING_APPROVAL` před `startTime` | `test:c02` „OP-04 cancels a future CONFIRMED Reservation idempotently“, „OP-04 cancels a future PENDING_APPROVAL Reservation“, „OP-04 rejects cancellation at or after startTime“; `test:c05` „cancel: …“; `test:cr08` TC-CR08-05 | zrušení Adminem jen unit test; souběh zrušení s jinou operací bez testu |
| `REQ-09` | schválení jen při splnění podmínek | `test:c02` „OP-05 approves a valid pending Reservation“, „OP-05 rechecks overlap that appeared while waiting“, „OP-05 rechecks Agent activity at decision time“; `test:c05` „decision: only PENDING_APPROVAL can be decided (INVALID_STATE)“, „decision: before startTime REJECT is final, APPROVE needs confirm checks“, „confirm: inactive agent and later overlap are refused; activity is checked first“; `test:cr08` TC-CR08-05 | — |
| `REQ-10` | souběžné Create / Approve → nejvýše jeden `CONFIRMED` | `test:c02` „REQ-10 allows at most one conflicting concurrent approval“, „C04 QC-01 10 concurrent conflicting Creates confirm exactly one (x5)“ | kombinace Create × Approve bez testu |
| `REQ-11` | zamítnutí → `REJECTED` | `test:c02` „OP-05 persists an Admin rejection“; `test:c05` „decision: before startTime REJECT is final, APPROVE needs confirm checks“ | — |
| `REQ-12` | expirace `PENDING_APPROVAL` od `startTime` | `test:c02` „REQ-12 expires pending approval at the start boundary“, „OP-04 expires PENDING_APPROVAL at the cancellation boundary“; `test:c05` „decision: at startTime pending expires regardless of decision“, „cancel: stale PENDING_APPROVAL at startTime expires instead of failing“ | uložení `EXPIRED` při pouhém čtení (přehledy) bez testu |
| `REQ-13` | Create odmítne interval porušující `BR-07` | `test:cr08` TC-CR08-01 … 06; TC-CR08-07 = `test:c08`; `test:c05` „slot granularity: …“ | — |
| `REQ-14` | úprava na stejném záznamu, zůstává `CONFIRMED` | `test:v04` TC-V04-01, TC-V04-02; `test:c05` „edit: only the owner may edit; an Admin is not the owner“, „edit: only a CONFIRMED Reservation strictly before startTime is editable“, „edit: same Agent and interval is NOTE_ONLY, any other change is REVALIDATE“ | souběžná úprava bez testu |
| `REQ-15` | odmítnutá úprava nic nemění | `test:v04` TC-V04-02 krok 3, TC-V04-03, TC-V04-04 krok 2 | neexistující Reservation (404) bez testu |
| `REQ-16` | správa Agentů jen pro Admina | `test:v04` TC-V04-05 | — |
| `REQ-17` | vytvoření a úprava Agenta, unikátní název | `test:v04` TC-V04-06; `test:c05` „adapter: Agent fields require a 2–100 char name on create and typed flags“; `npm run test:architecture` (jediný zapisovatel Agentů) | — |
| `REQ-18` | aktivace / deaktivace, `requiresApproval` | `test:v04` TC-V04-07 | že čekající `PENDING_APPROVAL` po změně `requiresApproval` dál čekají, bez testu |

Bez automatického testu (jen ruční ověření) zůstávají také: zobrazení Ganttova přehledu UC1 a jeho
prázdný stav, read model `GET /api/reservations/mine`, celé UI (tlačítka „Upravit“, „Zrušit“, sekce
„Správa agentů“ na `/admin`).
