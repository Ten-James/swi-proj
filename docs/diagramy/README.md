# Index diagramů

> **Cvičení:** C02, C03 (+ C08 pro v0.3) · **Platí pro:** diagramy chování v0.1–v0.3, architektonické diagramy od tagu `c03-architecture` (`4669362`) doplněné ke stavu v0.4 · **Stav:** aktuální (stav jednotlivých diagramů je uveden u každého z nich)

Jediný index všech diagramů projektu. Sekce 1 obsahuje diagramy chování ke
[specifikaci](../specifikace/specifikace.md) a [use case modelu](../specifikace/use-case-model.md),
sekce 2 architektonické diagramy k [architektuře C03](../architektura/architektura.md).

## 1. Diagramy chování (C02, v0.1–v0.3)

Všechny diagramy vycházejí z přijatého modelu okamžité validace. Diagramy v0.1 a v0.2 jsou
k dispozici jako zdroj Mermaid, Graphviz DOT, SVG a PNG (adresář `chovani/`); pro v0.3 existuje
jen zdroj Mermaid. Diagramy se nepřekreslují: pokud se pozdější verze specifikace nebo
implementace liší, je to uvedeno v poznámce u diagramu.

### 1.1 Use case diagram — Baseline v0.1

Zachycuje: UC1–UC7. **Stav:** historický, nahrazen diagramem 1.6 (v0.2 přidává UC8).

![Use case diagram — Baseline v0.1](chovani/svg/01-use-case-v01.svg)

- [Mermaid](chovani/mermaid/01-use-case-v01.mmd)
- [DOT](chovani/dot/01-use-case-v01.dot)
- [SVG](chovani/svg/01-use-case-v01.svg)
- [PNG](chovani/png/01-use-case-v01.png)

### 1.2 Životní cyklus Reservation — Baseline v0.1

Zachycuje: state diagram Reservation v0.1 (`CONFIRMED`, `CANCELLED`). **Stav:** historický,
nahrazen diagramem 1.7 (v0.2).

![Životní cyklus Reservation — Baseline v0.1](chovani/svg/02-state-v01.svg)

- [Mermaid](chovani/mermaid/02-state-v01.mmd)
- [DOT](chovani/dot/02-state-v01.dot)
- [SVG](chovani/svg/02-state-v01.svg)
- [PNG](chovani/png/02-state-v01.png)

### 1.3 Activity diagram — Create Reservation v0.1

Zachycuje: UC2, OP-01 / OP-03. **Stav:** historický; platí diagramy 1.8 (v0.2, schválení) a
1.16 (v0.3, `BR-06` a `BR-07`).

![Activity diagram — Create Reservation v0.1](chovani/svg/03-activity-create-v01.svg)

- [Mermaid](chovani/mermaid/03-activity-create-v01.mmd)
- [DOT](chovani/dot/03-activity-create-v01.dot)
- [SVG](chovani/svg/03-activity-create-v01.svg)
- [PNG](chovani/png/03-activity-create-v01.png)

### 1.4 Activity diagram — Check Availability v0.1

Zachycuje: UC7, OP-02. **Stav:** jediný diagram pro OP-02. Delta v0.2 (dostupnost blokuje
jen překrývající se `CONFIRMED`, `PENDING_APPROVAL` ne) je jen ve specifikaci; v0.3 OP-02
nemění.

![Activity diagram — Check Availability v0.1](chovani/svg/04-activity-availability-v01.svg)

- [Mermaid](chovani/mermaid/04-activity-availability-v01.mmd)
- [DOT](chovani/dot/04-activity-availability-v01.dot)
- [SVG](chovani/svg/04-activity-availability-v01.svg)
- [PNG](chovani/png/04-activity-availability-v01.png)

### 1.5 Activity diagram — Cancel Reservation v0.1

Zachycuje: UC3, OP-04. **Stav:** historický; platí diagram 1.10 (v0.2, zrušení i
`PENDING_APPROVAL`).

![Activity diagram — Cancel Reservation v0.1](chovani/svg/06-activity-cancel-v01.svg)

- [Mermaid](chovani/mermaid/06-activity-cancel-v01.mmd)
- [DOT](chovani/dot/06-activity-cancel-v01.dot)
- [SVG](chovani/svg/06-activity-cancel-v01.svg)
- [PNG](chovani/png/06-activity-cancel-v01.png)

### 1.6 Use case diagram — Baseline v0.2

Zachycuje: UC1–UC8 (Admin / Approver jako specializace Usera). **Stav:** aktuální; UC4 a
UC5 jsou od v0.4 implementované (OP-06, OP-07).

![Use case diagram — Baseline v0.2](chovani/svg/07-use-case-v02.svg)

- [Mermaid](chovani/mermaid/07-use-case-v02.mmd)
- [DOT](chovani/dot/07-use-case-v02.dot)
- [SVG](chovani/svg/07-use-case-v02.svg)
- [PNG](chovani/png/07-use-case-v02.png)

### 1.7 Životní cyklus Reservation — Baseline v0.2

Zachycuje: state diagram Reservation v0.2 (`PENDING_APPROVAL`, `REJECTED`, `EXPIRED`).
**Stav:** aktuální; Edit (v0.4) nemění stav, Reservation zůstává `CONFIRMED`.

![Životní cyklus Reservation — Baseline v0.2](chovani/svg/08-state-v02.svg)

- [Mermaid](chovani/mermaid/08-state-v02.mmd)
- [DOT](chovani/dot/08-state-v02.dot)
- [SVG](chovani/svg/08-state-v02.svg)
- [PNG](chovani/png/08-state-v02.png)

### 1.8 Activity diagram — Create Reservation v0.2

Zachycuje: UC2, OP-01 / OP-03 s větví schválení. **Stav:** platí větvení
`CONFIRMED` / `PENDING_APPROVAL`; podrobné pořadí kontrol včetně `BR-06` a `BR-07` je v
diagramu 1.16 (v0.3).

![Activity diagram — Create Reservation v0.2](chovani/svg/09-activity-create-v02.svg)

- [Mermaid](chovani/mermaid/09-activity-create-v02.mmd)
- [DOT](chovani/dot/09-activity-create-v02.dot)
- [SVG](chovani/svg/09-activity-create-v02.svg)
- [PNG](chovani/png/09-activity-create-v02.png)

### 1.9 Activity diagram — Approve / Reject Reservation v0.2

Zachycuje: UC8, OP-05. **Stav:** aktuální.

![Activity diagram — Approve / Reject Reservation v0.2](chovani/svg/10-activity-approve-v02.svg)

- [Mermaid](chovani/mermaid/10-activity-approve-v02.mmd)
- [DOT](chovani/dot/10-activity-approve-v02.dot)
- [SVG](chovani/svg/10-activity-approve-v02.svg)
- [PNG](chovani/png/10-activity-approve-v02.png)

### 1.10 Activity diagram — Cancel Reservation v0.2

Zachycuje: UC3, OP-04. **Stav:** aktuální.

![Activity diagram — Cancel Reservation v0.2](chovani/svg/11-activity-cancel-v02.svg)

- [Mermaid](chovani/mermaid/11-activity-cancel-v02.mmd)
- [DOT](chovani/dot/11-activity-cancel-v02.dot)
- [SVG](chovani/svg/11-activity-cancel-v02.svg)
- [PNG](chovani/png/11-activity-cancel-v02.png)

### 1.11 Activity diagram — Vyhledávání / Gantt přehled rezervací v0.1

Zachycuje: UC1 (veřejný přehled Reservation). **Stav:** návrh z v0.1. Podle architektury C03
(sekce I) veřejný Gantt nezobrazuje identitu Usera ani poznámky.

![Activity diagram — Vyhledávání / Gantt přehled rezervací v0.1](chovani/svg/12-activity-search-v01.svg)

- [Mermaid](chovani/mermaid/12-activity-search-v01.mmd)
- [DOT](chovani/dot/12-activity-search-v01.dot)
- [SVG](chovani/svg/12-activity-search-v01.svg)
- [PNG](chovani/png/12-activity-search-v01.png)

### 1.12 Activity diagram — Editace rezervace v0.1

Zachycuje: UC4 (od v0.4 OP-06 Edit Reservation). **Stav:** návrh z v0.1; implementace v0.4
se od něj liší, platí specifikace v0.4 (OP-06).

![Activity diagram — Editace rezervace v0.1](chovani/svg/13-activity-edit-v01.svg)

- [Mermaid](chovani/mermaid/13-activity-edit-v01.mmd)
- [DOT](chovani/dot/13-activity-edit-v01.dot)
- [SVG](chovani/svg/13-activity-edit-v01.svg)
- [PNG](chovani/png/13-activity-edit-v01.png)

> **Rozdíly vůči v0.4 (OP-06, `PATCH /api/reservations/{id}`):**
>
> - Diagram má jedno společné odmítnutí „Reject“. Implementace rozlišuje: 401 nepřihlášený
>   User, 400 neplatný vstup (`BR-01`), 404 neexistující Reservation, 403 `NOT_OWNER`
>   (i Admin, pokud není vlastník), 409 `INVALID_STATE` (jiný stav než `CONFIRMED`) a
>   409 `AFTER_START`.
> - Pořadí kontrol: diagram ověřuje „owned and future“ společně a stav až potom; `planEdit`
>   v `src/lib/reservation-policy.ts` ověřuje vlastníka, pak stav `CONFIRMED`, pak čas.
> - Diagram kontroluje nového Agenta/interval vždy. V v0.4 se změna jen poznámky nekontroluje
>   (`NOTE_ONLY`); změna Agenta nebo intervalu se validuje jako Create: `BR-06`
>   (`START_IN_PAST`), `BR-07` (`NOT_SLOT_ALIGNED`, `DURATION_EXCEEDED`), `BR-05` (404),
>   `BR-02` bez upravované Reservation (409 `AGENT_UNAVAILABLE`).
> - Nové pravidlo `BR-08` v diagramu chybí: cílový Agent s `requiresApproval` →
>   409 `APPROVAL_REQUIRED`.
> - `BR-04` se při úpravě nepřepočítává (stále jedna aktivní Reservation).
> - Odmítnutá úprava nic nemění (`REQ-15`, rollback transakce v `editReservation`); úspěch
>   odpovídá diagramu: stejný záznam, zůstává `CONFIRMED` (`REQ-14`).

### 1.13 Activity diagram — Admin správa agentů v0.1

Zachycuje: UC5 (od v0.4 OP-07 Agent administration). **Stav:** návrh z v0.1; implementace
v0.4 se od něj liší, platí specifikace v0.4 (OP-07).

![Activity diagram — Admin správa agentů v0.1](chovani/svg/14-activity-admin-agents-v01.svg)

- [Mermaid](chovani/mermaid/14-activity-admin-agents-v01.mmd)
- [DOT](chovani/dot/14-activity-admin-agents-v01.dot)
- [SVG](chovani/svg/14-activity-admin-agents-v01.svg)
- [PNG](chovani/png/14-activity-admin-agents-v01.png)

> **Rozdíly vůči v0.4 (OP-07, `GET/POST /api/admin/agents`, `PATCH /api/admin/agents/{id}`):**
>
> - Autorizace rozlišuje 401 (nepřihlášený) a 403 (není Admin); diagram má jen „Reject“.
> - Diagram nemá akci změny `requiresApproval`. V v0.4 ji lze nastavit při vytvoření i
>   později; platí jen pro nově vytvořené Reservation, čekající `PENDING_APPROVAL` dál čekají.
> - Úprava, aktivace a deaktivace nejsou oddělené akce: jedno `PATCH` může měnit název,
>   popis, `isActive` i `requiresApproval` najednou; prázdná změna → 400, neexistující
>   Agent → 404.
> - Create a úprava mají validaci, kterou diagram nezachycuje: název 2–100 znaků a unikátní
>   (duplicitní → 409), popis nejvýše 500 znaků; nový Agent je vždy aktivní (`isActive`
>   při vytvoření → 400) a má kapacitu 1.
> - Diagram nezachycuje důsledky deaktivace: nové Create na neaktivního Agenta → 404,
>   Availability vrací `UNAVAILABLE`, historické Reservation zůstávají.
> - Diagram nemá seznam Agentů; `GET /api/admin/agents` vrací i neaktivní Agenty.
> - Mazání Agenta nemá diagram ani implementace (Agent se nemaže).

### 1.14 Activity diagram — Admin správa rezervací v0.1

Zachycuje: UC6. **Stav:** obecný návrh z v0.1; konkrétní stavové akce Admina popisují
diagramy 1.9 (Approve / Reject) a 1.10 (Cancel).

> **Rozdíl vůči implementaci:** krok „Filter / inspect“ nemá v API obdobu. `GET /api/admin/reservations`
> vrací všechny Reservation a UI je jen přepíná mezi záložkami Čekající / Všechny na straně klienta.

![Activity diagram — Admin správa rezervací v0.1](chovani/svg/15-activity-admin-reservations-v01.svg)

- [Mermaid](chovani/mermaid/15-activity-admin-reservations-v01.mmd)
- [DOT](chovani/dot/15-activity-admin-reservations-v01.dot)
- [SVG](chovani/svg/15-activity-admin-reservations-v01.svg)
- [PNG](chovani/png/15-activity-admin-reservations-v01.png)

### 1.15 Gantt — příklad přehledu všech rezervací

Zachycuje: ilustrační příklad zobrazení přehledu pro UC1 (vymyšlená data příkladu, ne
výstup systému).

![Gantt — příklad přehledu všech rezervací](chovani/svg/16-gantt-reservation-overview-example.svg)

- [Mermaid](chovani/mermaid/16-gantt-reservation-overview-example.mmd)
- [DOT](chovani/dot/16-gantt-reservation-overview-example.dot)
- [SVG](chovani/svg/16-gantt-reservation-overview-example.svg)
- [PNG](chovani/png/16-gantt-reservation-overview-example.png)

### 1.16 Activity diagram — Create Reservation v0.3 (CR-08)

Zachycuje: UC2, OP-01 s pořadím kontrol `BR-01`, `BR-06`, `BR-07`, `BR-05`, `BR-02`,
`BR-04`. **Stav:** aktuální pro Create.

Zdroj je jen v Mermaid (GitHub ho vykreslí i ve [specifikaci](../specifikace/specifikace.md#activity-diagram--create-reservation-v03));
DOT/SVG/PNG pro v0.3 nebyly generovány.

- [Mermaid](chovani/mermaid/17-activity-create-v03.mmd)

## 2. Architektonické diagramy (C03)

GitHub vykreslí bloky Mermaid níže. Samostatné soubory `architektura/*.mmd` jsou
znovupoužitelné zdroje jednotlivých diagramů. Popis a zdůvodnění jsou v
[architektuře C03](../architektura/architektura.md).

### 2.0 Alternativy

Zdroj: [architektura/00-alternatives.mmd](architektura/00-alternatives.mmd) · popis:
[E1](../architektura/architektura.md#e1-alternativy)

```mermaid
flowchart LR
  subgraph A[Alternative A — modular monolith]
    AAPI[HTTP API adapters] --> ASVC[Reservation Service]
    ASVC --> ADB[(SQLite via Prisma)]
  end

  subgraph B[Alternative B — separate decision service]
    BWEB[Next.js web application] -->|HTTP command| BSVC[Reservation Decision Service]
    BSVC --> BDB[(Service-owned database)]
  end
```

### 2.1 Doménový class diagram

Zdroj: [architektura/01-domain-class.mmd](architektura/01-domain-class.mmd) · popis:
[C1](../architektura/architektura.md#c1-doménový-model-tříd)

```mermaid
classDiagram
  class User {
    +id: String
    +email: String
    +role: UserRole
    +maxReservations: Int
  }
  class Session {
    +tokenHash: String
    +expiresAt: DateTime
  }
  class Agent {
    +id: String
    +isActive: Boolean
    +requiresApproval: Boolean
  }
  class Reservation {
    +id: String
    +status: ReservationStatus
    +startTime: DateTime
    +endTime: DateTime
    +note: String?
  }
  class TimeInterval {
    +start: DateTime
    +end: DateTime
    +overlaps(other): Boolean
  }
  class ApprovalDecision {
    <<enumeration>>
    APPROVE
    REJECT
  }

  User "1" --> "0..*" Session : authenticates through
  User "1" --> "0..*" Reservation : owns
  Agent "1" --> "0..*" Reservation : allocated by
  Reservation *-- "1" TimeInterval : has
  ApprovalDecision ..> Reservation : requests transition

  note for Reservation "Only CONFIRMED intervals block an Agent.\nFor one Agent, CONFIRMED intervals must not overlap."
```

### 2.2 Kontext systému

Zdroj: [architektura/02-system-context.mmd](architektura/02-system-context.mmd) · popis:
[G1](../architektura/architektura.md#g1-kontext-systému)

```mermaid
flowchart LR
  U[User]
  A[Admin / Approver]
  RS[Reservation System]

  U -->|register, login, availability, create, cancel| RS
  RS -->|global Gantt, own reservations, outcomes| U
  A -->|login, approve, reject, cancel| RS
  RS -->|pending queue, all reservations, outcomes| A
```

### 2.3 Statická architektura

Zdroj: [architektura/03-static-architecture.mmd](architektura/03-static-architecture.mmd) ·
popis: [G2](../architektura/architektura.md#g2-statická-architektura-to-be)

**Stav:** doplněno ke stavu v0.4 o prvek `Agent Service` (jediný zapisovatel katalogu Agentů,
UC5: Admin API → Agent Service → Prisma), viz
[sekce N architektury](../architektura/architektura.md#n-vývoj-architektury-po-c03-stav-v04).
Verze z C03 bez tohoto prvku je v tagu `c03-architecture`.

```mermaid
flowchart TB
  subgraph RS[Reservation System]
    UI[Web UI<br/>role: user/admin interaction]
    API[HTTP API Adapters<br/>role: transport validation and response mapping]
    AUTH[Session & Authorization<br/>role: authenticate actor<br/>owns: Session validity and role claims]
    RMS[Reservation Service<br/>role: lifecycle, availability, approval<br/>owns: Reservation transitions and BR-02]
    AGS[Agent Service<br/>role: Agent administration, UC5<br/>owns: Agent catalogue changes]
    PERSIST[Prisma Persistence Adapter<br/>role: transactional storage access]
    DB[(SQLite<br/>owns: persisted Users, Sessions, Agents, Reservations)]

    UI -->|HTTP commands and queries| API
    API -->|verify actor| AUTH
    API -->|typed use-case calls| RMS
    API -->|UC5 Admin calls| AGS
    AUTH -->|User/Session reads| PERSIST
    RMS -->|transactional reads/writes| PERSIST
    AGS -->|Agent reads/writes| PERSIST
    PERSIST -->|SQL| DB
  end
```

### 2.4 Vlastnictví přechodů stavů

Zdroj: [architektura/04-state-ownership.mmd](architektura/04-state-ownership.mmd) · popis:
[G3](../architektura/architektura.md#g3-vlastnictví-přechodů-stavů)

```mermaid
stateDiagram-v2
  [*] --> CONFIRMED : create / Reservation Service\n[approval not required]
  [*] --> PENDING_APPROVAL : create / Reservation Service\n[approval required]
  PENDING_APPROVAL --> CONFIRMED : Admin requests approve\nReservation Service decides
  PENDING_APPROVAL --> REJECTED : Admin requests reject\nReservation Service decides
  PENDING_APPROVAL --> EXPIRED : read/decision observes startTime\nReservation Service decides
  PENDING_APPROVAL --> CANCELLED : owner/Admin requests cancel\nReservation Service decides
  CONFIRMED --> CANCELLED : owner/Admin requests cancel\nReservation Service decides
  CANCELLED --> [*]
  REJECTED --> [*]
  EXPIRED --> [*]
```

### 2.5 Runtime a nasazení

Zdroj: [architektura/05-runtime-deployment.mmd](architektura/05-runtime-deployment.mmd) ·
popis: [G4](../architektura/architektura.md#g4-mapování-na-runtime--nasazení)

Diagram zůstává ve verzi C03. `Agent Service` (v0.4) běží ve stejném procesu Next.js /
Node.js jako Reservation Service; runtime se nezměnil.

```mermaid
flowchart LR
  B[Browser]
  subgraph NODE[Single Next.js / Node.js process]
    UI[React UI]
    API[Route Handlers]
    AUTH[Session & Authorization]
    RMS[Reservation Service]
    PA[Prisma Adapter]
    UI --> API
    API --> AUTH
    API --> RMS
    AUTH --> PA
    RMS --> PA
  end
  DB[(SQLite database file)]

  B <-->|HTTP + HttpOnly session cookie| NODE
  PA <-->|local SQL read/write| DB
```

### 2.6 Sequence diagram Approve

Zdroj: [architektura/06-approve-sequence.mmd](architektura/06-approve-sequence.mmd) · popis:
[H1](../architektura/architektura.md#h1-návrhový-sequence-diagram--approve-s-alternativou-konfliktu)

```mermaid
sequenceDiagram
  actor Admin
  participant API as Decision API Adapter
  participant Auth as Session & Authorization
  participant Service as Reservation Service
  participant DB as Prisma / SQLite

  Admin->>API: PATCH decision(APPROVE)
  API->>Auth: getCurrentUser()
  Auth->>DB: read valid Session + User role
  DB-->>Auth: ADMIN actor
  API->>Service: decideReservation(id, APPROVE)
  Service->>DB: begin transaction; load pending Reservation + Agent
  alt currentTime >= startTime
    Service->>DB: persist EXPIRED
    Service-->>API: expired result
  else overlapping CONFIRMED exists
    Service->>DB: recheck BR-02; rollback/no state change
    Service-->>API: conflict; remains PENDING_APPROVAL
  else Agent active and interval free
    Service->>DB: persist CONFIRMED; commit
    Service-->>API: confirmed result
  end
  API-->>Admin: HTTP result
```

### 2.7 Zaměřený návrhový class diagram

Zdroj: [architektura/07-design-class.mmd](architektura/07-design-class.mmd) · popis:
[H2](../architektura/architektura.md#h2-zaměřený-návrhový-class-diagram)

```mermaid
classDiagram
  class DecisionApiAdapter {
    +PATCH(request, routeContext): Response
  }
  class SessionService {
    +getCurrentUser(): SessionUser?
  }
  class ReservationService {
    +createReservation(input): Reservation
    +checkAgentAvailability(agentId, start, end): Availability
    +cancelReservation(id, actor): CancelResult
    +decideReservation(id, decision): DecisionResult
    +listPublicReservations(): ReservationView[]
  }
  class PrismaPersistenceAdapter {
    +transaction(work)
    +findReservation(id)
    +findConfirmedOverlap(agentId, interval)
    +updateReservationStatus(id, status)
  }
  class Reservation {
    +id: String
    +status: ReservationStatus
    +startTime: DateTime
    +endTime: DateTime
  }
  class Agent {
    +id: String
    +isActive: Boolean
    +requiresApproval: Boolean
  }
  class ApiError {
    +status: Int
    +message: String
  }

  DecisionApiAdapter --> SessionService : authenticate / authorize
  DecisionApiAdapter --> ReservationService : invokes
  ReservationService --> PrismaPersistenceAdapter : transactional port
  PrismaPersistenceAdapter --> Reservation : persists
  PrismaPersistenceAdapter --> Agent : reads
  ReservationService ..> ApiError : reports rule failure
```
