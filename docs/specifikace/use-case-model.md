# Use case model

> **Cvičení:** C02, v0.4 · **Platí pro:** Specification Baseline v0.4 · **Stav:** aktuální

Dokument popisuje aktéry a use cases UC1–UC8 Reservation systému a jejich vazbu na operace OP-01–OP-07.
Obsahuje i dřívější supplementary use cases (UC1, UC4, UC5, UC6, UC8). Inženýrské detaily operací,
pravidla `AR-01`, `BR-01`…`BR-08` a požadavky `REQ-01`…`REQ-18` jsou ve [specifikaci](specifikace.md),
konkrétní případy a automatické testy ve [verifikačním plánu](verifikacni-plan.md).

## 1. Původ modelu

- Výchozím bodem je původní use case diagram týmu:
  [`source/original-use-case.png`](../../source/original-use-case.png). Obsahuje UC1–UC6.
- Pro C02 byl model rozšířen a překreslen:
  - [`01-use-case-v01.svg`](../diagramy/chovani/svg/01-use-case-v01.svg) — baseline v0.1, UC1–UC7
    (přibyla UC7 Kontrola dostupnosti);
  - [`07-use-case-v02.svg`](../diagramy/chovani/svg/07-use-case-v02.svg) — baseline v0.2, přibyla
    UC8 Schválení / zamítnutí rezervace a Admin vystupuje i jako Approver.
- Původní diagram uvádí „Mazání rezervace“. Pro C02 byl přijat význam **Cancel Reservation**:
  Reservation se fyzicky nemaže, mění se jen její stav na `CANCELLED` (UC3).
- Vývoj podle verzí specifikace:

| Verze | Změna v modelu |
|---|---|
| v0.1 | UC1–UC7; UC2, UC3 a UC7 mapované na povinné operace C02 |
| v0.2 | UC8 a stav `PENDING_APPROVAL` pro Agenty s `requiresApproval = true` |
| v0.2.1 | UC2: Reservation musí začínat v budoucnu (`BR-06`) |
| v0.3 (CR-08) | UC2: alternativní tok pro interval mimo 15minutovou mřížku nebo delší než 4 h (`BR-07`) |
| v0.4 | UC4 implementovaný jako OP-06, UC5 jako OP-07; nové pravidlo `BR-08`, požadavky `REQ-14`…`REQ-18` |

## 2. Aktéři

| Aktér | Popis |
|---|---|
| User | Běžný registrovaný uživatel Reservation systému. Po přihlášení (`AR-01`) vytváří, upravuje a ruší své Reservation a kontroluje dostupnost Agentů. |
| Admin | Specializace Usera (role `ADMIN`): může dělat vše co User a navíc spravuje Agenty (UC5), vidí všechny Reservation (UC6) a od baseline v0.2 je autorizovaný Approver (UC8). |

Přehled obsazenosti (UC1) a kontrola dostupnosti (UC7) jsou čitelné i bez přihlášení; veřejný přehled
přitom neukazuje identitu vlastníka ani poznámku (`AR-01`).

## 3. Use cases

| UC | Název | Aktér | Operace | Endpoint | Implementováno od |
|---|---|---|---|---|---|
| UC1 | Vyhledávání rezervací | User | read model (bez karty OP) | `GET /api/reservations` | C02 (`c02-baseline-v0.2`) |
| UC2 | Vytvoření rezervace | User | OP-01 (+ OP-03) | `POST /api/reservations` | C02 (`c02-baseline-v0.2`) |
| UC3 | Zrušení rezervace | User, Admin | OP-04 | `PATCH /api/reservations/{id}/cancel` | C02 (`c02-baseline-v0.2`) |
| UC4 | Editace rezervace | User (vlastník) | OP-06 | `PATCH /api/reservations/{id}` | v0.4 |
| UC5 | Admin správa agentů | Admin | OP-07 | `GET/POST /api/admin/agents`, `PATCH /api/admin/agents/{id}` | v0.4 |
| UC6 | Admin správa rezervací | Admin | read model + OP-04, OP-05 | `GET /api/admin/reservations` | C02 (`c02-baseline-v0.2`) |
| UC7 | Kontrola dostupnosti | User | OP-02 | `GET /api/availability` | C02 (`c02-baseline-v0.2`) |
| UC8 | Schválení / zamítnutí rezervace | Admin (Approver) | OP-05 | `PATCH /api/reservations/{id}/decision` | C02, baseline v0.2 (`c02-baseline-v0.2`) |

### UC1 — Vyhledávání rezervací

- **Cíl:** User vidí přehled **všech Reservation v systému**, aby poznal vytížení jednotlivých Agentů v čase.
- **Aktér:** User (přehled je dostupný i bez přihlášení).
- **Mapování na operaci a endpoint:** read model bez karty OP; `GET /api/reservations`, sekce
  „Přehled rezervací“ na hlavní stránce (`src/app/reservation-app.tsx`). Activity diagram
  [`12-activity-search-v01.svg`](../diagramy/chovani/svg/12-activity-search-v01.svg), ukázka
  [`16-gantt-reservation-overview-example.svg`](../diagramy/chovani/svg/16-gantt-reservation-overview-example.svg).
- **Předpoklady:** žádné.
- **Pozorovatelné chování:**
  - zobrazí se všechny Reservation bez ohledu na vlastníka, formou Ganttova diagramu;
  - každý Agent má vlastní řádek, vodorovná osa je čas, Reservation je úsek `startTime → endTime`;
  - zobrazuje se Agent, interval a stav Reservation, ne identita vlastníka ani poznámka;
  - operace je read-only a nemění stav žádné Reservation (čekající Reservation, jejichž `startTime` už
    nastal, se při čtení uloží jako `EXPIRED`, viz `REQ-12`).
- **Alternativní toky:**
  - v systému není žádná Reservation → zobrazí se prázdný stav přehledu bez chyby.
- **Verification examples:**
  - existují Reservation několika různých Userů → běžný User vidí všechny;
  - dva Agenti mají Reservation ve stejném čase → jsou na samostatných řádcích;
  - jeden Agent má více Reservation v různých časech → všechny intervaly jsou na jeho řádku;
  - systém nemá žádné Reservation → prázdný přehled bez chyby.
  - Viz [verifikační plán, UC1](verifikacni-plan.md#7-uc1--vyhledávání--gantt-přehled).
- **Přijatá viditelnost:** běžný User vidí časové obsazení všech Agentů, ale ne identitu vlastníků.
  Z globálního přehledu nevzniká oprávnění upravovat nebo rušit cizí Reservation.
- **Stav implementace (od verze):** implementováno od C02 (`c02-baseline-v0.2`).

### UC2 — Vytvoření rezervace

- **Cíl:** User si zarezervuje výpočetní čas konkrétního Agenta.
- **Aktér:** přihlášený User.
- **Mapování na operaci a endpoint:** OP-01 Create Reservation; OP-03 Confirm Reservation je atomické
  rozhodnutí systému uvnitř Create, ne samostatný use case. `POST /api/reservations`.
- **Předpoklady:** aktivní Session (`AR-01`).
- **Pozorovatelné chování:**
  - systém okamžitě ověří interval (`BR-01`), budoucí začátek (`BR-06`), mřížku a délku (`BR-07`),
    aktivitu Agenta (`BR-05`), překryv s `CONFIRMED` (`BR-02`, pravidlo UC7) a limit aktivních
    Reservation (`BR-04`);
  - pokud vše projde a Agent nevyžaduje schválení: `[none] → CONFIRMED`;
  - *(v0.2)* pokud Agent má `requiresApproval = true`: `[none] → PENDING_APPROVAL`, dál pokračuje UC8;
  - samostatný use case pro potvrzení neexistuje.
- **Alternativní toky:**
  - kterékoli pravidlo neprojde → žádná Reservation nevznikne;
  - *(v0.3, CR-08)* interval není na 15minutové mřížce nebo je delší než 4 hodiny (`BR-07`) → požadavek
    je odmítnut jako neplatný vstup (`NOT_SLOT_ALIGNED` / `DURATION_EXCEEDED`), žádná Reservation nevznikne.
- **Verification examples:** platný volný interval → jedna `CONFIRMED` Reservation; překryv, neaktivní
  Agent nebo dosažený limit → odmítnuto; dva souběžné konfliktní požadavky → nejvýše jeden uspěje.
  Viz [verifikační plán, OP-01](verifikacni-plan.md#3-op-01--create-reservation).
- **Stav implementace (od verze):** implementováno od C02 (`c02-baseline-v0.2`), `BR-06` od v0.2.1,
  `BR-07` od v0.3.

### UC3 — Zrušení rezervace

- **Cíl:** uvolnit budoucí rezervovaný čas a přitom zachovat záznam o Reservation.
- **Aktér:** vlastník Reservation nebo Admin.
- **Mapování na operaci a endpoint:** OP-04 Cancel Reservation; `PATCH /api/reservations/{id}/cancel`.
  Tlačítko „Zrušit“ v „Moje rezervace“ a pro Admina na `/admin`.
- **Předpoklady:** aktivní Session; aktér je vlastník Reservation nebo Admin; Reservation je `CONFIRMED`
  nebo *(v0.2)* `PENDING_APPROVAL`; `currentTime < startTime` (`BR-03`).
- **Pozorovatelné chování:**
  - zrušení **nemaže** Reservation, mění jen stav na `CANCELLED`;
  - `CANCELLED` Reservation neblokuje dostupnost a nepočítá se do limitu `BR-04`.
- **Alternativní toky:**
  - jiný běžný User než vlastník → `403 NOT_OWNER`;
  - `currentTime >= startTime` u `CONFIRMED` → `409 AFTER_START`, stav se nemění;
  - `PENDING_APPROVAL` v okamžiku `startTime` nebo později → zrušení se odmítne a Reservation se uloží
    jako `EXPIRED` (`REQ-12`);
  - Reservation je už `CANCELLED` → idempotentní úspěch bez další změny;
  - Reservation je `REJECTED` nebo `EXPIRED` → `409 INVALID_STATE`.
- **Verification examples:** budoucí `CONFIRMED` → `CANCELLED`; opakované zrušení → úspěch beze změny;
  zrušení v okamžiku `startTime` → odmítnuto. Viz
  [verifikační plán, OP-04](verifikacni-plan.md#6-op-04--cancel-reservation).
- **Stav implementace (od verze):** implementováno od C02 (`c02-baseline-v0.2`), zrušení
  `PENDING_APPROVAL` od baseline v0.2.

### UC4 — Editace rezervace

- **Cíl:** User změní budoucí Reservation (Agenta, interval, poznámku), aniž by vznikal druhý záznam.
- **Aktér:** User, který je **vlastníkem** Reservation. Admin cizí Reservation editovat nemůže
  (dostane `403 NOT_OWNER`), může ji jen zrušit (UC3 / UC6); své vlastní Reservation upravuje jako User.
- **Mapování na operaci a endpoint:** OP-06 Edit Reservation; `PATCH /api/reservations/{id}`, tělo
  `{ agentId, startTime, endTime, note? }`. Implementace `planEdit` a `assertEditNeedsNoApproval`
  v `src/lib/reservation-policy.ts`, `editReservation` v `src/lib/reservation-service.ts`, route
  `src/app/api/reservations/[id]/route.ts`; v UI tlačítko „Upravit“ v „Moje rezervace“
  (`src/app/reservation-app.tsx`). Activity diagram
  [`13-activity-edit-v01.svg`](../diagramy/chovani/svg/13-activity-edit-v01.svg).
- **Předpoklady:** aktivní Session; Reservation existuje, patří aktérovi, je `CONFIRMED`
  a `currentTime < startTime`.
- **Pozorovatelné chování:**
  - požadavek nese vždy cílového Agenta, interval a volitelně poznámku; uložené hodnoty se jimi nahradí
    (bez poznámky se dosavadní poznámka odstraní);
  - pokud se Agent ani interval nemění (změna jen poznámky), další pravidla se nekontrolují;
  - pokud se mění Agent nebo interval, cíl se validuje stejně jako Create: `BR-06` (budoucí začátek),
    `BR-07` (mřížka a nejvýše 4 h), `BR-05` (aktivní Agent, jinak 404), `BR-08` a `BR-02` (překryv
    s jinou `CONFIRMED` Reservation; upravovaná Reservation se sama se sebou nekoliduje);
  - `BR-08`: úprava, která mění Agenta nebo interval, nesmí obejít schválení — pokud cílový Agent
    vyžaduje schválení (`requiresApproval`), úprava se odmítne s `409 APPROVAL_REQUIRED`; User má
    Reservation zrušit a vytvořit nový požadavek;
  - `BR-04` se nepřepočítává: jde stále o tutéž jednu aktivní Reservation;
  - úspěch: tatáž Reservation (stejné `id`) zůstává `CONFIRMED` s novými hodnotami (`REQ-14`).
- **Alternativní toky** (každá odmítnutá úprava nic nemění, `REQ-15`):
  - bez Session → `401`;
  - neplatné tělo, `BR-01` (např. `startTime >= endTime`, čas bez offsetu), poznámka > 500 znaků → `400`;
  - Reservation neexistuje → `404`;
  - aktér není vlastník (jiný User i Admin) → `403 NOT_OWNER`;
  - Reservation není `CONFIRMED` (`PENDING_APPROVAL`, `CANCELLED`, `REJECTED`, `EXPIRED`) → `409 INVALID_STATE`;
  - Reservation už začala (`currentTime >= startTime`) → `409 AFTER_START`;
  - nový začátek v minulosti → `400 START_IN_PAST`; mimo mřížku → `400 NOT_SLOT_ALIGNED`;
    delší než 4 h → `400 DURATION_EXCEEDED`;
  - cílový Agent neexistuje nebo je neaktivní → `404`;
  - cílový Agent vyžaduje schválení → `409 APPROVAL_REQUIRED` (`BR-08`);
  - nový interval se překrývá s jinou `CONFIRMED` Reservation → `409 AGENT_UNAVAILABLE`.
- **Verification examples:**
  - přesun budoucí `CONFIRMED` na volný interval → stejné `id`, `CONFIRMED`; posun, který se překrývá
    jen s vlastním původním intervalem, projde;
  - úprava do překryvu s cizí `CONFIRMED` → 409, původní hodnoty beze změny; sousední interval
    a jiný Agent projdou;
  - cizí User i Admin → 403; začatá Reservation → 409 `AFTER_START`; zrušená → 409 `INVALID_STATE`;
  - přesun na Agenta se schvalováním → 409 `APPROVAL_REQUIRED`; změna jen poznámky u staré nezarovnané
    schválené Reservation projde.
  - Viz [verifikační plán, UC4](verifikacni-plan.md#8-uc4--op-06--edit-reservation) a TC-V04-01 … 04.
- **Stav implementace (od verze):** v use case modelu od v0.1, implementováno ve v0.4 (OP-06).

### UC5 — Admin správa agentů

- **Cíl:** Admin udržuje katalog rezervovatelných Agentů.
- **Aktér:** Admin.
- **Mapování na operaci a endpoint:** OP-07 Agent administration; `GET /api/admin/agents` (všichni
  Agenti včetně neaktivních), `POST /api/admin/agents`, `PATCH /api/admin/agents/{id}`.
  Implementace `src/lib/agent-service.ts` (jediný zapisovatel Agentů, hlídá `npm run test:architecture`),
  `src/lib/agent-fields.ts`, routes `src/app/api/admin/agents/route.ts` a
  `src/app/api/admin/agents/[id]/route.ts`; UI sekce „Správa agentů“ na `/admin`
  (`src/app/admin/agent-admin.tsx`). Activity diagram
  [`14-activity-admin-agents-v01.svg`](../diagramy/chovani/svg/14-activity-admin-agents-v01.svg).
- **Předpoklady:** aktivní Session s rolí `ADMIN` (`REQ-16`).
- **Pozorovatelné chování:**
  - vytvoření Agenta: název 2–100 znaků (ořezaný o mezery), popis nejvýše 500 znaků, volitelně
    `requiresApproval`; nový Agent je vždy aktivní a má kapacitu 1 (`REQ-17`);
  - úprava názvu a popisu (prázdný popis ho smaže); název musí být unikátní (`REQ-17`);
  - aktivace / deaktivace a nastavení `requiresApproval` (`REQ-18`):
    - deaktivovaný Agent nemůže dostat novou Reservation (Create → 404), Availability vrací
      `UNAVAILABLE` a veřejný seznam `GET /api/agents` ho neukazuje;
    - historické Reservation deaktivovaného Agenta zůstávají;
    - změna `requiresApproval` platí pro nově vytvořené Reservation; čekající `PENDING_APPROVAL`
      dál čekají na rozhodnutí (UC8);
  - Agent se **nemaže** (žádný endpoint pro smazání neexistuje); kapacita je vždy 1 a nedá se měnit.
- **Alternativní toky:**
  - bez Session → `401`; běžný User → `403` (`REQ-16`);
  - duplicitní název → `409`;
  - neplatný název, popis nebo typ příznaku, `isActive` při vytváření, prázdná změna → `400`;
  - neexistující Agent → `404`.
- **Verification examples:**
  - běžný User zkusí číst, vytvořit nebo deaktivovat Agenta → 403, nic se nezmění;
  - Admin vytvoří Agenta → objeví se ve veřejném seznamu; stejný název podruhé → 409;
  - Admin deaktivuje Agenta → nový Create 404, Availability `UNAVAILABLE`, dřívější Reservation zůstává;
    po aktivaci s `requiresApproval = true` vznikne nová Reservation jako `PENDING_APPROVAL`.
  - Viz [verifikační plán, v0.4](verifikacni-plan.md#11-baseline-v04--uc4-edit-a-uc5-správa-agentů)
    a TC-V04-05 … 07.
- **Stav implementace (od verze):** v use case modelu od v0.1 (`requiresApproval` od v0.2),
  implementováno ve v0.4 (OP-07).

### UC6 — Admin správa rezervací

- **Cíl:** Admin má administrativní přehled nad všemi Reservation a může je rozhodovat a rušit.
- **Aktér:** Admin.
- **Mapování na operaci a endpoint:** read model `GET /api/admin/reservations` a stránka `/admin`
  (`src/app/admin/admin-panel.tsx`); změny stavu výhradně přes UC8 / OP-05
  (`PATCH /api/reservations/{id}/decision`) a UC3 / OP-04 (`PATCH /api/reservations/{id}/cancel`).
  Activity diagram
  [`15-activity-admin-reservations-v01.svg`](../diagramy/chovani/svg/15-activity-admin-reservations-v01.svg).
- **Předpoklady:** aktivní Session s rolí `ADMIN` (`AR-01`).
- **Pozorovatelné chování:**
  - Admin vidí všechny Reservation včetně vlastníka (jméno, e-mail) a poznámky; v UI lze přepínat
    „Čekající“ / „Všechny“;
  - `PENDING_APPROVAL` může schválit nebo zamítnout (UC8);
  - `CONFIRMED` nebo `PENDING_APPROVAL` může zrušit (OP-04, stejná pravidla jako UC3);
  - **žádná jiná správa** Reservation neexistuje: Admin cizí Reservation needituje, nemaže ani
    nevytváří za jiného Usera a nemůže obejít pravidla intervalu, překryvu, zrušení ani limitu.
- **Alternativní toky:**
  - bez Session → `401`; běžný User → `403`.
- **Verification examples:**
  - Admin vidí Reservation více Userů;
  - běžný User vidí globální read-only Gantt, ale administrativní API ani rozhodnutí OP-05 použít nemůže;
  - žádná operace Admina nevytvoří překrývající se `CONFIRMED` Reservation.
  - Viz [verifikační plán, autorizace](verifikacni-plan.md#22-autorizace).
- **Stav implementace (od verze):** implementováno od C02 (`c02-baseline-v0.2`).

### UC7 — Kontrola dostupnosti

- **Cíl:** User zjistí, zda je Agent v požadovaném intervalu volný, ještě před vytvořením Reservation.
- **Aktér:** User (dotaz je dostupný i bez přihlášení).
- **Mapování na operaci a endpoint:** OP-02 Check Availability; `GET /api/availability?agentId=&startTime=&endTime=`.
- **Předpoklady:** platný interval podle `BR-01` (`BR-07` se na dotaz nevztahuje).
- **Pozorovatelné chování:**
  - `UNAVAILABLE`, pokud se interval překrývá s `CONFIRMED` Reservation Agenta nebo je Agent neaktivní;
    jinak `AVAILABLE` (`REQ-05`);
  - `PENDING_APPROVAL` dostupnost neblokuje;
  - výsledek je jen snímek, pozdější Create ho znovu ověřuje.
- **Alternativní toky:** neplatný interval nebo čas bez offsetu → `400`; neexistující Agent → `404`.
- **Verification examples:** existující `CONFIRMED` `[10:00,11:00)`: dotaz `[11:00,12:00)` → `AVAILABLE`,
  `[10:30,11:30)` → `UNAVAILABLE`, `[09:00,10:00)` → `AVAILABLE`. Viz
  [verifikační plán, OP-02](verifikacni-plan.md#4-op-02--check-availability).
- **Stav implementace (od verze):** implementováno od C02 (`c02-baseline-v0.2`).

### UC8 — Schválení / zamítnutí rezervace

- **Cíl:** autorizovaný Admin rozhodne Reservation čekající na schválení, takže je potvrzena, zamítnuta,
  nebo rozpoznána jako propadlá.
- **Aktér:** Admin jako autorizovaný Approver.
- **Mapování na operaci a endpoint:** OP-05 Approve / Reject Reservation;
  `PATCH /api/reservations/{id}/decision` s `{ "decision": "APPROVE" | "REJECT" }`.
- **Předpoklady:** Reservation vznikla v UC2 u Agenta s `requiresApproval = true` a je `PENDING_APPROVAL`.
- **Pozorovatelné chování:**
  - approve → `PENDING_APPROVAL → CONFIRMED`, pokud `currentTime < startTime`, Agent je aktivní
    a nevznikl překryv s jinou `CONFIRMED` Reservation (`REQ-09`); dostupnost se tedy při schválení
    kontroluje znovu;
  - reject → `PENDING_APPROVAL → REJECTED` (`REQ-11`);
  - expirace → `PENDING_APPROVAL → EXPIRED` při `currentTime >= startTime` (`REQ-12`);
  - `PENDING_APPROVAL` neblokuje dostupnost Agenta.
- **Alternativní toky:**
  - běžný User → `403`, stav se nemění;
  - mezitím vznikl překryv nebo je Agent neaktivní → schválení odmítnuto (`409`), Reservation zůstává
    `PENDING_APPROVAL`;
  - rozhodnutí v okamžiku `startTime` nebo později → `409`, Reservation je `EXPIRED`;
  - Reservation není `PENDING_APPROVAL` → `409 INVALID_STATE`;
  - souběžná konfliktní schválení → nejvýše jedno dosáhne `CONFIRMED` (`REQ-10`).
- **Verification examples:** viz
  [verifikační plán, OP-05](verifikacni-plan.md#94-op-05--approve--reject-reservation).
- **Stav implementace (od verze):** baseline v0.2, implementováno od C02 (`c02-baseline-v0.2`).

## 4. Mapování povinných operací C02 na use cases

| Operace | Use case |
|---|---|
| OP-01 Create Reservation | UC2 — Vytvoření rezervace |
| OP-02 Check Availability | UC7 — Kontrola dostupnosti |
| OP-03 Confirm Reservation | rozhodnutí systému uvnitř UC2; samostatný use case Usera neexistuje |
| OP-04 Cancel Reservation | UC3 — Zrušení rezervace (Admin i z UC6) |
| OP-05 Approve / Reject Reservation (v0.2) | UC8 — Schválení / zamítnutí rezervace |
| OP-06 Edit Reservation (v0.4) | UC4 — Editace rezervace |
| OP-07 Agent administration (v0.4) | UC5 — Admin správa agentů |

UC1 a UC6 zůstávají z původního modelu týmu jako read modely (`GET /api/reservations`,
`GET /api/admin/reservations`); vlastní kartu operace nemají. Pro UC3 a UC4 slouží jako read model
také `GET /api/reservations/mine` (vlastní Reservation přihlášeného Usera).

## 5. Mimo rozsah

Vědomě nejsou součástí modelu ani implementace:

- správa Userů a nastavení limitu `N` přes UI — limit je `User.maxReservations` (výchozí 3, Admin ze
  seedu 100) a mění se jen v databázi;
- availability window Agenta — zmíněné v [rámci projektu](../ramec-projektu.md) C01, do specifikace
  nepřevzaté;
- kapacita Agenta > 1 — Agent je vždy exkluzivní zdroj s kapacitou 1 (`BR-02`).
