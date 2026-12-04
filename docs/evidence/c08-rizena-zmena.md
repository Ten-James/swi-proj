# C08 — Řízená změna CR-08

> **Cvičení:** C08 · **Platí pro:** výchozí baseline `c08-baseline` (`61b4b4c`, Specification v0.2.1) → navržená Specification v0.3 · **Stav:** historický záznam

Change Card CR-08 (časová granularita a maximální délka Reservation) s Impact Matrix,
variantami, rozhodnutím a předávkou do C09, dále výchozí baseline, krokové test cases
TC-C08-01/02, jejich provedení a CI běh. Implementace a release jsou v
[C09](c09-integrace-a-release.md), pravidlo `BR-07` / `REQ-13` ve
[specifikaci](../specifikace/specifikace.md), rámec projektu v [Rámci projektu](../ramec-projektu.md).

## 1. Change Card CR-08

**Název:** časová granularita a maximální délka Reservation.
**Stav karty:** rozhodnuto ACCEPT (varianta A), peer review **PENDING** — viz
[Peer reviewer](#41-peer-reviewer-a-zpochybněný-předpoklad). Test cases a výsledky:
[sekce 6–10](#6-krok-0--výchozí-baseline).

### 1.1 Zdroj změny a konkrétní potřeba projektu

Administrátor (správce kapacity Agentů) a Useři, kteří nedostanou slot. Účel
systému je „spravedlivé a předvídatelné sdílení omezené výpočetní kapacity“ a
„zabránit tomu, aby jeden uživatel zablokoval kapacitu“ ([Rámec projektu, *Účel*](../ramec-projektu.md#účel)).
`BR-04` ale omezuje jen **počet** aktivních Reservation, ne jejich **délku**. Jeden User
tak může exkluzivního Agenta (`capacity = 1`) zablokovat na dny jedinou Reservation.
Libovolné časy (sekundy, minuty jako `10:07:13`) navíc tříští rozvrh Agenta na krátké
mezery, do kterých se už nikdo nevejde, a Gantt přehled je špatně čitelný. Požadavek
správce: „Rezervace ať jdou po čtvrthodinách a jedna ať netrvá déle než 4 hodiny.“

### 1.2 Výchozí commit/tag, přijatá specifikace, business rules, ADR, schéma a konfigurace

`c08-baseline` = `61b4b4c`; [Specification v0.2.1](../specifikace/specifikace.md) `BR-01`,
`BR-02`, `BR-04`, `BR-06`, OP-01 `REQ-01`–`REQ-04`;
[ADR-001](../architektura/adr-001-vlastnik-zivotniho-cyklu.md) a
[C05 DD](../architektura/detailni-navrh.md); schéma `20261003131709_c02_authentication`;
jediná konfigurace `DATABASE_URL` (bez tajných hodnot).

### 1.3 Dosavadní pozorovatelné chování / omezení

`BR-01` vyžaduje jen platné instanty s offsetem/`Z` a `startTime < endTime`. Na
baseline bylo skutečně pozorováno: `[10:07:13Z, 10:52:41Z)` → `201 CONFIRMED` a
72hodinová Reservation → `201 CONFIRMED`, po které je Agent tři dny `UNAVAILABLE`
([záznam](#9-pozorované-omezení-baseline-podnět-cr-08)).
Jde o chování v souladu se specifikací, tedy o chybějící pravidlo, ne o defekt.

### 1.4 Nové zamýšlené chování, rozsah a výslovně mimo rozsah

Nové pravidlo `BR-07` / `REQ-13` (Specification v0.3) pro **vytvoření** Reservation:

- `startTime` i `endTime` leží na 15minutové mřížce v UTC (minuty ∈ {0, 15, 30, 45},
  sekundy a milisekundy = 0). Protože jsou všechny reálné časové offsety násobkem
  15 minut (např. `+01:00`, `+05:30`, `+05:45`), je instant zarovnaný v UTC zarovnaný
  i v lokálním čase klienta.
- `endTime − startTime ≤ 4 h`; přesně 4 h je dovoleno. Minimum 15 min plyne ze
  zarovnání a z `BR-01` (`startTime < endTime`).
- Pořadí kontrol při Create: `BR-01` (parsování) → `BR-06` → **`BR-07`** →
  `BR-05` / `BR-02` / `BR-04`. Porušení `BR-07` je tedy vstupní chyba (`400`), bez
  čtení DB, a nic se neuloží.
- Existující Reservation (vytvořené před v0.3) se nemění: lze je dál zrušit,
  `PENDING_APPROVAL` dál schválit a `CONFIRMED` dál blokují Agenta podle `BR-02`.

Mimo rozsah: Availability (OP-02) dál přijímá libovolný interval platný podle
`BR-01`, protože jde jen o čtecí dotaz; zaokrouhlování na mřížku; limity
konfigurovatelné per Agent nebo per User; UC4 Edit (v implementaci neexistuje);
redesign UI; minimální předstih rezervace.

> **Pozdější stav (v0.4):** UC4 Edit je implementován jako OP-06; změna Agenta nebo
> intervalu se validuje jako Create včetně `BR-07`
> ([v0.4 — dokončení rozsahu](v0.4-dokonceni-rozsahu.md)).

### 1.5 Akceptační podmínky

| ID | Typ | Podmínka (pozorovatelný kontrakt) |
|---|---|---|
| AC-01 | pozitivní | Create zarovnaného intervalu `[10:00Z, 11:00Z)`, který splní ostatní pravidla → `201`, uloženo `CONFIRMED` (resp. `PENDING_APPROVAL` u Agenta se schválením) |
| AC-02 | negativní | Create s nezarovnaným `startTime` nebo `endTime` (minuta `:07`, sekunda `:30`, milisekunda `.001`) → `400`, `code = NOT_SLOT_ALIGNED`, žádný řádek se neuloží |
| AC-03 | hranice | délka přesně 4:00 → `201`; délka 4:15 → `400`, `code = DURATION_EXCEEDED`, nic se neuloží |
| AC-04 | regrese | `BR-02` beze změny: TC-C08-01 (sousední → `201`) a TC-C08-02 (překryv → `409 AGENT_UNAVAILABLE`) dál PASS; celá C02 sada PASS |
| AC-05 | časová zóna | zarovnání se hodnotí na instantu: `2035-…T19:45:00+05:45` (= `14:00Z`) je přijato a uloženo jako `14:00Z`; `11:07+01:00` je odmítnuto |
| AC-06 | stará data | Reservation uložená před v0.3 s nezarovnaným nebo delším intervalem: `PENDING_APPROVAL` lze schválit (`200 CONFIRMED`), `CONFIRMED` lze zrušit (`200 CANCELLED`); stav a interval se nemění jinak |
| AC-07 | pořadí pravidel | minulý a zároveň nezarovnaný začátek → `400 START_IN_PAST`; nezarovnaný interval u neaktivního Agenta → `400 NOT_SLOT_ALIGNED` (ne `404`) |

## 2. Impact Matrix

**Metoda analýzy dopadu a přesně prohlédnuté artefakty:**
Postup zadání C08: začít od AC-02 („nezarovnaný Create neuspěje“) → najít vlastníka
rozhodnutí (`createReservation` v `src/lib/reservation-service.ts`, pravidla v
`src/lib/reservation-policy.ts`) → sledovat volání od `POST /api/reservations` až k
zápisu `tx.reservation.create` → najít všechny ostatní cesty, které zapisují nebo
čtou intervaly (`grep` na `reservation.create|update`, `startTime`, `endTime` v
`src/`, `prisma/`, `scripts/`) → najít testy, které vytvářejí intervaly. Prohlédnuto:
všechna volání Create v `scripts/c02-verification.ts` (zarovnané, ≤ 1 h; nezarovnané
časy jsou jen v přímých DB fixturách pro Cancel/Approve a v BR-06 testu se začátkem
v minulosti), `scripts/api-persistence-spike.ts` (`10:00–11:00`), `prisma/seed.ts`
(Reservation nevytváří), `src/app/reservation-app.tsx` (dva `datetime-local`).

Cesty dokumentů v tabulce odpovídají stavu repozitáře v C08; dnešní umístění viz
[specifikace](../specifikace/specifikace.md), [use case model](../specifikace/use-case-model.md)
a [index diagramů](../diagramy/README.md).

| Dimenze / přesné místo | CHANGE / CHECK / NO IMPACT a proč | Akce / kontrola | Vlastník / evidence |
|---|---|---|---|
| Spec: `docs/specification.md` `BR-01`, OP-01 | **CHANGE** — nové pravidlo `BR-07` a `REQ-13`, nový chybový výsledek OP-01 | sekce „Specification Baseline v0.3“, verification examples, acceptance review; `docs/team-approval.md` v0.3 | tým; review spec |
| Stavový model (`docs/diagrams/mermaid/08-state-v02.mmd`, C03 `04-state-ownership.mmd`) | **NO IMPACT** — žádný nový stav ani přechod; neplatný Create nevytvoří Reservation (`[none]` zůstává) | ověřit, že diagramy nepotřebují úpravu | review diagramů |
| Aktivita Create (`09-activity-create-v02.mmd`), UC2 (`docs/use-case-model.md`), OP-01 karta `docs/c02/operations/op-01-create-reservation.md` | **CHANGE** — nový rozhodovací krok a alternativní tok | nový diagram `17-activity-create-v03.mmd`, doplnit UC2 a OP-01 kartu | review dokumentace |
| Architektura / ADR-001 | **CHECK** — vlastník zůstává `reservation-service.ts`; pravidlo patří do čisté policy (C05) | `npm run test:architecture` PASS | architecture check |
| Detailní návrh `src/lib/reservation-policy.ts` | **CHANGE** — `SLOT_MINUTES`, `MAX_DURATION_MINUTES`, `assertSlotGranularity`, kódy `NOT_SLOT_ALIGNED` / `DURATION_EXCEEDED`; policy dál bez importů | C05 DD §4/§8/§10 | unit testy `test:c05` |
| `src/lib/reservation-service.ts` `createReservation` | **CHANGE** — volání `assertSlotGranularity` hned za `assertStartsInFuture`, před transakcí | diff review: pořadí kontrol (AC-07) | `test:cr08` |
| `src/lib/api-error-response.ts` | **CHANGE** — oba nové kódy → `400` (`Record<ReservationRuleCode, number>` vynutí úplnost) | typecheck | `test:cr08` (HTTP kód + `code`) |
| `src/app/api/reservations/route.ts` | **CHECK** — kód beze změny; `ReservationRuleViolation` už mapuje `apiErrorResponse` | ověřit odpověď 400 s `code` | `test:cr08` |
| OP-02 Availability `src/app/api/availability/route.ts` | **CHECK → NO CHANGE** — čtecí dotaz nad libovolným intervalem dle `BR-01`; zpřísnění by rozbilo klienty bez užitku | regrese `test:c02` „OP-02 applies half-open interval boundaries“ | `test:c02` |
| OP-04 Cancel, OP-05 Approve (`cancelReservation`, `decideReservation`) | **CHECK** — pracují s již uloženým intervalem; nesmí `BR-07` znovu vyhodnocovat (AC-06) | test se starou nezarovnanou fixturou | `test:cr08` TC-CR08-05 |
| UC4 Edit | **NO IMPACT** — cesta v implementaci neexistuje (žádný endpoint); případná budoucí implementace musí `BR-07` převzít | — | grep `src/app/api` |
| Data / schéma / migrace | **NO IMPACT** — pravidlo se týká jen nových požadavků; `startTime`/`endTime` zůstávají `DATETIME`; stará data se nemigrují (AC-06) | ověřit, že `prisma/` se nemění | `git diff -- prisma` prázdný |
| Další zapisovatelé: `prisma/seed.ts`, Prisma Studio, přímé SQL, test fixtury | **CHECK** — DB omezení (CHECK constraint) neexistuje a nezavádí se; pravidlo platí pro aplikační Create. Seed Reservation nevytváří. Přímý zápis do DB je administrativní zásah mimo kontrakt, stejně jako u `BR-06` | zdokumentovat jako známé omezení | tato karta |
| Import / worker / admin API pro Agenty | **NO IMPACT** — tyto cesty neexistují | — | `find src/app/api` |
| UI `src/app/reservation-app.tsx` | **CHANGE** (malá) — `step` 15 min na obou `datetime-local` a nápověda; autoritativní je server, UI jen zabrání zbytečné chybě | ruční kontrola v prohlížeči | screenshot / poznámka v evidence |
| Admin panel `src/app/admin/admin-panel.tsx` | **NO IMPACT** — Create nevolá | — | — |
| Testy | **CHANGE** — nové unit testy `BR-07` (`test:c05`), nové krokové `test:cr08`; regresní `test:c08` a `test:c02` beze změny | expected psát před implementací; `test:cr08` musí na baseline selhat | logy běhů |
| C04 kvalita (`QC-01`–`QC-04`) | **CHECK** — měřicí scénáře v `c02-verification.ts` používají zarovnané 1h intervaly | regrese `test:c02` | `test:c02` |
| Konfigurace / CI / release | **CHECK / CHANGE** — žádná nová proměnná prostředí (limity jsou konstanty specifikace v0.3); CI doplní `test:cr08`; verze produktu 0.3.0 | `ci.yml`, `package.json` | CI běh |
| Release / recovery | **CHECK** — bez migrace; Reservation vytvořené ve v0.3 jsou platné i pro v0.2.1, rollback kódu tedy nevyžaduje úpravu dat | zkouška rollbacku: baseline build nad DB z v0.3 + `test:c08` | záznam C09 |
| Provoz / uživatel | **CHECK** — klienti s nezarovnanými časy dostanou `400` s jasnou zprávou; existující Reservation zůstávají | text chybových hlášek | `test:cr08` |
| `presentation/` (slide deck) | **NO IMPACT** — samostatný projekt, nesouvisí s runtime | — | — |

> **Pozdější stav (v0.4):** řádky „UC4 Edit“ a „Import / worker / admin API pro Agenty“
> platí jen pro C08 — ve v0.4 přibyly OP-06 Edit Reservation (přebírá `BR-07`) a OP-07
> Agent administration ([v0.4 — dokončení rozsahu](v0.4-dokonceni-rozsahu.md)).

## 3. Možné varianty

| Varianta | Splní AC? | Přínosy | Cena / selhání / obnova | Jak ověřit |
|---|---|---|---|---|
| **A — serverové pravidlo `BR-07` v policy + UI nápověda** | ano (AC-01–07) | malá delta ve vlastníkovi pravidel; platí pro všechny HTTP klienty; bez migrace; rollback jen kódem | starší klienti posílající libovolné časy dostanou `400`; limity jsou pevné konstanty (změna = nový CR) | unit + `test:cr08` (HTTP + nezávislé čtení DB) + regrese `test:c08`/`test:c02` |
| B — jen UI omezení (`step`, výběr délky) | ne — AC-02/03 neplatí pro API klienty (skripty, `curl`) | nejmenší zásah, bez změny API | pravidlo se dá obejít; server dál přijme 72h blok | ruční UI test; nelze prokázat invariant v DB |
| C — server interval zaokrouhlí na mřížku | částečně — AC-02 vyžaduje odmítnutí | uživatel nedostane chybu | skrytá změna požadovaného intervalu; zaokrouhlením může vzniknout překryv se sousedem (`409`, který klient nečeká); nejasné, kam zaokrouhlit | testy zaokrouhlení obou hranic + konfliktů |
| D — max. délka per Agent (`Agent.maxDurationMinutes`) | ano, flexibilněji | různé limity pro dlouhé batch joby | migrace schématu, chybí admin API pro správu Agentů → výrazně větší rozsah; rollback vyžaduje řešit nový sloupec | migrace + admin API testy |
| E — nic neměnit, Admin ručně ruší dlouhé Reservation | ne | žádná změna kódu | závisí na pozornosti Admina; ruší už potvrzené Reservation (horší pro Usera než odmítnutí předem) | procesní záznam |

**Důsledek nečinnosti / proveditelná alternativa:** jeden User může dál zablokovat
exkluzivního Agenta na libovolně dlouhou dobu, `BR-04` to nezachytí a rozvrh se dál
tříští. Kompenzace bez kódu (E) přesouvá problém na Admina a zhoršuje dopad na Usera.

## 4. Peer review a rozhodnutí

### 4.1 Peer reviewer a zpochybněný předpoklad

Reviewer: **James Indrák — PENDING** (review request na PR C08; výsledek se zapíše sem).
Předpoklady k ověření: (1) zda 4 h stačí i pro Agenta „Data Pipeline Bot“
(„scheduled data-processing jobs“); (2) zda je přijatelné, že Availability
nezarovnaný dotaz dál zodpoví; (3) zda grandfathering starých dat neodporuje
požadavku správce.

> **Pozdější stav (2026-12-04):** stále **PENDING**; zaznamenání čeká na tým (viz `../../SUBMISSION.md`).

### 4.2 Rozhodnutí (ACCEPT / REJECT / DEFER / NO_CHANGE), vlastník, datum, zdůvodnění

**ACCEPT — varianta A**, owner agentt015 (za tým), 2026-11-09. A jako jediná splní
AC-02/AC-03 pro všechny klienty bez migrace a bez skryté změny požadovaného
intervalu. Je reverzibilní a staví na existujícím vlastníkovi pravidel (ADR-001,
C05). Varianta D je **DEFER** jako budoucí CR s podmínkou: konkrétní Agent s
doloženou potřebou delších jobů a existující admin API pro Agenty.

## 5. Předávka do C09

**Při ACCEPT: ohraničená delta pro C09 a nové / regresní test oracles:**

| Položka předávky | Obsah |
|---|---|
| Výchozí stav | `c08-baseline` (`61b4b4c`), `BR-01`/`BR-02` v0.2.1, TC-C08-01/02 PASS (2026-11-09) |
| Přijatá změna | CR-08: Create odmítne nezarovnaný interval a interval delší než 4 h (`400`, `NOT_SLOT_ALIGNED` / `DURATION_EXCEEDED`) |
| Ohraničená delta | `reservation-policy.ts` (konstanty + `assertSlotGranularity` + 2 kódy), `reservation-service.ts` (1 volání), `api-error-response.ts` (2 mapování), `reservation-app.tsx` (`step`, nápověda); bez změny `prisma/` |
| Nový oracle (TC-CR08) | 01: `[10:00,11:00)` a přesně 4 h → `201`; 02: `:07`, `:00:30`, `.001` → `400 NOT_SLOT_ALIGNED`, 0 nových řádků; 03: 4:15 a 72 h → `400 DURATION_EXCEEDED`, 0 nových řádků; 04: `+05:45` zarovnané → `201` uloženo `14:00Z`, `+01:00` nezarovnané → `400`; 05: stará nezarovnaná `PENDING_APPROVAL` → Approve `200 CONFIRMED`, stará 72h `CONFIRMED` → Cancel `200 CANCELLED`; 06: minulost + nezarovnané → `400 START_IN_PAST`, neaktivní Agent + nezarovnané → `400 NOT_SLOT_ALIGNED`; 07: TC-C08-01/02 |
| Regrese | `test:c08`, `test:c02` (31 scénářů), `test:c05`, `test:architecture`, `test:api-persistence` |
| Technické riziko | přímé zápisy do DB pravidlo obcházejí (vědomě, viz Impact Matrix); klienti mimo UI mohou posílat nezarovnané časy → `400` |
| Práce v C09 | PR s implementací, `test:cr08` nejdřív FAIL na nezměněném kódu, pak PASS; jeden příkaz pro build a testy v CI; čistý checkout; RC manifest; rozhodnutí o RC |

**Při NO_CHANGE / REJECT:** N/A (rozhodnuto ACCEPT).

**Otevřená nejistota / sledování nebo spouštěč dalšího rozhodnutí:** výsledek peer review
(Indrák); požadavek na delší joby (→ varianta D); potřeba kapacity > 1 (pak se
`BR-02` i tento CR musí přehodnotit). Stav v C08: **PLANNED**.

**Stav po C09 (2026-11-09):** **IMPLEMENTED** (`c568119`, `8302d3c`) a **VERIFIED**
automatizovanými testy (TC-CR08-01…06, TC-C08-01/02, C02, unit), v CI i ve dvou
autorských čistých checkoutech. Release candidate je **CONDITIONAL**, dokud chybí
peer review a nezávislý checkout Jamese Indráka
([C09 záznam](c09-integrace-a-release.md)).

## 6. Krok 0 — výchozí baseline

| Položka | Hodnota |
|---|---|
| Commit / tag | `61b4b4c` (merge PR #15), anotovaný tag `c08-baseline` |
| Přijatá specifikace | [Specification Baseline v0.2.1](../specifikace/specifikace.md): `BR-01` (polouzavřené `[start,end)`, instant s offsetem/`Z`), `BR-02` (žádný překryv `CONFIRMED` jednoho Agenta), `BR-04`, `BR-06`, OP-01 / `REQ-01`–`REQ-04` |
| Architektura | [ADR-001](../architektura/adr-001-vlastnik-zivotniho-cyklu.md) — jediný vlastník životního cyklu `src/lib/reservation-service.ts`, pravidla v `src/lib/reservation-policy.ts` ([C05 DD](../architektura/detailni-navrh.md)) |
| DB schéma | `prisma/schema.prisma` (sha256 `46694d5b…`), 3 migrace, poslední `20261003131709_c02_authentication`; SQLite přes `@prisma/adapter-better-sqlite3` |
| Runtime | Node.js 22 (lokálně v22.21.1 / npm 10.9.4 na Linuxu; CI `ubuntu-latest` + `actions/setup-node` 22), Next.js 16.3.5, React 19.2.8, Prisma 7.10.0, better-sqlite3 12.11.1 |
| Zámek závislostí | `package-lock.json` (sha256 `6cf8b8d8…`), instalace `npm ci` |
| Testovací konfigurace | izolovaná DB `DATABASE_URL="file:./test.db"` (soubor se před během smaže), žádné tajné hodnoty; demo Admin ze seedu (`README.md`) |
| Příprava dat | `npm run db:deploy && npm run db:seed` (4 Agenti, demo Admin); fixtury test cases vytváří vlastní Agenty a Usery a po běhu je mažou |
| Známé testy na baseline | `test:c05` (20 unit), `test:c02` (31 E2E), `test:architecture`, `test:api-persistence` |

Obnovení stejného výchozího stavu jiným členem:

```bash
git checkout c08-baseline
npm ci
rm -f test.db
DATABASE_URL="file:./test.db" npm run db:deploy
DATABASE_URL="file:./test.db" npm run db:seed
DATABASE_URL="file:./test.db" npm run build
DATABASE_URL="file:./test.db" npm start            # terminál 1
DATABASE_URL="file:./test.db" npm run test:c08     # terminál 2 (skript přidán v C08, viz níže)
```

Testovací skript `scripts/c08-baseline-tests.ts` (+ helpery `scripts/lib/`) vznikl v
C08 a nemění produkt: `git diff c08-baseline <C08 commit> -- src prisma` je prázdný.
Pro běh se do pracovní kopie baseline přenáší jen adresář `scripts/`.

## 7. Krok 2 — krokové test cases (Expected napsáno před během)

Společné: Agent R1 je exkluzivní (`capacity = 1`, `requiresApproval = false`), všechny
časy jsou UTC instanty dne 2035-03-12 (vždy v budoucnosti, `BR-06`), intervaly
polouzavřené `[start,end)`. Dva intervaly se překrývají právě když
`a.start < b.end && b.start < a.end`. Oracle čte committed řádky z tabulky
`Reservation` raw SQL dotazem v testovacím procesu (`scripts/lib/db-oracle.ts`),
tedy přes jiné DB spojení než server, a podmínku překryvu přepisuje samostatně, bez
volání aplikační policy.

### 7.1 TC-C08-01 — sousední Create zachovává BR-02

- **Testovací báze:** `BR-01`, `BR-02`, OP-01 `REQ-01`–`REQ-03` @ v0.2.1; riziko C04 `QC-04`.
- **Baseline:** `c08-baseline` (`61b4b4c`), schéma `20261003131709_c02_authentication`, Node 22, `next build` + `next start`, příkaz `npm run test:c08`.
- **Předpoklady:** běžící aplikace nad izolovanou `test.db` po `db:deploy` + `db:seed`; User U1 (vlastník B1) a User U2 (žadatel) registrovaní přes `/api/auth/register`, oba s výchozím limitem `maxReservations = 3` a bez jiných Reservation.
- **Testovací data:** B1 = `CONFIRMED` R1 `[2035-03-12T10:00Z, 11:00Z)` (fixtura); B2 = požadavek U2 na R1 `[11:00Z, 12:00Z)`.

| # | Akce / vstup | Očekávání PŘED během | Skutečnost PO běhu | Evidence |
|---|---|---|---|---|
| 1 | Smazat Reservation R1, vložit B1 `CONFIRMED` | fixtura uložena | B1 uložena (`cmw9f5vvj…`) | log krok 1 |
| 2 | Nezávisle přečíst uložené řádky R1 | právě 1 řádek: `CONFIRMED [10:00,11:00)` | `CONFIRMED [10:00Z,11:00Z)`, 1 řádek | log krok 2 |
| 3 | `POST /api/reservations` B2 `[11:00,12:00)` se Session U2 | `201`, `status = CONFIRMED` (sousední intervaly se nepřekrývají) | `201 {"status":"CONFIRMED"}`, id `cmw9f5vxs…` | log krok 3 |
| 4 | Znovu přečíst committed stav R1 | 2 řádky, oba `CONFIRMED` `[10:00,11:00)` a `[11:00,12:00)`; uložené B2 má vrácené id; 0 překrývajících se `CONFIRMED` dvojic | 2× `CONFIRMED` `[10:00,11:00)` + `[11:00,12:00)`, B2 = vrácené id, `overlapPairs=0` | log krok 4 |
| 5 | Reset a zopakovat kroky 1–4, nakonec smazat data R1 | stejný výsledek; R1 bez řádků | opakování: `201 CONFIRMED`, 2× `CONFIRMED`, `overlapPairs=0`; po resetu 0 řádků | log kroky 1–5 (repeat) |

- **Koncová podmínka / oracle:** v DB 2× `CONFIRMED` pro R1, `confirmedOverlapPairs(R1) = 0`.
- **Verdikt:** **PASS** — 2026-11-09, viz běh níže (všech 9 kroků PASS).

### 7.2 TC-C08-02 — překrývající se Create je odmítnut (BR-02)

- **Testovací báze:** `BR-02`, OP-01 `REQ-03`, alternativní výsledek „overlap → reject, no Reservation created“ @ v0.2.1.
- **Baseline / předpoklady:** stejné jako TC-C08-01.
- **Testovací data:** B1 = `CONFIRMED` R1 `[10:00Z, 11:00Z)`; B2 = požadavek U2 na R1 `[10:30Z, 11:30Z)`. Konkrétní HTTP kód je dán přijatým kontraktem C05 (`AGENT_UNAVAILABLE` → `409`).

| # | Akce / vstup | Očekávání PŘED během | Skutečnost PO běhu | Evidence |
|---|---|---|---|---|
| 1 | Smazat Reservation R1, vložit B1 `CONFIRMED` | fixtura uložena | B1 uložena (`cmw9f5w46…`) | log krok 1 |
| 2 | Nezávisle přečíst výchozí stav | právě 1 řádek: B1 `CONFIRMED [10:00,11:00)` | B1 `CONFIRMED [10:00Z,11:00Z)`, 1 řádek | log krok 2 |
| 3 | `POST /api/reservations` B2 `[10:30,11:30)` se Session U2 | `409`, `code = AGENT_UNAVAILABLE`, žádné `id` | `409 {"error":"Agent is not free in the requested time window","code":"AGENT_UNAVAILABLE"}`, bez `id` | log krok 3 |
| 4 | Přečíst committed stav po odmítnutí | B1 beze změny `CONFIRMED [10:00,11:00)`; R1 má stále právě 1 řádek (B2 neuložen); 0 překrývajících se dvojic | B1 `CONFIRMED [10:00,11:00)` beze změny, `rows=1`, `overlapPairs=0` | log krok 4 |
| 5 | Reset a zopakovat kroky 1–4, nakonec smazat data R1 | reprodukovatelný stejný výsledek | opakování: stejné `409 AGENT_UNAVAILABLE`, `rows=1`; po resetu 0 řádků | log kroky 1–5 (repeat) |

- **Koncová podmínka / oracle:** R1 obsahuje jen B1, `confirmedOverlapPairs(R1) = 0`.
- **Verdikt:** **PASS** — 2026-11-09, viz běh níže (všech 9 kroků PASS).

**Co tyto případy nepokrývají:** souběžné konfliktní Create (pokrývá C02 scénář
„OP-03 allows at most one concurrent conflicting Create“ a C04 `QC-01`), cestu
Approve (C02 OP-05 scénáře) a Agenty s kapacitou > 1 (v systému neexistují,
`capacity = 1`).

## 8. Krok 2 — skutečné provedení proti baseline

Provedeno 2026-11-09 (Linux, Node v22.21.1) proti `next build` + `next start` nad
čerstvou `test.db` (`db:deploy` + `db:seed`). Testovací commit `1e88185` mění jen
`scripts/`, `package.json` (nový skript) a CI; hlavička běhu potvrzuje, že `src/` a
`prisma/` odpovídají `c08-baseline`.

```text
$ DATABASE_URL="file:./test.db" npm run test:c08
C08 baseline regression test cases (TC-C08-01, TC-C08-02)
  commit       = 1e88185
  API_URL      = http://localhost:3000
  DATABASE_URL = file:./test.db
  started      = 2026-11-09T15:31:48.663Z

TC-C08-01 — positive adjacent Create keeps BR-02
  PASS  3 POST /api/reservations B2 [11:00,12:00) as another User
        actual:   201 {"id":"cmw9f5vxs0004rnna12ertw3v",...,"status":"CONFIRMED"}
  PASS  4 read committed state of R1 in the test process
        actual:   CONFIRMED [2035-03-12T10:00:00.000Z, 2035-03-12T11:00:00.000Z);
                  CONFIRMED [2035-03-12T11:00:00.000Z, 2035-03-12T12:00:00.000Z); ... overlapPairs=0
  ... (kroky 1–4 opakovány po resetu se stejným výsledkem)
  PASS  5 reset test data  — actual: 0 rows
TC-C08-01 verdict: PASS

TC-C08-02 — negative overlapping Create is rejected (BR-02)
  PASS  3 POST /api/reservations B2 [10:30,11:30) as another User
        actual:   409 {"error":"Agent is not free in the requested time window","code":"AGENT_UNAVAILABLE"}
  PASS  4 read committed state after the rejected request
        actual:   B1=CONFIRMED [2035-03-12T10:00:00.000Z, 2035-03-12T11:00:00.000Z); rows=1; overlapPairs=0
  ... (kroky 1–4 opakovány po resetu se stejným výsledkem)
TC-C08-02 verdict: PASS

C08 baseline regression PASSED          (exit code 0)
```

Stávající sada na stejné baseline a DB (stejný den): `test:c02` **PASS 31/31**,
`test:api-persistence` **PASS**, `test:c05` **PASS 20/20**, `test:architecture`
**PASS**. CI běh na PR C08: odkaz doplněn v sekci „CI“ níže.

**Limit důkazu:** jde o sekvenční požadavky jednoho klienta; souběh ověřují C02/C04
scénáře. Fixtura B1 je zapsána přímo do DB (aplikace nemá admin API pro import),
což odpovídá existujícímu C02 postupu.

## 9. Pozorované omezení baseline (podnět CR-08)

Stejná baseline a server, Agent „Vision Analyst“ (`requiresApproval = false`),
nově registrovaný User. Příkazy (bash; v PowerShellu stejné tělo přes
`Invoke-RestMethod`):

```bash
curl -s -c jar -H 'Content-Type: application/json' \
  -d '{"name":"C08 probe","email":"c08-probe@test.local","password":"C08Probe123!"}' \
  http://localhost:3000/api/auth/register
curl -s -b jar -H 'Content-Type: application/json' \
  -d '{"agentId":"<Vision Analyst id>","startTime":"2035-03-13T10:07:13Z","endTime":"2035-03-13T10:52:41Z"}' \
  http://localhost:3000/api/reservations
curl -s -b jar -H 'Content-Type: application/json' \
  -d '{"agentId":"<Vision Analyst id>","startTime":"2035-03-14T00:00:00Z","endTime":"2035-03-17T00:00:00Z"}' \
  http://localhost:3000/api/reservations
```

| Požadavek | Pozorovaná odpověď | Uložený stav (nezávislé SQL čtení) |
|---|---|---|
| `[10:07:13Z, 10:52:41Z)` | `201 {"status":"CONFIRMED"}` | `CONFIRMED [2035-03-13T10:07:13Z, 10:52:41Z)` |
| `[2035-03-14T00:00Z, 2035-03-17T00:00Z)` (72 h) | `201 {"status":"CONFIRMED"}` | `CONFIRMED [2035-03-14T00:00Z, 2035-03-17T00:00Z)` |
| `GET /api/availability` 2035-03-15 `[10:00,11:00)` | `200 {"availability":"UNAVAILABLE"}` | — Agent blokován třemi dny jednou Reservation |

Chování je v souladu s v0.2.1 (specifikace žádnou granularitu ani maximální délku
nedefinuje), tedy nejde o defekt, ale o chybějící pravidlo — vstup pro CR-08.

## 10. CI běh pro C08

Push větve `c08-controlled-change` (commit `650bcfe`) →
[GitHub Actions run 42646071124](https://github.com/Ten-James/swi-proj/actions/runs/42646071124):
**success**, včetně kroku „Run C08 baseline regression test cases“. Na `ubuntu-latest`
(Node 22) tedy TC-C08-01/02 nezávisle prošly proti nezměněnému produktu.
