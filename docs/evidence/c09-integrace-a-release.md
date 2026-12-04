# C09 — Integrace, CI a release

> **Cvičení:** C09 · **Platí pro:** Specification v0.3 (CR-08), release candidate `v0.3.0-rc.1` (`abeb5d7` → merge `3c55a14`) · **Stav:** historický záznam

Záznam C09: implementace přijaté změny [CR-08](c08-rizena-zmena.md) (`BR-07` / `REQ-13`),
testy s předem určeným oracle, CI, čistý checkout, identita artefaktu, rollback a
rozhodnutí o release candidate. Navazuje [C10 — provoz a logy](c10-provoz-a-logy.md).

## 1. Change Card a rozhodnutí z C08

[CR-08](c08-rizena-zmena.md) — **ACCEPT, varianta A** (serverové pravidlo `BR-07` + UI nápověda). Peer review
Jamese Indráka je **PENDING**, implementace proto stojí na rozhodnutí autora a
review proběhne nad PR.

## 2. Před / po

| | Před | Po (release candidate) |
|---|---|---|
| Commit / tag | `61b4b4c` / `c08-baseline` | `abeb5d7` (větev `c09-cr08-slot-granularity`); tag `v0.3.0-rc.1` přijde na merge commit v `main` po schválení merge |
| Verze produktu | `0.1.0` (`package.json`, neaktualizováno od C01) | `0.3.0` |
| Specifikace | v0.2.1 (`BR-01`–`BR-06`) | v0.3 (+ `BR-07`, `REQ-13`) |
| DB schéma | 3 migrace, poslední `20261003131709_c02_authentication`, `schema.prisma` sha256 `46694d5b…` | **beze změny** (stejné migrace i hash) |
| Konfigurace | `DATABASE_URL` | `DATABASE_URL` (beze změny); verify navíc volitelně `VERIFY_DATABASE_URL`, `VERIFY_PORT` |

> **Pozdější stav (2026-12-04):** tag `v0.3.0-rc.1` v repozitáři původně neexistoval,
> přestože ho dokumenty uváděly. Byl vytvořen dodatečně 2026-12-04 na merge commitu C09
> `3c55a14` (merge PR #18, 2026-11-16); CI run
> [43901368574](https://github.com/Ten-James/swi-proj/actions/runs/43901368574) na tomto
> commitu skončil **success** (ověřeno `gh run view 43901368574`: `headSha` `3c55a14…`,
> `conclusion` `success`).

## 3. Dotčená tvrzení, nové AC a nezměněný regresní základ

Nové AC-01 až AC-07
(CR-08); beze změny `BR-01`–`BR-06`, `REQ-01`–`REQ-12` a celá C02 sada.

## 4. Změněný kód, data, konfigurace, ADR a zdůvodněné N/A

| Oblast | Změna | Commit |
|---|---|---|
| Spec, verification plan, C05 DD, UC2, OP-01 karta, team approval, diagram 17 | `BR-07` / `REQ-13` a pořadí kontrol Create | `92685a6` |
| Testy (před implementací) | 6 unit případů `BR-07`, `scripts/cr08-acceptance-tests.ts` (TC-CR08-01…06) | `4c593fc` |
| `src/lib/reservation-policy.ts` | `SLOT_MINUTES`, `MAX_DURATION_MINUTES`, `isSlotAligned`, `assertSlotGranularity`, 2 kódy | `c568119` |
| `src/lib/reservation-service.ts` | 1 volání v `createReservation` za `BR-06`, před transakcí | `c568119` |
| `src/lib/api-error-response.ts` | `NOT_SLOT_ALIGNED`, `DURATION_EXCEEDED` → 400 | `c568119` |
| `src/app/reservation-app.tsx` | `step` 15 min, pevný `min` jako základ mřížky, nápověda | `c568119`, `8302d3c` |
| Automatizace a release | `scripts/verify.ts`, `scripts/release-manifest.ts`, CI na `npm run verify`, `.nvmrc`, `engines`, verze 0.3.0, README | `3b7d51f`, `da78481` |
| Repozitář | `.env` přestal být verzovaný (nález čistého checkoutu) | `abeb5d7` |
| `prisma/` (schéma, migrace, seed) | N/A — pravidlo se týká jen nových požadavků | — |
| ADR-001 / architektura | N/A — vlastník a hranice beze změny, `test:architecture` PASS | — |
| Availability, Cancel, Approve | N/A — záměrně beze změny (AC-06, Impact Matrix) | — |

`git diff c08-baseline abeb5d7 --stat -- src` = 4 soubory, +51 / −2 řádků.

## 5. Peer review

| Review | Kdo | Zpochybněný předpoklad / nález | Vyřízení |
|---|---|---|---|
| Pre-review diffu C09 (AI asistent, ne člen týmu) | Claude Code (`code-review`, medium) | (1) `verify` mohl testovat cizí server, který už běžel na portu 3100; (2) manifest mohl převzít výsledek verify z jiného commitu; (3) digest buildu nesouhlasil s nahraným CI artefaktem kvůli symlinkům v `.next/node_modules` | všechny 3 opraveny v `da78481`, verify znovu PASS |
| Ruční kontrola UI (autor) | agentt015 + Claude Code | React synchronizuje atribut `value`, prohlížeč z něj počítá `step`, takže nezarovnaný čas formulář nezablokoval | opraveno pevným `min` (`8302d3c`); v prohlížeči ověřeno: 10:07 → „two nearest valid values are … 10:00 … 10:15“, 10:15 projde, interval 5 h → hláška serveru „A Reservation may last at most 4 hours“ |
| Peer review CR-08 a PR (člen týmu) | **James Indrák — PENDING** | ke zpochybnění: 4 h vs. „Data Pipeline Bot“; grandfathering starých dat; Availability bez `BR-07` | doplní reviewer |

> **Pozdější stav (2026-12-04):** stále PENDING; zaznamenání čeká na tým (viz `../../SUBMISSION.md`).

## 6. Testy — předem určený oracle, skutečný výsledek

| Test ID | Nezávislý přijatý oracle | Přesný příkaz / data | Očekáváno | Skutečnost | Verdikt | Evidence |
|---|---|---|---|---|---|---|
| Nový: TC-CR08-01…06 **před implementací** | CR-08 AC-01…07 | `npm run test:cr08` na nezměněném kódu (`92685a6`, `src/` = baseline) | nové chování chybí → 02/03/04/06 FAIL, 01/05 PASS | `[10:07,10:52)` → `201 CONFIRMED`; 4:15 → `201`; `17:07+01:00` → `201`; nezarovnané u neaktivního Agenta → `404` | očekávaný **FAIL** (oracle nezávisí na novém kódu) | běh 2026-11-09, výpis níže |
| Nový: TC-CR08-01 | AC-01, AC-03 | `[10:00,11:00)` a `[12:00,16:00)` 2035-03-20 | `201 CONFIRMED` ×2, oba řádky v DB | `201` ×2; DB `CONFIRMED [10:00,11:00)`, `[12:00,16:00)` | **PASS** | verify `da78481`, `abeb5d7`, CI |
| Nový: TC-CR08-02 | AC-02 | `:07`, `:00:30`, `.001` | `400 NOT_SLOT_ALIGNED`, 0 řádků | `400 {"code":"NOT_SLOT_ALIGNED"}` ×3; 0 řádků | **PASS** | dtto |
| Nový: TC-CR08-03 | AC-03 | 4:15 a 72 h | `400 DURATION_EXCEEDED`, 0 řádků | `400 {"code":"DURATION_EXCEEDED"}` ×2; 0 řádků | **PASS** | dtto |
| Nový: TC-CR08-04 | AC-05 | `19:45+05:45`, `17:07+01:00` | `201` uloženo `14:00Z`; `400` | `201`, DB `[14:00Z,15:00Z)`; `400 NOT_SLOT_ALIGNED`; 1 řádek | **PASS** | dtto |
| Nový: TC-CR08-05 | AC-06 | stará nezarovnaná `PENDING_APPROVAL` + stará 72h `CONFIRMED` (přímá fixtura) | Approve `200 CONFIRMED`, Cancel `200 CANCELLED`, intervaly beze změny | přesně tak; DB `CONFIRMED [10:07,10:52)`, `CANCELLED [03-21,03-24)` | **PASS** | dtto |
| Nový: TC-CR08-06 | AC-07 | minulost + `:07`; `:07` na neaktivním; kontrola zarovnaného na neaktivním | `START_IN_PAST`; `NOT_SLOT_ALIGNED`; `404` | přesně tak; 0 řádků | **PASS** | dtto |
| Nový: unit `BR-07` | C05 DD §4 `assertSlotGranularity` | `npm run test:c05` | 26/26 (20 + 6) | 26/26; před implementací 20/26 | **PASS** | dtto |
| C08 regression TC-01 | `BR-01`, `BR-02` | `npm run test:c08` | sousední Create `201`, 2× `CONFIRMED`, 0 překryvů | shodné, opakováno po resetu | **PASS** | dtto |
| C08 regression TC-02 | `BR-02` | `npm run test:c08` | překryv `409 AGENT_UNAVAILABLE`, B2 neuložen | shodné, opakováno po resetu | **PASS** | dtto |
| Regression C02 | spec v0.2.1 | `npm run test:c02` | 31/31 beze změny skriptu | 31/31 | **PASS** | dtto |
| Regression C01, architektura, lint, typecheck, build | dřívější kontrakty | `npm run verify` | PASS | PASS | **PASS** | dtto |

Výpis z běhu nových testů proti nezměněnému kódu (tests-first, 2026-11-09):

```text
TC-CR08-02 — AC-02: unaligned minute / second / millisecond is rejected, nothing stored
  FAIL  2 POST [10:07,10:52)
        expected: 400, code NOT_SLOT_ALIGNED, no id
        actual:   201 {"id":"cmw9fdvxa0008pcna84y91dpz",...,"status":"CONFIRMED"}
TC-CR08-03 — AC-03: longer than 4 h is rejected, nothing stored
  FAIL  1 POST [12:00,16:15) (4 h 15 min)
        actual:   201 {...,"status":"CONFIRMED"}
TC-CR08-06 — AC-07: rule order BR-06 → BR-07 → BR-05
  FAIL  2 POST unaligned [10:07,11:00) on an inactive Agent
        actual:   404 {"error":"Agent not found or inactive"}
Summary: 01 PASS, 02 FAIL, 03 FAIL, 04 FAIL, 05 PASS, 06 FAIL — CR-08 acceptance FAILED
```

## 7. Skutečná integrační hranice a kontrola committed stavu

HTTP → Next.js Route
Handler → `ReservationService` → SQLite v produkčním `next start`. Každý TC čte
committed řádky raw SQL přes vlastní DB spojení testovacího procesu
(`scripts/lib/db-oracle.ts`, vlastní přepis podmínky překryvu). Negativní případy
ověřují nejen HTTP kód, ale i to, že v DB nevznikl žádný řádek.

## 8. Zámek závislostí, runtime, DB schéma a konfigurace bez tajemství

`package-lock.json`
sha256 `310e0c69…` (od baseline se liší jen verzí 0.3.0 a `engines`; závislosti
beze změny), instalace `npm ci`; Node 22 (`.nvmrc`), lokálně v22.21.1 / npm
10.9.4, CI `ubuntu-latest`; schéma sha256 `46694d5b…`, migrace `20260915071546_init`,
`20261003121659_c02_approval_workflow`, `20261003131709_c02_authentication`;
konfigurace jen `DATABASE_URL` (soubor SQLite), žádná tajemství.

## 9. Čistý checkout, build, testy a spuštění

```bash
git clone https://github.com/Ten-James/swi-proj.git && cd swi-proj
git checkout abeb5d7        # po vydání: git checkout v0.3.0-rc.1
cp .env.example .env        # volitelné
npm ci
npm run verify              # build, start, všechny testy, release/manifest.json
npm run db:deploy && npm run db:seed && npm start   # ruční spuštění (port 3000)
```

## 10. CI job / automatický skript, pozorovaný výsledek a odkaz na log

| Commit | Run | Výsledek | Artefakt |
|---|---|---|---|
| `da78481` | [42648005792](https://github.com/Ten-James/swi-proj/actions/runs/42648005792) | **success** — jediný krok „Verify (build + all checks)“ za 1 min 37 s | `release-candidate-da78481…` (2 850 684 B, digest `sha256:93739939…`) |
| `abeb5d7` | [42648578259](https://github.com/Ten-James/swi-proj/actions/runs/42648578259) | **success** | `release-candidate-abeb5d7…` (2 850 657 B, digest `sha256:908f39ed…`) |

Lokálně (Linux, Node v22.21.1): `npm run verify` na `da78481` → **verify PASS**,
14/14 kroků, exit 0.

### 10.1 Po sloučení s `main` (2026-11-16)

`origin/main` (`66726a0`, C04 měření a
schválení baseline) sloučen do `c08-controlled-change` (`1b256aa`) a ta do této větve
(`b27d03e`). Konflikty byly jen v dokumentaci. `npm run verify` na `b27d03e` →
**verify PASS**, C02 **34/34** (31 + C04 `QC-01`, `QC-03`, `QC-04`; scénáře používají
zarovnané intervaly, `BR-07` je neovlivní), TC-C08-01/02 a TC-CR08-01…06 PASS. Produktový
kód se sloučením nezměnil: `git diff abeb5d7 b27d03e -- src prisma` je prázdný. Negativní kontrola pipeline: `VERIFY_DATABASE_URL=file:./dev.db`
→ krok „reset isolated database“ FAIL, ostatní NOT RUN, exit 1 (fail-fast a ochrana
`dev.db` fungují).

## 11. Nezávislý reproduktor, postup, skutečný výsledek a případná skrytá oprava

| Pokus | Kdo / kde | Postup | Výsledek |
|---|---|---|---|
| 1 | autor (agentt015 s Claude Code), **ne nezávislý člen**; Linux, Node v22.21.1, nový adresář, `git clone` z GitHubu | `git checkout da78481`, `cp .env.example .env`, `npm ci`, `npm run verify` | verify **PASS** (14/14), ale manifest hlásil `dirty: true`: `.env` byl stále verzovaný, takže krok README změnil sledovaný soubor. **Nález → oprava `abeb5d7`** |
| 2 | autor, stejné prostředí, nový adresář | `git checkout abeb5d7`, stejné příkazy | verify **PASS** (14/14), `git status` čistý, manifest bez `dirty` |
| 3 | **James Indrák — PENDING** | jen podle README, na vlastním stroji (OS/Node doplnit) | *NOT RUN* — doplní reproduktor (čas, OS, Node, příkazy, výsledek, případný blocker) |

Limit autorské reprodukce: stejný stroj a uživatel, takže mohla pomoct teplá npm
cache nebo globální nástroje. Nezávislý pokus jiným členem je proto podmínkou pro
READY.

> **Pozdější stav (2026-12-04):** pokus 3 stále PENDING; zaznamenání čeká na tým (viz `../../SUBMISSION.md`).

## 12. Identita artefaktu (soubor, hash, tag) a předpoklady migrací

Produktem je
Next.js build (`.next/` bez `cache`, `trace`, `diagnostics` a `node_modules`
odkazů) + `package-lock.json` + migrace. `npm run release:manifest` zapisuje
`release/manifest.json` s commitem, BUILD_ID, digestem buildu, hashi lockfile,
schématu a migrací a výsledkem verify (jen pokud patří ke stejnému commitu a buildu).
Build Next.js není bit-reprodukovatelný mezi stroji (BUILD_ID je náhodný), proto je
identitou release candidate **CI artefakt** z commitu RC a jeho manifest:
`release-candidate-<sha>` z běhu na `main` po merge, otagovaný `v0.3.0-rc.1`.
Migrace: žádná nová, `npm run db:deploy` na existující DB nic nemění.

## 13. Omezení obnovy / rollbacku a zbývající rizika

- *Zkouška rollbacku (provedena 2026-11-09):* DB vytvořená a naplněná buildem v0.3
  (`abeb5d7`/`da78481`, Reservation `[2035-05-01T10:00Z, 12:00Z)` vytvořená přes
  API, nezarovnaný pokus `400`) → baseline build `61b4b4c` nad stejným souborem:
  `prisma migrate status` „Database schema is up to date!“, `GET /api/reservations`
  `200` s Reservation z v0.3 a TC-C08-01/02 **PASS** (testovací skripty spuštěné z
  checkoutu v0.3 proti baseline serveru). Rollback je tedy jen výměna buildu, bez
  zásahu do dat.
- Rollback vrací chování v0.2.1: nezarovnané a dlouhé Reservation jsou znovu přijímány.
  Data vzniklá před rollbackem zůstávají platná v obou verzích.
- Přímé zápisy do DB (fixtury, Prisma Studio, SQL) `BR-07` obcházejí, protože DB
  omezení neexistuje (vědomé rozhodnutí v Impact Matrix).
- Klienti mimo UI, kteří posílají libovolné časy, dostanou `400`.
- Přetrvávající rizika z C05 (souběh stojí na SQLite v jednom procesu) se nemění.
- `npm audit` hlásí 17 zranitelností v závislostech (stav baseline, CR-08 je
  neměnil); mimo rozsah tohoto RC.

## 14. Rozhodnutí o release candidate

**CONDITIONAL** — owner agentt015, 2026-11-09.

- Splněno: všechna nová AC a regrese PASS přes skutečnou integrační hranici,
  testy prokazatelně selhaly před implementací, CI na push zelené s artefaktem,
  dva autorské čisté checkouty (druhý po opravě nálezu) PASS, rollback ověřen.
- Podmínky pro změnu na **READY:** (1) peer review CR-08 a PR od Jamese Indráka bez
  blokujícího nálezu; (2) jeho nezávislý čistý checkout podle README PASS;
  (3) merge do `main`, zelené CI na merge commitu a tag `v0.3.0-rc.1` na tomto commitu;
  (4) schválení Specification v0.3 ve [specifikaci § Schválení baseline](../specifikace/specifikace.md).
- Co by vedlo na **HOLD:** FAIL nezávislého checkoutu nebo nález v review, který
  zpochybní AC (např. 4 h nestačí pro „Data Pipeline Bot“ → zpět do C08, varianta D).
- Zelené CI samo o sobě není souhlas s nasazením.

> **Pozdější stav (2026-12-04):** podmínky (1) peer review CR-08, (2) nezávislý čistý
> checkout: stále PENDING; zaznamenání čeká na tým. (4) Schválení Specification v0.3: splněno
> dodatečně 2026-12-04 (KOL0603, [specifikace § 9](../specifikace/specifikace.md#9-schválení-baseline))
> (viz `../../SUBMISSION.md`). Podmínka (3): merge do `main` proběhl jako `3c55a14`, CI
> run 43901368574 na tomto commitu **success**, tag `v0.3.0-rc.1` vytvořen dodatečně
> 2026-12-04 na `3c55a14` (viz [§ 2](#2-před--po)).
