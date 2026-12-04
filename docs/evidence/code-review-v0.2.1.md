# Code review — Specification Baseline v0.2.1

> **Cvičení:** code review po C05 (2026-10-19) · **Platí pro:** Specification Baseline v0.2.1, commit `6fd380f` · **Stav:** historický záznam

Opravy nálezů code review 2026-10-19 (větev `fix/review-findings`, merge PR #13), které
vedly ke specifikaci v0.2.1 (`BR-06`, zpřísnění `BR-01`). Pravidla jsou ve
[specifikaci](../specifikace/specifikace.md), předchozí stav v
[C05 detailním návrhu](c05-detailni-navrh.md), navazující měření v [C04](c04-kvalita-a-mereni.md).

## 1. Nálezy a opravy

Každý nález byl nejdřív reprodukován na běžící aplikaci, pak opraven ve zdroji, kam patří.

| # | Nález (reprodukce) | Zdroj chyby | Oprava |
|---|---|---|---|
| 1 | registrace e-mailu existujícího účtu bez hesla převzala účet i jeho Reservations | implementace | `register` vrací 409 pro jakýkoliv existující účet; souběh rozhoduje unique index (P2002 → 409) |
| 2 | Create se `startTime` v roce 2020 → 201 `PENDING_APPROVAL` | specifikace (chybělo pravidlo) | nové `BR-06`, `assertStartsInFuture` v policy, kód `START_IN_PAST` → 400 |
| 3 | čas bez offsetu (`2030-01-01T10:00:00`) přijat v časové zóně serveru | specifikace + implementace | `BR-01` vyžaduje offset/`Z`; `parseInterval` v `request-body.ts` pro Create i Availability |
| 4 | poznámka 200 KB → 201 | implementace | limit 500 znaků → 400 |
| 5 | login neznámého e-mailu rychlejší (bez scrypt); žádný limit pokusů | implementace | `verifyAgainstDummy`; `login-throttle.ts` – 5 chyb / 15 min na e-mail → 429 + `Retry-After` |
| 6 | Gantt přehled skrýval Reservations neaktivních Agentů | implementace (UI) | seskupení podle Agenta z Reservation, ne ze seznamu aktivních |
| 7 | překryv při Create rozhodovala service (`ApiError`), ne policy | design ↔ code (DD §11 PARTLY) | `assertNoConfirmedOverlap` sdílí Create i Approve; HTTP 409 beze změny |
| 8 | `prisma7.config.ts` – nestandardní název konfigurace | konfigurace | `prisma.config.ts`, výchozí `DATABASE_URL` |
| 9 | `.env` verzovaný | repozitář | `.env` v `.gitignore`, přidán `.env.example` |
| 10 | E2E fixture spoléhala na chybu #1 (vytvoření Usera bez hesla a následná „registrace“) | test | helper `registeredUser` |
| 11 | *(druhé kolo review)* `2030-02-31` se tiše posunulo na 3. 3., `24:00` na další den | implementace | `parseInstant` kontroluje kalendářní den a hodinu |
| 12 | *(druhé kolo review)* paralelní dávka loginů prošla limitem, dokud běžel scrypt | implementace | pokus se započítá před ověřením hesla (`beginLoginAttempt`), úspěch čítač maže |

Také: CI nově spouští lint, typecheck, `test:c05`, `test:architecture`,
`test:api-persistence` i `test:c02`; E2E skripty respektují `API_URL`.

> **Pozdější stav:** nález 9 se v C09 ukázal jako neúplný — `.env` zůstal ve
> sledovaných souborech až do commitu `abeb5d7` ([C09](c09-integrace-a-release.md)).

## 2. Ověření

Spuštěno 2026-10-19 na čisté SQLite (`db:deploy` + `db:seed`) a `next dev`:

| Kontrola | Výsledek |
|---|---|
| `npm run test:c05` | **PASS** — 20/20 (+ `BR-06`, sdílený overlap, parsování intervalu, throttle) |
| `npm run test:architecture` | **PASS** |
| `npm run test:c02` | **PASS** — 31/31 (+ převzetí účtu, throttle, `BR-06`, offset, délka poznámky); spuštěno dvakrát po sobě proti `next build` + `next start` |
| `npm run test:api-persistence` | **PASS** |
| `npm run lint`, `npm run typecheck`, `npm run build` | **PASS** |

## 3. Zbývající riziko

- Throttle je v paměti procesu – platí jen pro jednoprocesové nasazení dle
  ADR-001; útočník jím může dočasně zablokovat přihlášení cizího e-mailu.
- `BR-06` a v0.2.1 byly schváleny týmem ([specifikace § Schválení baseline](../specifikace/specifikace.md)).
