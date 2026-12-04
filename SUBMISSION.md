# Závěrečné odevzdání

<!-- Index existujících artefaktů. Cesty jsou relativní ke kořeni projektu. Chybějící nebo neověřené položky jsou označené. -->

## 1. Identifikace

- **Projekt / doména rezervací:** AI Agent Reservation System. Exkluzivní rezervace
  výpočetního času sdílených AI Agentů s volitelným schválením Adminem (Next.js 16,
  Prisma 7, SQLite).
- **Tým / cvičení:** tým IND0040, cvičení C01–C12.
- **Členové (login):** IND0040, PRO0458, KOL0603, MER0126.
- **Repozitář:** <https://github.com/Ten-James/swi-proj> (veřejný: commity, PR, tagy i běhy
  GitHub Actions jsou dostupné bez přihlášení).
- **Odevzdaný commit / tag:** tag `v0.4.0` (verze `0.4.0` v `package.json`). ZIP obsahuje
  stejný strom bez `node_modules/`, `.next/`, `release/` a `*.db`. Tag je na větvi
  `final-submission`; finální verify proběhl na kódu commitu `764b183`, pozdější commity mění
  jen dokumentaci ([v0.4 § 3.2](docs/evidence/v0.4-dokonceni-rozsahu.md#32-finální-běh)).
- **Build, spuštění, testy:** [`README.md`](README.md): sekce *Požadavky*, *Spuštění*,
  *Ověření jedním příkazem (C09)* (`npm ci && npm run verify`) a *Jednotlivé sady testů*.
  Výstupy finálního běhu jsou přiložené v [docs/evidence/vysledky-testu/](docs/evidence/vysledky-testu/README.md),
  screenshoty běžící aplikace v [docs/evidence/screenshoty/](docs/evidence/screenshoty/README.md).
- **Testovací data a konfigurace:** jediná konfigurace je `DATABASE_URL`
  ([`.env.example`](.env.example), výchozí `file:./dev.db`). Seed [`prisma/seed.ts`](prisma/seed.ts)
  vytvoří 4 Agenty a demo Admina `admin@agents.local` / `Admin123!` (jen demo účet z
  repozitáře, žádné skutečné heslo). `npm run verify` používá izolovanou `verify.db`,
  validace (C11/C12) izolovanou `validation.db` (`npm run validation:setup`).

## 2. Stav produktu

Operace a pravidla jsou definovaná ve [specifikaci](docs/specifikace/specifikace.md).
Testy a jejich mapování na požadavky jsou ve [verifikačním plánu](docs/specifikace/verifikacni-plan.md).
„Verified“ znamená automatický test, který prošel v `npm run verify` lokálně i v CI.

| Funkce / pravidlo | Specified | Designed | Implemented | Verified | Evidence nebo známá mezera |
|---|---|---|---|---|---|
| Create Reservation (OP-01) | YES | YES | YES | YES | spec OP-01; DD § 7–8 *Create*; `createReservation` v `src/lib/reservation-service.ts`; `test:c02` scénáře `OP-01 …`, `test:cr08` |
| Check Availability (OP-02) | YES | YES | YES | YES | spec OP-02; `checkAgentAvailability`; `GET /api/availability`; `test:c02` `OP-02 applies half-open interval boundaries` |
| Confirm Reservation (OP-03) | YES | YES | YES | YES | spec OP-03 (Confirm je atomický krok uvnitř Create, viz spec § Sémantika); `test:c02` `OP-03 allows at most one concurrent conflicting Create`, C04 QC-01/QC-04 |
| Cancel Reservation (OP-04) | YES | YES | YES | YES | spec OP-04; DD § 8 `planCancel`; `test:c02` `OP-04 …`; unit `cancel: …` |
| Approval workflow, C02 v0.2 (OP-05 Approve/Reject, expirace) | YES | YES | YES | YES | spec historie v0.2 a OP-05; architektura H1; DD § 6, § 8 `planDecision`; `test:c02` `OP-05 …`, `REQ-10 …`, `REQ-12 …` |
| Edit Reservation, UC4 (OP-06, v0.4) | YES | YES | YES | YES | spec OP-06, `BR-08`; DD § 8 *Edit*; `editReservation`; `test:v04` TC-V04-01 … 04. Specifikace v0.4 schválena týmem (KOL0603, 2026-12-04) |
| Správa Agentů, UC5 (OP-07, v0.4) | YES | PARTLY | YES | YES | spec OP-07; architektura N (`Agent Service`), DD § 7 jen CRUD bez vlastní logiky; `test:v04` TC-V04-05 … 07 |
| Business rules `BR-01`–`BR-08`, invariant `BR-02` | YES | YES | YES | YES | spec § Doménová pravidla; `BR-02` drží i pod souběhem (C04 QC-01…04 **PASS**); `BR-05` při Create/Edit rozhoduje service, ne policy (vědomě, DD § 9) |
| Autentizace a role (AR-01) | YES | YES | YES | YES | spec AR-01; `test:c02` `Authentication …`, `Login is throttled …`, `Admin API requires the ADMIN role` |

## 3. Deklarovaná dokončená funkcionalita

- **Vybraná funkcionalita:** potvrzení Reservation s invariantem `BR-02`. Do stavu
  `CONFIRMED` vedou dvě cesty: Create u Agenta bez schválení (OP-01/OP-03) a Approve
  Adminem (OP-05). Je to stejná linie jako v C03 (sekvence Approve s konfliktem), C05
  (`planDecision`, `assertCanConfirm`) a v technical review C07 (deck, „Jedna argumentační linie: BR-02“).
- **Uživatelský cíl, rozsah, úspěch:** User chce mít Agenta exkluzivně zajištěného na
  zvolený interval. Úspěch: Reservation je `CONFIRMED` a žádná jiná `CONFIRMED` Reservation
  téhož Agenta se s ní nepřekrývá (`[start, end)`). To platí i tehdy, když konflikt vznikne
  až během čekání na schválení nebo když požadavky přijdou současně.
- **Scénáře:** hlavní OP-01 → `CONFIRMED`, OP-05 Approve → `CONFIRMED`. Alternativní a
  chybové: OP-01 překryv → 409 `AGENT_UNAVAILABLE`; OP-05 konflikt vzniklý během čekání → 409
  a stav zůstává `PENDING_APPROVAL`; neaktivní Agent při Approve → 409 `AGENT_INACTIVE`;
  Approve v `startTime` nebo později → `EXPIRED`; souběžné Create/Approve → právě jeden úspěch.

| Artefakt / tvrzení | Přesná cesta a lokátor |
|---|---|
| Požadavky, scénáře, akceptační podmínky | [specifikace](docs/specifikace/specifikace.md): OP-01, OP-03, OP-05 (Verification examples), `REQ-06`, `REQ-07`, `REQ-09`, `REQ-10`, `REQ-12`; § Requirement acceptance review |
| Use case, activity a state pohledy, pravidla | [use case model](docs/specifikace/use-case-model.md) UC1, UC2, UC8; [diagramy](docs/diagramy/README.md): 07 use case v0.2, 08 state v0.2, 09 activity Create v0.2, 10 activity Approve v0.2, 17 activity Create v0.3; spec `BR-01`, `BR-02`, `BR-05` |
| Architektura (vlastnictví, rozhraní, statický a runtime pohled), ADR | [architektura](docs/architektura/architektura.md) C2 (odpovědnosti), G1–G4, I, N; [ADR-001](docs/architektura/adr-001-vlastnik-zivotniho-cyklu.md); diagramy 03 static, 04 state ownership, 05 runtime |
| Design sequence a class diagram | architektura H1 a H2; [diagramy](docs/diagramy/README.md) 06 approve sequence, 07 design class |
| Detailní návrh (jednotka, kontrakt, logika, větve) | [detailní návrh](docs/architektura/detailni-navrh.md) § 4 (`planDecision`, `assertCanConfirm`, `assertNoConfirmedOverlap`, `overlapBounds`), § 6 sekvence Approve s konfliktem, § 8 rozhodovací logika |
| Skutečná implementace a perzistentní stav | `src/lib/reservation-policy.ts` (`planDecision`, `assertCanConfirm`, `assertNoConfirmedOverlap`, `overlapBounds`); `src/lib/reservation-service.ts` (`createReservation`, `decideReservation`, `findConfirmedOverlap`, transakce `prisma.$transaction`); `src/app/api/reservations/route.ts`, `src/app/api/reservations/[id]/decision/route.ts`; schéma `prisma/schema.prisma` (`Reservation`, `ReservationStatus`) |
| Verifikační případy (pozitivní + negativní/hraniční) | [verifikační plán](docs/specifikace/verifikacni-plan.md) OP-01, OP-03, OP-05; unit (`scripts/c05-unit-tests.ts`): `overlap: touching boundary …`, `overlap: query bounds are strict …`, `decision: at startTime pending expires …`, `confirm: inactive agent and later overlap …`, `overlap rule: …`; E2E (`scripts/c02-verification.ts`): `OP-01 creates a CONFIRMED Reservation without approval`, `OP-02 applies half-open interval boundaries`, `OP-03 allows at most one concurrent conflicting Create`, `OP-05 approves a valid pending Reservation`, `OP-05 rechecks overlap that appeared while waiting`, `OP-05 rechecks Agent activity at decision time`, `REQ-10 allows at most one conflicting concurrent approval`, `C04 QC-01 …`, `C04 QC-04 database holds no overlapping CONFIRMED Reservations`; regrese `scripts/c08-baseline-tests.ts` TC-C08-01/02 |
| Výsledky testů, oracle, testovaná verze | oracle = HTTP odpověď a nezávislé čtení SQLite (`scripts/lib/db-oracle.ts`). [v0.4 § 3.2](docs/evidence/v0.4-dokonceni-rozsahu.md#32-finální-běh): `npm run verify` **PASS** 2026-12-04 (C05 32/32, C02 34/34, TC-C08 2/2, TC-CR08 6/6, TC-V04 7/7, C10 S1–S4); přiložený výstup [docs/evidence/vysledky-testu/verify.log](docs/evidence/vysledky-testu/verify.log); UI průchod Create → kolize → `PENDING_APPROVAL` → Approve na [screenshotech 04–07, 10–11](docs/evidence/screenshoty/README.md). CI GitHub Actions na `main` (run 46387993305 na `2826841`, **success**). Historicky [C04 § 4](docs/evidence/c04-kvalita-a-mereni.md) (34/34, `046bc8c`), [C08](docs/evidence/c08-rizena-zmena.md) TC-C08-01/02 |
| Související nálezy, změny, provozní a validační evidence | [C06](docs/evidence/c06-assessment.md) F1 (chybělo měření souběhu → C04); [C04](docs/evidence/c04-kvalita-a-mereni.md) QC-01…04 a rozhodnutí A; [CR-08](docs/evidence/c08-rizena-zmena.md) AC-04 (regrese `BR-02`); [C10](docs/evidence/c10-provoz-a-logy.md) S1 úspěšné potvrzení, S2 zamítnutá kolize; [v0.4](docs/evidence/v0.4-dokonceni-rozsahu.md) Edit znovu ověřuje `BR-02` bez sebe sama |

- **Známá omezení v tomto rozsahu:** `BR-02` pod souběhem drží díky serializovaným
  zápisům SQLite v jednom procesu (ADR-001, C04 § 6). Pro více procesů nebo jinou DB to
  neplatí a DB constraint neexistuje. Přímé zápisy do DB mimo aplikaci pravidla obcházejí
  (C09, riziko R-05). `BR-05` při Create rozhoduje service (404), ne policy (DD § 9, akce 1
  z CP1 otevřená).

## 4. Index existujících výstupů

Rozcestník dokumentace: [docs/README.md](docs/README.md). Dokumentace byla pro finální
odevzdání sjednocena do struktury `docs/specifikace`, `docs/architektura`, `docs/diagramy`
a `docs/evidence` (česky, jednotná hlavička). Historické baseline zůstávají identifikované
tagy a commity uvedenými v jednotlivých záznamech.

| Zadání | Umístění, verze, evidence, mezery |
|---|---|
| C01 — rámec projektu, review, spike, walking skeleton | [docs/ramec-projektu.md](docs/ramec-projektu.md); [docs/evidence/c01-spike-a-walking-skeleton.md](docs/evidence/c01-spike-a-walking-skeleton.md); test `npm run test:api-persistence` (`scripts/api-persistence-spike.ts`) |
| C02 — specifikace v0.1/v0.2, změna schvalování, verifikace chování | [specifikace](docs/specifikace/specifikace.md) (§ historie v0.2, OP-05, § Schválení baseline); [use case model](docs/specifikace/use-case-model.md); [verifikační plán](docs/specifikace/verifikacni-plan.md); [diagramy chování](docs/diagramy/README.md); [docs/evidence/c02-specifikace-a-aplikace.md](docs/evidence/c02-specifikace-a-aplikace.md); tag `c02-baseline-v0.2` (`b107a9d`, doplněn 2026-12-04); `scripts/c02-verification.ts` |
| C03–C04 — AS-IS, architektura, rozhodnutí, návrh, implementace a konformita | [architektura](docs/architektura/architektura.md) A (AS-IS) – M, N (stav v0.4); [ADR-001](docs/architektura/adr-001-vlastnik-zivotniho-cyklu.md); [docs/evidence/c03-architektura.md](docs/evidence/c03-architektura.md); `npm run test:architecture`; tag `c03-architecture` (`4669362`, doplněn 2026-12-04); C04: [docs/evidence/c04-kvalita-a-mereni.md](docs/evidence/c04-kvalita-a-mereni.md) |
| C05 — detailní návrh, odvozené testy, provedení, shoda DD a kódu | [detailní návrh](docs/architektura/detailni-navrh.md) § 1–11; [docs/evidence/c05-detailni-navrh.md](docs/evidence/c05-detailni-navrh.md); `scripts/c05-unit-tests.ts` (`npm run test:c05`); tag `c05-detailed-design` |
| C06 — hodnocení jiného týmu, přijaté nálezy, vypořádání | naše hodnocení projektu TaksiRezervuj: [docs/evidence/c06-nase-hodnoceni.md](docs/evidence/c06-nase-hodnoceni.md); přijaté hodnocení (tým Parking) a vypořádání F1–F3: [docs/evidence/c06-assessment.md](docs/evidence/c06-assessment.md). Code review v0.2.1: [docs/evidence/code-review-v0.2.1.md](docs/evidence/code-review-v0.2.1.md) |
| C07/C08 (CP1) — A technical review, B rizika, C šestislajdový status report | původní deck: [presentation/agent-reservations.pdf](presentation/agent-reservations.pdf) (A: s. 2–17, C: s. 19–24), zdroj `presentation/src/slides.tsx`; B a stav akcí: [docs/evidence/c07-c08-cp1.md](docs/evidence/c07-c08-cp1.md) § 4–5 |
| C08 — řízená změna, baseline testy, impact/options, rozhodnutí | [docs/evidence/c08-rizena-zmena.md](docs/evidence/c08-rizena-zmena.md) (Change Card CR-08, Impact Matrix, Options A–E, ACCEPT A, TC-C08-01/02); tag `c08-baseline`; `scripts/c08-baseline-tests.ts` |
| C09 — výsledek změny, review, integrace a regrese, build/CI, čistý checkout, release | [docs/evidence/c09-integrace-a-release.md](docs/evidence/c09-integrace-a-release.md); `scripts/cr08-acceptance-tests.ts`, `scripts/verify.ts`, `.github/workflows/ci.yml`; tag `v0.3.0-rc.1` (`3c55a14`, doplněn 2026-12-04), CI run 43901368574 **success**. **Mezera:** peer review CR-08 a nezávislý čistý checkout jiným členem nejsou zaznamenány (**PENDING**); Specification v0.3 schválena dodatečně 2026-12-04 (KOL0603) |
| C10 — čtyři provozní situace, pozorované výsledky a logy | [docs/evidence/c10-provoz-a-logy.md](docs/evidence/c10-provoz-a-logy.md); `scripts/c10-operational-trials.ts` (`npm run trial:c10`), `src/lib/ops-log.ts` |
| C11 — všechny čtyři validační plány A–D | [docs/evidence/c11-validacni-plany.md](docs/evidence/c11-validacni-plany.md); fixture `scripts/validation-setup.ts`, oracle `scripts/validation-readback.ts`. Plány jsou připravené (2026-12-04), bez výsledků |
| C12 — provedená validace, nálezy a závěr | [docs/evidence/c12-validace.md](docs/evidence/c12-validace.md): sezení S1 2026-12-04 na `c47c496` (kód shodný s `v0.4.0`), proxy účastník P1, readback z `validation.db`. Nálezy F1 (zobrazení na telefonu), F2 (kontrast tmavého režimu), F3 (jednoduchý vzhled); rozhodnutí: F1/F2 DEFER jako known issue, F3 NO CHANGE. **Mezera:** plánované úlohy A1/A2 neproběhly, takže hlavní uživatelský cíl zůstal validací neověřený. Předběžné sezení 2026-12-03 není zaznamenáno |
| Dokončení rozsahu v0.4 (UC4, UC5) | [docs/evidence/v0.4-dokonceni-rozsahu.md](docs/evidence/v0.4-dokonceni-rozsahu.md); `scripts/v04-acceptance-tests.ts` (`npm run test:v04`); výsledky testů [docs/evidence/vysledky-testu/](docs/evidence/vysledky-testu/README.md); screenshoty [docs/evidence/screenshoty/](docs/evidence/screenshoty/README.md) |

## 5. Závěrečné technické zhodnocení

- **Co lze skutečně dodat a předvést:** všech sedm operací OP-01–OP-07 (čtyři základní
  operace, schvalování z v0.2, Edit a správa Agentů z v0.4) přes webové UI i API. Doklad:
  `npm run verify` provede lint, typecheck, 32 unit testů, kontrolu architektury, produkční
  build, pět HTTP + DB sad (C01, C02 34 scénářů, TC-C08, TC-CR08, TC-V04) a provozní
  scénáře C10 S1–S4. Vše **PASS** ve finálním lokálním běhu
  ([v0.4 § 3.2](docs/evidence/v0.4-dokonceni-rozsahu.md#32-finální-běh)). Totéž běží v CI na
  každém push/PR. Poslední CI na `main` (run 46387993305, `2826841`) skončilo **success**, CI
  větve `final-submission` čeká na push.
- **Nejdůležitější rozhodnutí a jeho trade-off:** [ADR-001](docs/architektura/adr-001-vlastnik-zivotniho-cyklu.md).
  Modulární monolit, ve kterém jediný `Reservation Service` vlastní životní cyklus
  Reservation a v transakcích nad SQLite znovu ověřuje `BR-02`. Výhoda: jedno místo pro
  invariant, ověřitelné testem architektury a měřením souběhu (C04). Cena: integrita stojí na
  serializaci zápisů v jednom procesu, takže nejde horizontálně škálovat. Pro více procesů
  nebo jinou DB jsou definované triggery přehodnocení ([C04 § 6](docs/evidence/c04-kvalita-a-mereni.md)).
- **Co je neúplné, neověřené nebo blokované, a jaké riziko z toho plyne:**
  - **C12 validace jen částečná:** sezení 2026-12-04 přineslo nálezy k použitelnosti
    (telefon, kontrast tmavého režimu), ale úlohy A1/A2 neproběhly. Že uživatel dokáže
    zajistit a upravit rezervaci, doložila jen verifikace, ne validace. Nálezy F1/F2
    jsou vědomě ponechané jako **known issue**: na telefonu se přehled posouvá vodorovně a
    tmavý režim má slabší čitelnost. Obejít je lze desktopovým prohlížečem nebo světlým
    režimem ([C12 § 5–6](docs/evidence/c12-validace.md)).
  - **C09 podmínky READY:** peer review CR-08 a nezávislý čistý checkout nejsou
    zaznamenány. Specifikace v0.3 byla schválena až dodatečně (2026-12-04), po release candidate.
  - **Riziko R-02, výpadek Agenta:** řešení není navrženo. Ruční přesun pomocí Edit
    (v0.4) pomáhá jen částečně ([CP1 § 4](docs/evidence/c07-c08-cp1.md)).
  - **Riziko R-04:** při výpadku DB pro zápis selže i čtení přehledu, protože líná
    expirace zapisuje ([C10](docs/evidence/c10-provoz-a-logy.md)).
  - **Login throttle** drží stav jen v paměti jednoho procesu.
  - **Tagy C02, C03 a C09** byly v repozitáři doplněny až 2026-12-04, přestože se na ně
    dokumenty odvolávaly dříve.
  - **Organizace dokumentace:** pro finální odevzdání byla přeskupena do nových cest.
    Historické cesty platí v příslušných commitech a tazích.
- **Release decision:** **CONDITIONAL**, rozsah verze 0.4.0 (OP-01–OP-07).
  Technicky je verze připravená: build je reprodukovatelný a všechny automatické
  verifikace procházejí lokálně i v CI. Podmínky pro READY:
  1. provést pozorované úlohy A1/A2 podle [C11](docs/evidence/c11-validacni-plany.md);
     nálezy F1/F2 z [C12](docs/evidence/c12-validace.md) READY neblokují, jsou to known issues;
  2. zaznamenat peer review a nezávislý checkout;

