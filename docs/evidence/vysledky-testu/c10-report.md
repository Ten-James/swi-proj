# C10 trial — round latest

- commit: f912f7f
- database: c10.db (journal_mode delete), server http://localhost:3200

## S1 — Úspěšné vytvoření a potvrzení: PASS

Expected (před během): Create → 201 PENDING_APPROVAL; Admin APPROVE → 200 CONFIRMED; DB: CONFIRMED [10:00,11:00), 0 překryvů; aplikace nic nelogovat nemusí

Actual: Create 201 PENDING_APPROVAL; APPROVE 200 CONFIRMED

- OK — Create vrátil 201 PENDING_APPROVAL
- OK — APPROVE vrátil 200 CONFIRMED
- OK — DB (vlastní SQL čtení): CONFIRMED [2035-06-01T10:00:00.000Z, 2035-06-01T11:00:00.000Z)
- OK — překrývající se CONFIRMED dvojice: 0

Application output during the situation:

```text
(no application output)
```

## S2 — Zamítnutá kolize: PASS

Expected (před během): B2 [10:30,11:30) vznikla jako PENDING_APPROVAL ještě před potvrzením B1; APPROVE B2 → 409 AGENT_UNAVAILABLE; nový Create [10:30,11:30) → 409 AGENT_UNAVAILABLE; DB: B2 PENDING_APPROVAL, B1 CONFIRMED beze změny, žádný nový řádek, 0 překryvů; doménové zamítnutí není technická chyba

Actual: B2 201 PENDING_APPROVAL; APPROVE B2 409 AGENT_UNAVAILABLE; Create 409 AGENT_UNAVAILABLE

- OK — B2 vytvořena jako PENDING_APPROVAL
- OK — APPROVE B2 zamítnut 409 AGENT_UNAVAILABLE
- OK — překrývající Create zamítnut 409 AGENT_UNAVAILABLE
- OK — DB: počet řádků Agenta 2 (před 2) — zamítnutý Create nic neuložil
- OK — DB B2: PENDING_APPROVAL [2035-06-01T10:30:00.000Z, 2035-06-01T11:30:00.000Z)
- OK — DB B1: CONFIRMED [2035-06-01T10:00:00.000Z, 2035-06-01T11:00:00.000Z)
- OK — překrývající se CONFIRMED dvojice: 0

Application output during the situation:

```text
(no application output)
```

## S3 — Technická porucha DB a obnova: PASS

Expected (před během): S3a EXCLUSIVE zámek: POST Create i GET /api/reservations → 500 po ~5 s (busy timeout), nic se nezapíše. S3b IMMEDIATE zámek (jen zápisy): POST Create → 500, nic se nezapíše. Po uvolnění bez restartu: nezávislé čtení potvrdí 0 nových řádků, teprve pak jeden opakovaný Create → 201 a právě 1 řádek; log musí dát čas, operaci, typ chyby a výsledek

Actual: S3a (EXCLUSIVE): POST 500 za 5029 ms, GET 500 za 5024 ms; S3b (IMMEDIATE): POST 500 za 5022 ms, GET 500 za 5027 ms; po obnově: POST 201 PENDING_APPROVAL, GET 200

- OK — S3a: POST během výpadku vrátil 500 (očekáváno 500)
- OK — S3a: GET během výpadku vrátil 500
- OK — S3a: po uvolnění nezávislé čtení — řádků Agenta 2 (před výpadkem 2), zápis se neprovedl
- OK — S3b: POST během výpadku vrátil 500 (očekáváno 500)
- OK — S3b: GET během výpadku vrátil 500
- OK — S3b: po uvolnění nezávislé čtení — řádků Agenta 2 (před výpadkem 2), zápis se neprovedl
- OK — po obnově bez restartu Create 201 a GET 200
- OK — DB: Reservation [13:00,14:00) existuje právě 1×

Application output during the situation:

```text
--- S3a (EXCLUSIVE) ---
{"ts":"2026-12-04T08:02:01.508Z","level":"error","event":"technical_failure","component":"api","operation":"POST /api/reservations","errorType":"PrismaClientKnownRequestError","errorCode":"P1008","dbCall":"session.findUn…
{"ts":"2026-12-04T08:02:06.532Z","level":"error","event":"technical_failure","component":"api","operation":"GET /api/reservations","errorType":"PrismaClientKnownRequestError","errorCode":"P1008","dbCall":"reservation.upd…
--- S3b (IMMEDIATE) ---
{"ts":"2026-12-04T08:02:11.856Z","level":"error","event":"technical_failure","component":"api","operation":"POST /api/reservations","errorType":"PrismaClientKnownRequestError","errorCode":"P1008","dbCall":"reservation.up…
{"ts":"2026-12-04T08:02:16.883Z","level":"error","event":"technical_failure","component":"api","operation":"GET /api/reservations","errorType":"PrismaClientKnownRequestError","errorCode":"P1008","dbCall":"reservation.upd…
--- after recovery ---
```

## S4 — Restart aplikace: PASS

Expected (před během): SIGTERM → proces skončí; nový start nad stejnou DB; B1 zůstává CONFIRMED (API i DB); další Create → 201 a řádek v DB; posoudit, co je o stopu a startu v záznamech

Actual: stop: code=143 signal=null; po startu GET 200, B1 CONFIRMED; další Create 201 PENDING_APPROVAL

- OK — API po restartu vrací B1 CONFIRMED
- OK — DB B1: CONFIRMED [2035-06-01T10:00:00.000Z, 2035-06-01T11:00:00.000Z)
- OK — další Create 201, v DB PENDING_APPROVAL [2035-06-01T15:00:00.000Z, 2035-06-01T16:00:00.000Z)

Application output during the situation:

```text
--- server 1 after SIGTERM ---
{"ts":"2026-12-04T08:02:17.520Z","level":"info","event":"app_stop","pid":2504297,"exitCode":143}
--- server 2 startup ---
▲ Next.js 16.3.5
- Local:         http://localhost:3200
- Network:       http://192.168.57.58:3200
✓ Ready in 129ms
✓ Running next.config.ts took 32ms
{"ts":"2026-12-04T08:02:18.175Z","level":"info","event":"app_start","version":"0.4.0","pid":2504500,"node":"v26.8.1","database":"file:<repo>/c10.db"}
```

## Log contract: PASS

- OK — porucha: log obsahuje čas události (ISO 8601)
- OK — porucha: log obsahuje operaci / route
- OK — porucha: log obsahuje typ problému (zámek / timeout DB)
- OK — porucha: log obsahuje pozorovaný výsledek (outcome)
- OK — S3a: událost technical_failure pro každý selhaný požadavek (2×: POST /api/reservations, GET /api/reservations)
- OK — S3b: událost technical_failure pro každý selhaný požadavek (2×: POST /api/reservations, GET /api/reservations)
- OK — logy neobsahují e-maily, poznámky, hesla, session tokeny ani jejich hash (0 nálezů)
- OK — start: událost app_start s časem
- OK — stop: událost app_stop s časem
- OK — úspěch (S1): aplikace nic nevypsala (ano)
- OK — zamítnutí (S2): aplikace nic nevypsala (ano)

## Server 1 startup output

```text
▲ Next.js 16.3.5
- Local:         http://localhost:3200
- Network:       http://192.168.57.58:3200
✓ Ready in 88ms
✓ Running next.config.ts took 24ms
{"ts":"2026-12-04T08:01:54.850Z","level":"info","event":"app_start","version":"0.4.0","pid":2504297,"node":"v26.8.1","database":"file:<repo>/c10.db"}
```

## Harness timeline

| Time (UTC) | Situation | Action | Observation |
|---|---|---|---|
| 2026-12-04T08:01:55.258Z | harness | server | Server ready at http://localhost:3200 (pid 2504297) |
| 2026-12-04T08:01:55.837Z | S1 | POST /api/reservations [10:00,11:00) | 201 {"id":"cmx8p3m9j0005btzh3o4thbji","agentId":"cmx8p3m8w000076zhsg6bb9dr","status":"PENDING_APPROVAL"} |
| 2026-12-04T08:01:55.847Z | S2 | precondition: POST /api/reservations B2 [10:30,11:30) while B1 is pending | 201 {"id":"cmx8p3m9v0006btzhyvjf6fmw","agentId":"cmx8p3m8w000076zhsg6bb9dr","status":"PENDING_APPROVAL"} |
| 2026-12-04T08:01:55.860Z | S1 | PATCH decision APPROVE | 200 {"id":"cmx8p3m9j0005btzh3o4thbji","status":"CONFIRMED"} |
| 2026-12-04T08:01:56.171Z | S2 | PATCH decision APPROVE B2 (overlaps confirmed B1) | 409 {"error":"Agent is no longer available; approval rejected","code":"AGENT_UNAVAILABLE"} |
| 2026-12-04T08:01:56.177Z | S2 | POST /api/reservations [10:30,11:30) (overlaps confirmed B1) | 409 {"error":"Agent is not free in the requested time window","code":"AGENT_UNAVAILABLE"} |
| 2026-12-04T08:01:56.480Z | S3 | PRAGMA journal_mode (harness connection) | delete |
| 2026-12-04T08:01:56.481Z | S3a | fault injected: BEGIN EXCLUSIVE held by a separate connection | lock held |
| 2026-12-04T08:02:01.510Z | S3a | POST /api/reservations [13:00,14:00) during outage | 500 {"error":"Internal server error"} after 5029 ms |
| 2026-12-04T08:02:06.534Z | S3a | GET /api/reservations during outage | 500 after 5024 ms |
| 2026-12-04T08:02:06.534Z | S3a | fault removed: ROLLBACK | lock released |
| 2026-12-04T08:02:06.836Z | S3b | fault injected: BEGIN IMMEDIATE held by a separate connection | lock held |
| 2026-12-04T08:02:11.858Z | S3b | POST /api/reservations [13:00,14:00) during outage | 500 {"error":"Internal server error"} after 5022 ms |
| 2026-12-04T08:02:16.885Z | S3b | GET /api/reservations during outage | 500 after 5027 ms |
| 2026-12-04T08:02:16.885Z | S3b | fault removed: ROLLBACK | lock released |
| 2026-12-04T08:02:17.205Z | S3 | single deliberate retry POST [13:00,14:00) after recovery | 201 {"id":"cmx8p42qz0007btzhu3r8q5jq","agentId":"cmx8p3m8w000076zhsg6bb9dr","status":"PENDING_APPROVAL"} |
| 2026-12-04T08:02:17.215Z | S3 | GET /api/reservations after recovery | 200 |
| 2026-12-04T08:02:17.517Z | S4 | send SIGTERM to server 1 | pid 2504297 |
| 2026-12-04T08:02:17.547Z | S4 | server 1 exited | code=143 signal=null |
| 2026-12-04T08:02:18.532Z | harness | server | Server ready at http://localhost:3200 (pid 2504500) |
| 2026-12-04T08:02:18.858Z | S4 | GET /api/reservations after restart | 200; B1 CONFIRMED |
| 2026-12-04T08:02:18.890Z | S4 | POST /api/reservations [15:00,16:00) after restart | 201 {"id":"cmx8p441w0000hgzhka88gx5h","agentId":"cmx8p3m8w000076zhsg6bb9dr","status":"PENDING_APPROVAL"} |
