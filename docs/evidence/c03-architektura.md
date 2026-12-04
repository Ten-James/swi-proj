# C03 — Evidence architektury

> **Cvičení:** C03 · **Platí pro:** Specification Baseline v0.2, commit `4669362` · **Stav:** historický záznam

Záznam C03: přijatá baseline a vybraný slice, AS-IS stav, architektonické drivery,
rozhodnutí mezi alternativami, AS-IS → TO-BE delta, ověření po refaktoru a kontrolní
seznam. Úplný architektonický dokument je v [architektura.md](../architektura/architektura.md),
rozhodnutí v [ADR-001](../architektura/adr-001-vlastnik-zivotniho-cyklu.md). Navazuje na
[C02](c02-specifikace-a-aplikace.md), pokračuje [C05 detailním návrhem](c05-detailni-navrh.md).

## 1. Přijatá baseline a vybraný slice

- Vstupní baseline: C02 specifikace v0.2 (`BR-01` až `BR-05`, `AR-01`,
  `REQ-09` až `REQ-12`, OP-05 a stavový model v0.2).
- Vybraný slice: odložené schválení `PENDING_APPROVAL`, včetně překryvu, který
  vznikne před rozhodnutím Admina, a souběžných rozhodnutí.
- Obecné příklady `DRAFT` a Notification Service ze zadání nejsou součástí přijaté
  specifikace ani implementace, proto nebyly do architektury uměle přidány.

## 2. Část A — AS-IS evidence

Před C03 refaktorem běžela aplikace jako jeden Next.js/Node.js proces nad Prisma a
jedním SQLite souborem. UI volalo Next.js Route Handlers, které řešily HTTP vstup,
doménová rozhodnutí i přímé Prisma operace. Create, Cancel a Approve používaly
transakce, ale vlastnictví životního cyklu bylo rozděleno mezi tři příkazové a tři
čtecí handlery. Kontrola překryvu byla duplicitní v Create, Availability a Approve.

Výchozí chování bylo podloženo C02 E2E sadou a C01 persistence spikem. Tyto testy
tvoří regresní základ, nikoliv náhradu za architektonické rozhodnutí.

## 3. Architektonické drivery

1. `BR-02`, `REQ-07` a `REQ-10`: souběžné požadavky nesmí potvrdit dva překrývající
   se intervaly jednoho Agenta.
2. `REQ-09` až `REQ-11`: čekající stav musí přežít původní request a při pozdějším
   Approve se musí znovu validovat.
3. `REQ-12`: hranice `currentTime >= startTime` musí mít jednotného vlastníka.
4. `AR-01`: Session a role musí být ověřeny mimo klientem zaslaná data a OP-05 je
   přístupná jen Adminovi.
5. AS-IS nález: více přímých zapisovatelů Reservation zvyšovalo riziko rozdílných
   pravidel mezi adaptéry.

## 4. Rozhodnutí a alternativy

Rozhodovací otázka: kde bude autoritativně vlastněn životní cyklus Reservation a
potvrzovací rozhodnutí, aby Create i odložené Approve zachovaly `BR-02` pod
souběhem a přitom zůstaly HTTP a autentizace oddělenými odpovědnostmi?

- Alternativa A: jeden in-process `Reservation Service` v současném modulárním
  monolitu vlastní pravidla a Prisma transakce.
- Alternativa B: samostatně nasazený Reservation Decision Service s vlastní
  databázovou hranicí.

Obě alternativy byly projity stejným scénářem: User vytvoří čekající Reservation,
později vznikne překrývající `CONFIRMED` Reservation a Admin zkusí původní žádost
schválit. Obě mohou být korektní pouze s jedním databázovým vlastníkem; alternativa
B navíc přináší síťové chyby, ověřování identity mezi službami, deployment a retry
politiku, pro které současný projekt nemá driver.

Rozhodnutí: **Alternativa A — modulární monolit s jedním Reservation Service**.
Podrobnosti, negativní důsledky a podmínky přehodnocení jsou v
[ADR-001](../architektura/adr-001-vlastnik-zivotniho-cyklu.md).

## 5. Architektonické pohledy a konzistence

- [Doménový model, alternativy, kontext, statická architektura, vlastnictví stavů,
  runtime, sequence diagram a design class diagram](../diagramy/README.md)
  (zdroje v [`diagramy/architektura/`](../diagramy/architektura/))
- [Úplný architektonický dokument a cross-view kontrola](../architektura/architektura.md)
- [Kontrolní seznam C03](#9-kontrolní-seznam)

Cross-view kontrola sjednotila názvy a vlastnictví mezi požadavky, statickou
architekturou, sekvencí, stavovým modelem, design třídami a runtime mapováním.
`DRAFT` byl nahrazen skutečnými přechody `[none] → CONFIRMED/PENDING_APPROVAL` a
neexistující Notification Service nebyla zakreslena.

## 6. AS-IS → TO-BE delta a implementace

- `CHANGE`: lifecycle zápisy, expirace a rozhodování o překryvu byly přesunuty do
  `src/lib/reservation-service.ts`.
- `KEEP`: HTTP validace/mapování, `src/lib/auth.ts`, Prisma, SQLite a jeden runtime
  proces zůstaly zachovány.
- `VERIFY`: `scripts/architecture-check.ts` opakovatelně hlídá, že žádný jiný
  aplikační modul nemutuje Reservation a že vlastník používá transakci.

Route Handlers po změně pouze převádějí HTTP vstup/výstup, řeší autentizaci a volají
Reservation Service. Databázové schéma se neměnilo.

## 7. Ověření

Po C03 refaktoru byly 2026-10-05 spuštěny:

```powershell
npm run test:architecture
npm run test:api-persistence
npm run test:c02
npm run lint
npx tsc --noEmit
npm run build
```

C02 sada ověřuje úspěšné Approve, konflikt vzniklý během čekání, neaktivního Agenta,
expiraci na časové hranici a souběžné Create/Approve. Persistence spike ověřuje
skutečný průchod API → SQLite → opětovné načtení stejné Reservation.

| Kontrola | Výsledek |
|---|---|
| Architecture conformance rule | **PASS** — jediným zapisovatelem Reservation lifecycle je `src/lib/reservation-service.ts` |
| C01 API persistence spike | **PASS** — ID vrácené API odpovídalo ID načtenému z databáze |
| C02 behaviour verification | **PASS** — 25/25 scénářů |
| ESLint | **PASS** |
| TypeScript `--noEmit` | **PASS** |
| Next.js production build | **PASS** |

## 8. Zbývající riziko a identita baseline

- SQLite a jeden proces nejsou návrhem pro horizontálně škálované nasazení.
- Architektonický test chrání jedinou zásadní write hranici, ne všechny možné
  závislosti.
- Reservation Service je stále přímo svázaný s Prisma adaptérem.

**Commit / tag:** `4669362` (merge PR #11, obsahuje refaktor `a080ee1`), tag `c03-architecture`.

> **Pozdější stav (2026-12-04):** tag `c03-architecture` v repozitáři původně
> neexistoval, přestože ho tento záznam uváděl. Byl vytvořen dodatečně 2026-12-04 na
> commitu `4669362`.

## 9. Kontrolní seznam

- [x] AS-IS implementace a závislosti jsou zmapovány.
- [x] Pět architektonických driverů je navázáno na požadavky / evidenci C02.
- [x] Doménový model je konzistentní s baseline v0.2.
- [x] Významné odpovědnosti a potřeby vlastnictví jsou explicitní.
- [x] Jedna rozhodovací otázka má dvě podstatně odlišné alternativy.
- [x] Alternativy jsou porovnány podle driverů.
- [x] Obě alternativy jsou projity stejným scénářem schválení / konfliktu.
- [x] ADR zaznamenává rozhodnutí, důsledky a podmínky přehodnocení.
- [x] Pohledy kontext, statická architektura, vlastnictví stavů a runtime jsou k dispozici.
- [x] Schválení je realizováno design sequence diagramem.
- [x] Zaměřený design class diagram podporuje stejnou realizaci.
- [x] Cross-view kontrola konzistence je zaznamenána.
- [x] AS-IS → TO-BE delta používá `CHANGE`, `KEEP` a `VERIFY`.
- [x] Požadované řádky `CHANGE` jsou implementovány.
- [x] Relevantní ověření chování C02 po refaktoru prochází.
- [x] Opakovatelná kontrola architektonické konformity prochází.
- [x] Evidence C03 je zaznamenána.
- [x] Přesný commit/tag aplikace je zaznamenán (`4669362`, tag `c03-architecture`).
