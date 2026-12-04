# Architektura (C03)

> **Cvičení:** C03 · **Platí pro:** architektura od tagu `c03-architecture` (`4669362`), stav k v0.4 v sekci N · **Stav:** aktuální (sekce A je historický AS-IS)

Dokument popisuje architektonické rozhodnutí C03 o vlastníkovi životního cyklu Reservation
(sekce A–M, označení podle zadání C03) a jeho vývoj až do verze 0.4 (sekce N). Rozhodnutí je
zaznamenané v [ADR-001](adr-001-vlastnik-zivotniho-cyklu.md), diagramy jsou v
[indexu diagramů](../diagramy/README.md#2-architektonické-diagramy-c03) a evidence C03 v
[c03-architektura.md](../evidence/c03-architektura.md).

Vybraný řez: **odložené schválení Reservation, včetně překryvu, který vznikne během čekání
na schválení**.

Přijatá vstupní baseline: specifikace C02 v0.2 (`BR-01` až `BR-05`, `AR-01`, `REQ-09` až
`REQ-12`, OP-05 a state diagram v0.2).

## A. AS-IS: stav implementace

Sekce zachycuje implementaci bezprostředně před refaktoringem v C03 (historický záznam).

### Runtime a technologie

| Oblast | Pozorovaný AS-IS |
|---|---|
| Nasaditelná jednotka | Jeden proces aplikace Next.js / Node.js |
| UI | Klientské React komponenty pro obrazovky Usera a Admina |
| HTTP hranice | Next.js Route Handlery v `src/app/api` |
| Autentizace | Databázová Session vybraná `HttpOnly` cookie |
| Persistence | Prisma client s adapterem `better-sqlite3` |
| Databáze | Jeden lokální soubor SQLite |
| Externí běhové služby | Žádné |

### Významné cesty požadavků

| Scénář | Cesta AS-IS | Vlastník stavu / pravidla zjištěný v kódu |
|---|---|---|
| Create | UI → `/api/reservations` → transakce Prisma | Route Handler pro Create |
| Availability | UI → `/api/availability` → dotaz Prisma | Route Handler pro Availability |
| Cancel | UI → `/api/reservations/{id}/cancel` → transakce Prisma | Route Handler pro Cancel |
| Approve / Reject | Admin UI → `/api/reservations/{id}/decision` → transakce Prisma | Route Handler pro rozhodnutí |
| Expirace čekajících | Veřejný, uživatelský a administrátorský endpoint seznamu → Prisma `updateMany` | Tři Route Handlery pro čtení |

### Zjištění AS-IS

1. Databázová transakce už chránila každou jednotlivou operaci Create, Cancel a Approve.
   Testy souběhu z C02 prošly.
2. Vlastnictví životního cyklu bylo přesto rozptýlené: stavy Reservation mohly zapisovat tři
   handlery příkazů a tři handlery seznamů.
3. Výraz pro překryv byl zduplikovaný mezi Create, Availability a Approve.
4. HTTP transport, doménová rozhodnutí a volání persistence byly smíchané ve stejných
   souborech, takže nový adapter mohl omylem implementovat jiná pravidla.
5. Autentizace měla jasnějšího vlastníka (`src/lib/auth.ts`) a strukturální změnu
   nepotřebovala.
6. V přijatých požadavcích ani v implementaci neexistuje Notification Service; příklady
   notifikací ze zadání proto nejsou drivery projektu.

### Evidence AS-IS

- E2E sada C02 pokrývala odložené schválení, vzniklý překryv, expiraci a souběžná
  rozhodnutí.
- Persistence spike z C01 prokázal skutečnou persistenci API → SQLite.
- Statická inspekce našla zápisy Reservation ve více Route Handlerech.

## B. Architektonické drivery

| Evidence / zdroj | Proč ovlivňuje architekturu | Otázka, na kterou musí architektura odpovědět |
|---|---|---|
| `BR-02`, `REQ-07`, `REQ-10`; souběžné testy C02 | Oddělené požadavky mohou vidět stejný volný interval a soupeřit o commit. | Kde padá autoritativní rozhodnutí, aby se `CONFIRMED` stala nejvýše jedna konfliktní Reservation? |
| `REQ-09` až `REQ-11`; schválení může přijít později | `PENDING_APPROVAL` musí přežít původní požadavek a v okamžiku rozhodnutí se musí znovu ověřit. | Který prvek vlastní čekající stav a pozdější přechody Approve/Reject? |
| `REQ-12`; `currentTime >= startTime` | Expirace závisí na čase a může ji odhalit čtení, Cancel nebo rozhodnutí. | Který vlastník aplikuje přechod do expirace konzistentně? |
| `AR-01`; role User/Admin | Transportnímu vstupu nelze věřit jako identitě a OP-05 je jen pro Admina. | Kde se odděluje autentizace aktéra od autorizace životního cyklu a business rules? |
| Sekce A: šest handlerů mohlo přímo zapisovat/číst životní cyklus | Duplicitní vlastnictví vede k rozcházení pravidel a špatně se ověřuje. | Jaké pravidlo závislostí zabrání tomu, aby se adaptery staly dalšími vlastníky životního cyklu? |

Drivery jsou formulované jako problémy a omezení. `Reservation Service`, transakce Prisma
a samostatná služba jsou kandidátní řešení, ne drivery.

## C1. Doménový model tříd

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#21-doménový-class-diagram)

Zdroj Mermaid: [01-domain-class.mmd](../diagramy/architektura/01-domain-class.mmd)

Model obsahuje jen doménové pojmy. `Session` určuje aktéra, zatímco `Reservation`, `Agent`
a `TimeInterval` nesou vybraný scénář. `ApprovalDecision` o přechod žádá, ale výsledný stav
nevlastní.

## C2. Odpovědnosti systému

| Zdroj | Odpovědnost | Musí rozhodnout / vlastní | Jeden jasný vlastník? | Seskupit s | Oddělit od |
|---|---|---|---|---|---|
| AR-01 | autentizace aktéra požadavku | platnost Session a nárok na roli | Ano | persistence Session | pravidla životního cyklu Reservation |
| OP-01 / OP-03 | vytvoření a počáteční potvrzení / žádost o schválení | `[none] → CONFIRMED/PENDING_APPROVAL` | Ano | kontroly překryvu a limitu Usera | parsování a vykreslení HTTP |
| BR-02 | vyhodnocení překryvu a zachování exkluzivity | autoritativní commit při souběhu | Ano | transakce životního cyklu | výsledek dostupnosti v UI (jen snímek) |
| OP-05 | správa odloženého schválení | přechod Approve/Reject | Ano | uložený stav Reservation a Agenta | obrazovka Admina a mapování HTTP odpovědi |
| REQ-12 | expirace čekajících žádostí | `PENDING_APPROVAL → EXPIRED` | Ano | stav životního cyklu a systémové hodiny | čtecí endpoint, který ji náhodou odhalí |
| OP-04 | zrušení budoucí Reservation | kontrola vlastnictví/času a `CANCELLED` | Ano | stav životního cyklu | tlačítko v UI a formát transportu |
| UC1 / OP-02 | čtení rozvrhu a dostupnosti | tvar dotazu; žádné rozhodnutí o životním cyklu kromě delegované expirace | Ano | sdílený read model | identita Usera ve veřejném Ganttu |
| evidence persistence | atomické čtení/zápis trvalého stavu | hranice transakce a záznamy | Ano | vlastník životního cyklu během příkazu | HTTP framework |

## D. Hlavní rozhodovací otázka

> Kde má být vlastněn autoritativní životní cyklus Reservation a rozhodnutí o potvrzení,
> aby Create i odložené Approve zachovaly BR-02 při souběhu, zatímco transport a
> autentizace zůstanou oddělenými záležitostmi?

## E1. Alternativy

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#20-alternativy)

Zdroj Mermaid: [00-alternatives.mmd](../diagramy/architektura/00-alternatives.mmd)

### Alternativa A — Reservation Service v současné nasaditelné jednotce

- Zůstává jeden proces Next.js a stávající databáze SQLite.
- Route Handlery autentizují a validují transportní vstup.
- Jeden Reservation Service v rámci procesu vlastní pravidla životního cyklu a transakce
  Prisma.
- Veřejné/uživatelské/administrátorské dotazy delegují expiraci na stejného vlastníka.

### Alternativa B — samostatný Reservation Decision Service

- Next.js se stane klientem samostatně nasazené služby.
- Služba vlastní Create, Cancel, Approve a persistenci Reservation.
- Služba potřebuje výhradní hranici databáze nebo mechanismus distribuované konzistence;
  sdílet současný soubor SQLite mezi procesy není přijatelné.

## E2. Porovnání s drivery

| Driver / kritérium | Alternativa A — modulární monolit | Alternativa B — samostatná služba |
|---|---|---|
| Konzistence BR-02 | Autoritativní kontrolu i zápis stavu provede jedna metoda service a jedna lokální transakce Prisma. | Stejné vlastnictví zajistí jen tehdy, když služba výhradně vlastní svou databázi; jinak síťová volání souběh neřeší. |
| Odložené schválení | `PENDING_APPROVAL` zůstává v SQLite a každý pozdější požadavek volá stejného vlastníka. | Trvalý stav funguje také, ale každé rozhodnutí vyžaduje dostupnost služby a síťovou komunikaci. |
| Hranice expirace | Jeden modul aplikuje stejné pravidlo hodin ze čtení i příkazů. | Jedna služba ho aplikuje konzistentně, ale volající musí ošetřit vzdálené chyby/timeouty. |
| Hranice autentizace/důvěry | Route adapter vyhodnotí Session a předá typovaného aktéra / autorizovaný příkaz; business service nevěří zaslanému e-mailu. | Nároky na identitu překračují síťovou hranici a vyžadují podepsané/ověřitelné přihlašovací údaje mezi službami. |
| Provozní složitost | Žádné nové nasazení, databáze ani plocha pro observabilitu. | Přidává starosti s nasazením, health checky, retry, verzováním a vlastnictvím databáze, které současný rozsah nepodporuje. |

## E3. Průchod scénářem

Scénář: User vytvoří žádost pro Agenta, který vyžaduje schválení. Než ji Admin schválí,
jiná Reservation se překrývajícím intervalem se stane `CONFIRMED`.

| Krok / událost | Alternativa A | Alternativa B |
|---|---|---|
| Začátek Create | API vyhodnotí Session Usera a zavolá lokální Reservation Service. | Webová aplikace zavolá vzdálenou rozhodovací službu s ověřenými nároky aktéra. |
| Je nutné schválení | Lokální transakce uloží `PENDING_APPROVAL`. | Transakce vzdálené služby uloží `PENDING_APPROVAL` do její databáze. |
| Původní požadavek skončí | Stav přežívá v SQLite. | Stav přežívá v databázi vlastněné službou. |
| Později přijde schválení Adminem | Admin API zavolá stejného lokálního vlastníka životního cyklu. | Požadavek Admina překročí síť ke vzdálenému vlastníkovi. |
| Vznikl překryv | Service v transakci schválení znovu ověří BR-02, vrátí konflikt a stav nechá čekající. | Vzdálená služba provede stejné ověření; volající musí rozlišit business konflikt od síťového selhání. |
| Dvě souběžná schválení | SQLite serializuje lokální transakce; `CONFIRMED` dosáhne nejvýše jedna. | Správné jen tehdy, když všichni zapisovatelé jdou přes službu a její databáze poskytuje potřebné chování transakcí/izolace. |

Chování zvládnou implementovat obě alternativy. Alternativa B přináší hranice selhání a
provozu, pro které projekt nemá žádný driver.

## F. ADR

Rozhodnutí: **Alternativa A — modulární monolit s jedním Reservation Service**.

Úplný záznam: [ADR-001 — Vlastník životního cyklu Reservation](adr-001-vlastnik-zivotniho-cyklu.md)

## G1. Kontext systému

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#22-kontext-systému)

Zdroj Mermaid: [02-system-context.mmd](../diagramy/architektura/02-system-context.mmd)

Zobrazeni jsou jen skuteční externí aktéři. Autentizace je interní; v přijatém systému není
externí IdP ani Notification Service.

## G2. Statická architektura TO-BE

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#23-statická-architektura)

Zdroj Mermaid: [03-static-architecture.mmd](../diagramy/architektura/03-static-architecture.mmd)

> **Pozdější stav:** diagram v indexu i zdroj `.mmd` jsou od v0.4 doplněné o prvek
> `Agent Service` (sekce N); verze z C03 je v tagu `c03-architecture`.

Primární vlastnictví:

| Architektonický prvek | Primární odpovědnost | Vlastní |
|---|---|---|
| Web UI | interakce a vizualizace pro Usera/Admina | přechodný stav formulářů/zobrazení |
| HTTP API Adapters | validace JSON/query a mapování na HTTP | transportní kontrakt |
| Session & Authorization | určení autentizovaného aktéra a role | platnost Session / nárok na identitu |
| Reservation Service | pravidla životního cyklu, schválení, zrušení a dostupnosti | přechody Reservation a rozhodnutí BR-02 |
| Prisma Persistence Adapter | provádění databázových operací a transakcí | mechanismus persistence, ne business rozhodnutí |
| SQLite | trvalé záznamy | uložená data User, Session, Agent a Reservation |

Povolený směr závislostí:

`UI → API Adapter → Session/Authorization a Reservation Service → Prisma → SQLite`

API Adapter nesmí přímo měnit persistenci Reservation.

## G3. Vlastnictví přechodů stavů

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#24-vlastnictví-přechodů-stavů)

Zdroj Mermaid: [04-state-ownership.mmd](../diagramy/architektura/04-state-ownership.mmd)

| Přechod | Vlastník rozhodnutí | Smí jen požádat / spustit |
|---|---|---|
| `[none] → CONFIRMED` | Reservation Service | autentizovaný User přes Create API |
| `[none] → PENDING_APPROVAL` | Reservation Service | autentizovaný User přes Create API |
| `PENDING_APPROVAL → CONFIRMED` | Reservation Service | autentizovaný Admin žádá Approve |
| `PENDING_APPROVAL → REJECTED` | Reservation Service | autentizovaný Admin žádá Reject |
| `PENDING_APPROVAL → EXPIRED` | Reservation Service | adapter seznamu/Cancel/rozhodnutí zaznamená relevantní operaci; čas dodají systémové hodiny |
| `PENDING_APPROVAL → CANCELLED` | Reservation Service | vlastník nebo Admin žádá Cancel |
| `CONFIRMED → CANCELLED` | Reservation Service | vlastník nebo Admin žádá Cancel |

Ilustrativní přechod `DRAFT` ze zadání záměrně není převzat, protože přijatá baseline C02
stav `DRAFT` nemá.

## G4. Mapování na runtime / nasazení

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#25-runtime-a-nasazení)

Zdroj Mermaid: [05-runtime-deployment.mmd](../diagramy/architektura/05-runtime-deployment.mmd)

Existuje jeden proces aplikace a jeden soubor databáze SQLite. Logické oddělení nepředstírá,
že existují další nasaditelné jednotky. Přijaté ADR je vidět jako Reservation Service uvnitř
procesu.

## H1. Návrhový sequence diagram — Approve s alternativou konfliktu

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#26-sequence-diagram-approve)

Zdroj Mermaid: [06-approve-sequence.mmd](../diagramy/architektura/06-approve-sequence.mmd)

Sekvence používá jen prvky přítomné v G2. Ukazuje úspěšnou cestu a dvě nejdůležitější
alternativy: expiraci a překryv, který vznikl během čekání.

## H2. Zaměřený návrhový class diagram

Vykreslený pohled: [C03 Mermaid diagramy](../diagramy/README.md#27-zaměřený-návrhový-class-diagram)

Zdroj Mermaid: [07-design-class.mmd](../diagramy/architektura/07-design-class.mmd)

Rozhodnutí zobrazené v H1 vlastní operace `ReservationService.decideReservation`. API adapter
vlastní parsování/mapování HTTP, Session Service vlastní určení aktéra a Prisma adapter
provádí transakci, o kterou service požádá.

## I. Kontrola konzistence mezi pohledy

| Kontrola | Výsledek | Nalezený problém / řešení |
|---|---|---|
| C02 ↔ G2 | **PASS** | Všechna pravidla Create, Availability, Cancel a Approve mají cestu přes Reservation Service. |
| C2 ↔ G2 | **PASS** | Každá významná odpovědnost má jednoho primárního vlastníka. |
| G2 ↔ H1 | **PASS** | Každý účastník sekvence existuje ve statické architektuře. |
| H1 ↔ H2 | **PASS** | `getCurrentUser`, `decideReservation` a operace transakce/čtení/zápisu mají strukturálního vlastníka. |
| state diagram ↔ G3/H1 | **PASS** | Admin o schválení žádá; Reservation Service přechod rozhodne a uloží. |
| G2 ↔ G4 | **PASS** | Všechny logické prvky se mapují na jediný proces Node.js nebo na databázi SQLite. |
| ADR ↔ G2/G4 | **PASS** | Zvolený vlastník uvnitř procesu je vidět v obou diagramech. |

Vyřešené nekonzistence:

- Obecný příklad ze zadání odkazoval na `DRAFT`; nahradily ho skutečné přechody C02
  `[none] → CONFIRMED/PENDING_APPROVAL`.
- Notification Service nebyl vymyšlen, protože ho neobsahuje C02 ani implementace.
- Veřejný Gantt zůstává záležitostí dotazu a dál vynechává identitu Usera a poznámky.

## J. Delta AS-IS → TO-BE

| Oblast | AS-IS | TO-BE | Akce | Výsledek |
|---|---|---|---|---|
| Zápisy životního cyklu Reservation | Více Route Handlerů volá Prisma přímo | Reservation Service je jediný vlastník životního cyklu | `CHANGE` | Dokončeno |
| Expirace | Zduplikovaná v handlerech veřejného/uživatelského/administrátorského seznamu | Expiraci aplikuje jedna operace service | `CHANGE` | Dokončeno |
| Dotaz na dostupnost/překryv | Pravidlo zduplikované v handlerech Availability, Create a Approve | Provádění pravidla seskupené v Reservation Service | `CHANGE` | Dokončeno |
| HTTP validace a mapování stavových kódů | Route Handlery | Route Handlery | `KEEP` | Zachováno |
| Autentizace Session | `src/lib/auth.ts` a kontroly role na hranici API | Stejná hranice | `KEEP` | Zachováno |
| Runtime persistence | Prisma + SQLite v jednom procesu | Stejné | `KEEP` | Zachováno |
| Pravidlo závislostí | Jen konvence | Žádná mutace Reservation mimo Reservation Service | `VERIFY` | Přidána automatická kontrola |

## K. Změny implementace

Provedené změny:

- přidán `src/lib/reservation-service.ts` jako vlastník životního cyklu a BR-02;
- Route Handlery pro Reservation, Availability a Admina změněny na tenké adaptery;
- přidáno sdílené mapování chyb API, aniž by se doménová rozhodnutí vracela do adapterů;
- přidán `scripts/architecture-check.ts` a `npm run test:architecture`;
- zachovány ověřené API kontrakty, model autentizace, Prisma adapter a runtime s jedním
  procesem.

C03 nevyžadovalo žádnou změnu databázového schématu.

## L1. Ověření chování

Provedeno 2026-10-05 po refaktoringu C03:

| Ověření | Výsledek | Evidence |
|---|---|---|
| úspěšná cesta | **PASS** | `OP-05 approves a valid pending Reservation` v `npm run test:c02` |
| vybrané selhání | **PASS** | vzniklý překryv i neaktivní Agent schválení odmítnou a stav zůstane čekající |
| časová hranice | **PASS** | čekající schválení v okamžiku `startTime` nebo později uloží `EXPIRED` |
| souběh | **PASS** | testy souběžného konfliktního Create a Approve připustí nejvýše jednu `CONFIRMED` |
| walking skeleton persistence | **PASS** | `npm run test:api-persistence` vrátí z API i z databáze stejné ID Reservation |
| build/typecheck/lint | **PASS** | `npm run build`, `npx tsc --noEmit`, `npm run lint` |

## L2. Ověření architektonického pravidla

Architektonické pravidlo:

> Změny životního cyklu Reservation smí ukládat jen `src/lib/reservation-service.ts`.

Opakovatelná kontrola:

`npm run test:architecture`

Skript prohledá zdrojový kód aplikace, zda neobsahuje mutace Reservation přes Prisma mimo
vlastníka životního cyklu, a ověří, že vlastník obsahuje explicitní hranice transakcí.

Výsledek 2026-10-05: **PASS**.

## M. Evidence a zbývající rizika

Evidence C03 je v [c03-architektura.md](../evidence/c03-architektura.md).

Zbývající rizika:

- SQLite a jediný proces vyhovují současnému walking skeletonu, ne horizontálně škálovanému
  nasazení.
- Architektonická kontrola je záměrně úzká: chrání vlastnictví zápisů životního cyklu, ne
  každý možný směr závislostí.
- Prisma adapter není skrytý za kontraktem repository nezávislým na databázi.
- Commit/tag: `4669362` (merge PR #11), tag `c03-architecture`.

Stav splnění: [checklist C03](../evidence/c03-architektura.md)

## N. Vývoj architektury po C03 (stav v0.4)

Rozhodnutí ADR-001 platí beze změny. Runtime se nezměnil: stále jeden proces Next.js /
Node.js a jeden soubor databáze SQLite, bez externích běhových služeb. Změny po C03
zpřesňují vnitřní rozdělení odpovědností a přidávají automaticky hlídaná pravidla.

| Změna | Kde | Proč | Jak je hlídáno |
|---|---|---|---|
| C05: doménová pravidla vyčleněná do čisté policy bez importů (`9e2a25b`, `1e24f55`) | `src/lib/reservation-policy.ts` | Rozhodnutí pravidel (překryv `overlapBounds`/`intervalsOverlap`, `planCancel`, `planDecision`, `assertCanConfirm`, …) jdou testovat bez databáze; Reservation Service drží transakce a Prisma. Policy hlásí doménové kódy `ReservationRuleViolation`, mapování na HTTP je v `src/lib/api-error-response.ts`. | `npm run test:architecture` (pravidlo C05: policy nemá žádný import), unit testy `npm run test:c05` |
| C05 / v0.2.1: sdílené parsování transportního vstupu | `src/lib/request-body.ts` | Soubor vznikl v `1e24f55` (`readJsonObject`, odmítnutí nevalidního JSON těla s 400); ve v0.2.1 (`6fd380f`) přibylo sdílené `parseInstant` / `parseInterval` pro `BR-01` (instant s explicitním offsetem), ve v0.4 `readReservationFields` sdílené Create a Edit. Validace transportu tak zůstává v adapterové vrstvě a je jen na jednom místě. | E2E scénáře nevalidních vstupů v `npm run test:c02` a TC-V04-03 (`npm run test:v04`) |
| v0.2.1: sdílené rozhodnutí o překryvu `assertNoConfirmedOverlap` (`6fd380f`) | `src/lib/reservation-policy.ts` | Rozhodnutí `BR-02` při Create se přesunulo z service do policy; stejnou funkci používá Approve (`assertCanConfirm`) a ve v0.4 Edit. | `npm run test:c05`; souběhové testy v `npm run test:c02` |
| C09 (CR-08): `BR-07` v policy (`c568119`) | `src/lib/reservation-policy.ts` (`assertSlotGranularity`, `isSlotAligned`, `SLOT_MINUTES`, `MAX_DURATION_MINUTES`), volá `createReservation` (a ve v0.4 `editReservation`) | Nové pravidlo (15minutový slot, nejvýše 4 h) patří do stejné čisté policy jako ostatní business rules, ne do adapteru. | unit testy `BR-07` v `npm run test:c05`, akceptační testy `npm run test:cr08` |
| C10: provozní log a jednotné zachycení technických chyb (`f045666`, `bb4ca71`) | `src/lib/ops-log.ts`, `withApiErrors` v `src/lib/api-error-response.ts`, `src/instrumentation.ts` (`register`, `onRequestError`) | Technické selhání (např. výpadek DB) vrátí JSON 500 a zaloguje se s časem, operací, metodou, cestou a kódem chyby; start aplikace zapíše `app_start`. Doménová odmítnutí a úspěchy se záměrně nelogují. | `npm run test:architecture` (pravidlo C10: každý export Route Handleru je obalený `withApiErrors`), provozní zkoušky `npm run trial:c10` v `npm run verify` |
| v0.4: Reservation Service vlastní i Edit (`6bc70cf`) | `editReservation` v `src/lib/reservation-service.ts`; `planEdit` a `assertEditNeedsNoApproval` (`BR-08`) v `src/lib/reservation-policy.ts`; route `src/app/api/reservations/[id]/route.ts` | Úprava budoucí `CONFIRMED` Reservation (UC4, OP-06) je změna životního cyklu, takže patří stejnému jedinému vlastníkovi podle ADR-001; odmítnutá úprava se v transakci vrátí a nic nezmění. | `npm run test:architecture` (mutace Reservation jen v `reservation-service.ts`), `npm run test:c05`, `npm run test:v04` (TC-V04-01 … 04) |
| v0.4: nový `Agent Service` jako jediný zapisovatel katalogu Agentů (`6bc70cf`) | `src/lib/agent-service.ts` (`listAllAgents`, `createAgent`, `updateAgent`); transportní validace `src/lib/agent-fields.ts`; routes `src/app/api/admin/agents/route.ts` a `[id]/route.ts` | Správa Agentů (UC5, OP-07) dostala vlastního jediného vlastníka zápisů podle stejného vzoru jako ADR-001; Agent se nemaže, kapacita zůstává 1. Reservation Service katalog Agentů jen čte. | `npm run test:architecture` (pravidlo v0.4: mutace Agenta jen v `agent-service.ts`), `npm run test:v04` (TC-V04-05 … 07) |

Pravidla, která k v0.4 kontroluje `scripts/architecture-check.ts` (`npm run test:architecture`,
krok „architecture rules (C03/C05/C10/v0.4)“ v `npm run verify`):

| Pravidlo | Od | Co skript kontroluje |
|---|---|---|
| Změny životního cyklu Reservation ukládá jen `src/lib/reservation-service.ts` | C03 | žádný soubor v `src` mimo vlastníka neobsahuje `.reservation.create/createMany/update/updateMany/delete/deleteMany/upsert(` (přes libovolný receiver) ani `$executeRaw` / `$executeRawUnsafe` |
| Vlastník životního cyklu má explicitní hranice transakcí | C03 | `reservation-service.ts` obsahuje `prisma.$transaction(` |
| Policy je čistá | C05 | `src/lib/reservation-policy.ts` nemá `import`, `require(` ani dynamický `import(` |
| Každý Route Handler běží v `withApiErrors` | C10 | každý export metody v `route.*` pod `src/app` je `export const M = withApiErrors(`; re-exporty a `export *` se odmítají |
| Změny katalogu Agentů ukládá jen `src/lib/agent-service.ts` | v0.4 | žádný jiný soubor v `src` neobsahuje `.agent.create/createMany/update/updateMany/delete/deleteMany/upsert(` |

Kontrola hlídá jen zápisy Reservation a Agentů, ne každý směr závislostí (viz riziko v
sekci M). Některé Route Handlery stále přistupují k Prisma přímo, stejně jako v C03: čtení
aktivních Agentů v `src/app/api/agents/route.ts`, čtení Usera při přihlášení v
`src/app/api/auth/login/route.ts` a čtení i zápis Usera při registraci v
`src/app/api/auth/register/route.ts`.
