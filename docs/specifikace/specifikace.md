# Specifikace systému rezervací AI Agentů

> **Cvičení:** C02, C08/C09, v0.4 · **Platí pro:** Specification Baseline v0.4 · **Stav:** aktuální

Dokument je jediný autoritativní popis domény, pravidel a operací systému. Obsahuje i
sémantické poznámky, detailní karty OP-01 až OP-04 a záznam o schválení baseline. Use case
model je v [use-case-model.md](use-case-model.md), ověření v
[verifikacni-plan.md](verifikacni-plan.md), architektura v
[../architektura/architektura.md](../architektura/architektura.md) a diagramy v
[../diagramy/README.md](../diagramy/README.md).

> **Přijaté modelovací rozhodnutí:** Požadavek na vytvoření se validuje okamžitě. Pokud
> projdou všechna pravidla, Reservation se uloží rovnou jako `CONFIRMED`. Pokud validace
> selže, žádná Reservation nevznikne.
>
> Od baseline v0.1 je **Confirm Reservation atomický commit krok systému uvnitř Create
> Reservation**. Není to samostatná akce Usera ani přechod z uloženého stavu před
> potvrzením. *(v0.2)* U Agenta, který vyžaduje schválení, vznikne Reservation jako
> `PENDING_APPROVAL` a potvrzení nastane až rozhodnutím Admina (OP-05).
> Rozhodnutí se v celé specifikaci a ve všech diagramech používá jednotně.

### Přehled baseline

| Baseline | Co přinesla | Datum | Commit | Schválení |
|---|---|---|---|---|
| v0.1 | doména s exkluzivním Agentem, `BR-01` až `BR-05`, OP-01 až OP-04, `REQ-01` až `REQ-08` | 2026-09-21 | `cf37879` | schváleno (IND0040) |
| v0.2 | schvalovací proces: `Agent.requiresApproval`, stavy `PENDING_APPROVAL`, `REJECTED`, `EXPIRED`, OP-05, `REQ-09` až `REQ-12`, rozšíření `BR-04` a `REQ-08`; pravidlo `AR-01` | 2026-10-05 | `b107a9d` (tag `c02-baseline-v0.2`) | schváleno (IND0040, KOL0603) |
| v0.2.1 | code review: `BR-06`, explicitní offset v `BR-01`, poznámka nejvýše 500 znaků, registrace nepřevezme existující účet | 2026-10-19 | `6fd380f` | schváleno (IND0040) |
| v0.3 | CR-08: `BR-07` (15minutová mřížka, nejvýše 4 h), `REQ-13` | 2026-11-09 | `92685a6` | schváleno (KOL0603, 2026-12-04) |
| v0.4 | OP-06 Edit Reservation, OP-07 Agent administration, `BR-08`, `REQ-14` až `REQ-18`; doplnění existujícího chování (login throttle, `GET /api/auth/me`, `GET /api/reservations/mine`) | 2026-12-04 | větev `final-submission` | schváleno (KOL0603) |

Podrobnosti ke změnám jsou v [kapitole 6](#6-historie-změn-baseline), schválení v
[kapitole 9](#9-schválení-baseline).

## 1. Doména a pojmy

Systém umožňuje Userům rezervovat výpočetní čas konkrétního AI Agenta.

Každý AI Agent je **exkluzivní Resource**: v jednom okamžiku smí jeho výpočetní čas
alokovat nejvýše jedna překrývající se `CONFIRMED` Reservation.

| Pojem | Význam |
|---|---|
| Agent | AI Agent nabízený k rezervaci. Má unikátní název, volitelný popis, příznak aktivity (`isActive`, `BR-05`) a *(v0.2)* příznak `requiresApproval`. Kapacita je vždy 1 (exkluzivní Resource). |
| Reservation | Alokace intervalu `[startTime, endTime)` (`BR-01`) jednoho Agenta pro jednoho Usera, s volitelnou poznámkou (*(v0.2.1)* nejvýše 500 znaků) a stavem. Reservation se nikdy fyzicky nemaže. |
| User | Registrovaný účet se jménem, unikátním e-mailem a heslem. Má roli `USER` nebo `ADMIN` a limit aktivních Reservation `N` (`BR-04`, sloupec `User.maxReservations`). |
| Admin | User s rolí `ADMIN`. Vidí administrativní přehled všech Reservation a rozhoduje o schválení (OP-05). |
| Session | Serverová relace přihlášeného Usera (`AR-01`). V prohlížeči ji nese cookie `HttpOnly`, `SameSite=Lax`; platí 7 dní nebo do odhlášení. Databáze uchovává jen hash tokenu. |
| `currentTime` | Čas systémových hodin aplikace rezervací. Čas klienta nerozhoduje. |

### Stavy Reservation

| Stav | Od | Blokuje Agenta (`BR-02`) | Počítá se do limitu (`BR-04`) | Možné přechody |
|---|---|---|---|---|
| `CONFIRMED` | v0.1 | ano | ano, dokud nenastal `endTime` | → `CANCELLED` (OP-04, jen před `startTime`) |
| `CANCELLED` | v0.1 | ne | ne | koncový stav; opakované zrušení nic nemění |
| `PENDING_APPROVAL` | v0.2 | ne | ano | → `CONFIRMED`, `REJECTED` (OP-05), `CANCELLED` (OP-04), `EXPIRED` (`REQ-12`) |
| `REJECTED` | v0.2 | ne | ne | koncový stav |
| `EXPIRED` | v0.2 | ne | ne | koncový stav |

Neexistuje žádný další mezistav (např. `DRAFT`). Neplatný Create nevytvoří nic, stav zůstává
`[none]`. State diagramy:
[02-state-v01.mmd](../diagramy/chovani/mermaid/02-state-v01.mmd),
[08-state-v02.mmd](../diagramy/chovani/mermaid/08-state-v02.mmd).

## 2. Doménová pravidla

### AR-01 — Identita a přístup *(v0.2)*

User se zaregistruje jménem, unikátním e-mailem a heslem a před vytvořením nebo zrušením
svých Reservation se přihlásí. Systém určuje aktéra z aktivní serverové Session. E-mail
poslaný jako běžný údaj v požadavku se jako důkaz identity nepřijímá.

Administrativní přehled Reservation a OP-05 smí používat jen User s rolí `ADMIN`. Veřejný
Gantt přehled lze číst bez přihlášení a neukazuje identitu Usera ani textové poznámky.

Hesla se ukládají jen jako hash se solí (scrypt). Session nese v prohlížeči cookie
`HttpOnly`, `SameSite=Lax` (v produkci navíc `Secure`) a lze ji výslovně ukončit
odhlášením.

*(v0.2.1)* Registrace nikdy nepřevezme existující účet, ani starší účet bez hesla; jinak by
kdokoli mohl převzít jeho Reservation.

*(v0.4 — doplnění existujícího chování)*

- **Login throttle:** po 5 neúspěšných pokusech o přihlášení na tentýž e-mail během
  15 minut je každý další pokus odmítnut `429` s hlavičkou `Retry-After` (počet sekund do
  konce okna), aniž se ověřuje heslo. Okno začíná prvním pokusem, úspěšné přihlášení
  počítadlo smaže. Počítadlo je jen v paměti procesu, platí tedy pro jednoprocesový provoz
  podle [ADR-001](../architektura/adr-001-vlastnik-zivotniho-cyklu.md) a restart ho vynuluje.
- **Přihlášený User:** `GET /api/auth/me` vrací přihlášeného Usera (`id`, `name`, `email`,
  `role`), bez platné Session `401`.
- **Odhlášení:** `POST /api/auth/logout` smaže Session v databázi i cookie a vždy vrátí
  `200`.

| Endpoint | Úspěch | Chyby |
|---|---|---|
| `POST /api/auth/register` | `201` + nová Session, tělo `{user}` | `400` neplatné JSON, jméno mimo 2–100 znaků, neplatný e-mail, heslo kratší než 8 znaků nebo bez písmene a číslice; `409` e-mail už existuje |
| `POST /api/auth/login` | `200` + nová Session, tělo `{user}` | `400` chybí e-mail nebo heslo; `401` chybný e-mail nebo heslo (neznámý e-mail se odmítá stejně a stejně rychle); `429` + `Retry-After` |
| `POST /api/auth/logout` | `200` `{success: true}` | — |
| `GET /api/auth/me` | `200` `{user}` | `401` |
| `GET /api/admin/reservations` | `200` všechny Reservation včetně identity Usera a poznámky | `401` nepřihlášen; `403` není Admin |

### BR-01 — Sémantika intervalu

Intervaly Reservation jsou polootevřené:

`[startTime, endTime)`

a musí splňovat:

`startTime < endTime`

Proto se `[10:00,11:00)` a `[11:00,12:00)` nepřekrývají.

*(v0.2.1)* `startTime` a `endTime` jsou okamžiky v ISO 8601 s explicitním offsetem nebo
`Z` (např. `2035-01-15T10:00:00Z`). Hodnota bez offsetu je neplatný vstup, protože její
význam by závisel na časovém pásmu serveru. Neplatné datum (např. 31. února nebo hodina 24)
je také neplatný vstup.

### BR-02 — Invariant exkluzivního Agenta

V žádném potvrzeném (commitnutém) stavu systému se nesmí dvě `CONFIRMED` Reservation téhož
AI Agenta překrývat.

Dva intervaly se překrývají právě tehdy, když:

`existing.startTime < requested.endTime`
a zároveň
`existing.endTime > requested.startTime`

### BR-03 — Politika rušení

`CONFIRMED` Reservation lze zrušit jen před jejím `startTime`.

Pokud:

`currentTime < startTime`

smí Reservation přejít do `CANCELLED`.

Pokud:

`currentTime >= startTime`

je zrušení odmítnuto.

Opakované zrušení už `CANCELLED` Reservation je idempotentní: operace uspěje bez další
změny stavu.

Zdrojem `currentTime` jsou systémové hodiny aplikace rezervací.

### BR-04 — Maximální počet aktivních Reservation

User smí mít nejvýše `N` aktivních Reservation.

V baseline v0.1 je aktivní taková `CONFIRMED` Reservation, jejíž `endTime` ještě nenastal.

*(v0.2)* Aktivní Reservation jsou:

- `PENDING_APPROVAL`;
- `CONFIRMED`, jejichž `endTime` ještě nenastal.

`CANCELLED`, *(v0.2)* `REJECTED` a `EXPIRED` Reservation se do limitu nepočítají.

`N` je konfigurovatelné. Implementace ho drží u každého Usera jako `User.maxReservations`
(výchozí 3, Admin ze seedu 100); mění se jen v databázi (viz
[kapitola 8](#8-mimo-rozsah-out-of-scope)).

Souběžné požadavky nesmí Userovi umožnit `N` překročit.

### BR-05 — Aktivní Agent

Novou `CONFIRMED` Reservation smí dostat jen aktivní AI Agent.

Pokud je Agent neaktivní, vytvoření se odmítne a žádná Reservation nevznikne.

### BR-06 — Začátek v budoucnosti *(v0.2.1)*

Nová Reservation musí splňovat `currentTime < startTime`, kde `currentTime` se čte ze
systémových hodin aplikace rezervací (stejně jako v `BR-03`).

Odůvodnění: Reservation začínající v minulosti by nešlo nikdy zrušit (`BR-03`) a u Agentů
se schvalováním by vznikla jen proto, aby hned expirovala (`REQ-12`). Existující Reservation
se to netýká.

### BR-07 — Granularita slotů a maximální délka *(v0.3, CR-08)*

Nová Reservation musí splňovat obě podmínky:

- `startTime` i `endTime` leží na 15minutové mřížce v UTC: minuty jsou 0, 15, 30 nebo 45,
  sekundy a milisekundy jsou 0 (`epochMilliseconds mod 900000 = 0`);
- `endTime - startTime <= 4 hodiny`; přesně 4 hodiny jsou povoleny.

Spolu s `BR-01` (`startTime < endTime`) je nejkratší Reservation 15 minut. Zarovnání se
vyhodnocuje na okamžiku, takže okamžik s jakýmkoli reálným offsetem (všechny jsou násobky
15 minut, např. `+01:00`, `+05:30`, `+05:45`) je zarovnaný v UTC právě tehdy, když je
zarovnaný ve svém místním čase.

`BR-07` vyhodnocuje jen Create, a to po `BR-01` a `BR-06` a před `BR-05`, `BR-02` a `BR-04`.
Reservation uložených před v0.3 se netýká: Cancel ani Approve je znovu nevalidují a pod
`BR-02` dál blokují svého Agenta. Availability (OP-02) je read-only dotaz a dál přijímá
jakýkoli interval podle `BR-01`.

Odůvodnění: `BR-04` omezuje počet aktivních Reservation, ne jejich délku; bez maximální délky
může jeden User zablokovat exkluzivního Agenta na dny. Libovolné okamžiky rozdrobí rozvrh
Agenta na nepoužitelné mezery
(CR-08, [řízená změna](../evidence/c08-rizena-zmena.md)).

### BR-08 — Úprava nesmí obejít schválení *(v0.4)*

Úprava Reservation (OP-06), která mění Agenta nebo interval, je povolena jen tehdy, když
cílový Agent nevyžaduje schválení (`requiresApproval = false`). Jinak se odmítne
`409 APPROVAL_REQUIRED` a nic se nezmění. Pro takového Agenta User Reservation zruší
(OP-04) a vytvoří novou žádost (OP-01), která projde schválením (OP-05). Změna jen poznámky
pravidlu nepodléhá.

Důvod: `CONFIRMED` u Agenta se schválením musí vzniknout rozhodnutím Admina. Kdyby úprava
přesunula potvrzenou Reservation na takového Agenta nebo jí u něj změnila interval, vznikl by
`CONFIRMED` interval, který Admin nikdy neposoudil.

## 3. Operace

Tělo každé chybové odpovědi je JSON `{error}`. Pokud odmítnutí plyne z doménového pravidla,
obsahuje navíc `code` (např. `AGENT_UNAVAILABLE`). Technické selhání (např. nedostupná
databáze) vrací `500` `{error: "Internal server error"}` a nikdy se nehlásí jako úspěch.

### OP-01 — Create Reservation

#### Cíl

User zarezervuje výpočetní čas AI Agenta jedním požadavkem. Systém požadavek okamžitě
zvaliduje; Reservation buď vznikne v konečném stavu, nebo nevznikne vůbec.

#### Spouštěč

Přihlášený User odešle Agenta, časový interval a volitelnou poznámku.

#### Rozhraní

- **Endpoint:** `POST /api/reservations`, tělo JSON `{agentId, startTime, endTime, note?}`.
  Prázdná poznámka znamená žádnou poznámku.
- **Úspěšná odpověď:** `201` `{id, agentId, status}`; `status` je `CONFIRMED`, *(v0.2)* u
  Agenta s `requiresApproval` `PENDING_APPROVAL`.

| HTTP | `code` | Kdy |
|---|---|---|
| `401` | — | User není přihlášen (nebo jeho účet mezitím zanikl) |
| `400` | — | neplatné JSON nebo tělo není objekt; chybí `agentId`, `startTime` nebo `endTime`; neplatný okamžik, *(v0.2.1)* okamžik bez offsetu nebo `startTime >= endTime` (`BR-01`); *(v0.2.1)* poznámka delší než 500 znaků |
| `400` | `START_IN_PAST` | *(v0.2.1)* `startTime <= currentTime` (`BR-06`) |
| `400` | `NOT_SLOT_ALIGNED` | *(v0.3)* interval mimo 15minutovou mřížku v UTC (`BR-07`) |
| `400` | `DURATION_EXCEEDED` | *(v0.3)* interval delší než 4 hodiny (`BR-07`) |
| `404` | — | Agent neexistuje nebo je neaktivní (`BR-05`); oba případy vrací stejnou odpověď |
| `409` | `AGENT_UNAVAILABLE` | interval překrývá `CONFIRMED` Reservation téhož Agenta (`BR-02`), včetně prohraného souběhu |
| `403` | `QUOTA_EXCEEDED` | User by překročil limit aktivních Reservation (`BR-04`) |

Související čtení (read model pro Usera):

- `GET /api/reservations/mine` vrací vlastní Reservation přihlášeného Usera (stav, interval,
  poznámka, Agent) seřazené podle `startTime`; bez přihlášení `401`. Před čtením zapíše
  `EXPIRED` jeho prošlým `PENDING_APPROVAL` (`REQ-12`).
- `GET /api/reservations` vrací globální přehled všech Reservation všech Userů (UC1, viz
  [4.5](#45-uc1--globální-přehled-reservation)): stav, interval a Agent, **bez identity
  Usera a bez poznámky**; nevyžaduje přihlášení. Před čtením zapíše `EXPIRED` prošlým
  `PENDING_APPROVAL`.

#### Požadavky

**REQ-01:** Pro existujícího aktivního Agenta a platný interval systém vytvoří Reservation
jen tehdy, když jsou splněna všechna pravidla potvrzení.

**REQ-02:** Úspěšně vytvořená Reservation se uloží přímo jako `CONFIRMED`. *(v0.2)* To platí
pro Agenta bez schvalování; u Agenta s `requiresApproval = true` se po stejných validacích
uloží jako `PENDING_APPROVAL` (viz OP-05) a Agenta neblokuje.

**REQ-03:** Pokud selže jakákoli validace nebo business rule, žádná Reservation nevznikne.

**REQ-04:** Systém Reservation nevytvoří, pokud by tím User překročil `BR-04`.

**REQ-13** *(v0.3, CR-08)*: Systém nevytvoří Reservation, jejíž interval porušuje `BR-07`;
takový požadavek se odmítne jako neplatný vstup a žádná Reservation nevznikne.

#### Předpoklady

- User je identifikován přihlášenou Session (`AR-01`); e-mail v těle požadavku jako důkaz
  identity neplatí.
- Agent existuje.
- Agent je aktivní.
- `startTime < endTime`.
- *(v0.2.1)* `currentTime < startTime`.
- *(v0.3)* Interval leží na 15minutové mřížce a trvá nejvýše 4 hodiny.
- User zůstane v limitu aktivních Reservation.
- Požadovaný interval nepřekrývá jinou `CONFIRMED` Reservation téhož Agenta.

#### Výsledný stav

- existuje právě jedna nová Reservation;
- `Reservation.state = CONFIRMED`, *(v0.2)* u Agenta se schvalováním `PENDING_APPROVAL`;
- Reservation patří přihlášenému Userovi a zvolenému Agentovi;
- vrácené ID Reservation je shodné s uloženým ID;
- `CONFIRMED` interval nyní Agenta blokuje; *(v0.2)* `PENDING_APPROVAL` ho neblokuje, ale
  počítá se do limitu Usera.

#### Změna stavu

- `[none] → CONFIRMED`;
- *(v0.2)* `[none] → PENDING_APPROVAL` (Agent s `requiresApproval = true`).

#### Pravidla

`AR-01`, `BR-01`, `BR-02`, `BR-04`, `BR-05`; *(v0.2.1)* `BR-06`; *(v0.3)* `BR-07`.

#### Hlavní scénář

1. Přihlášený User zadá Agenta, interval a případně poznámku.
2. Systém ověří přihlášení a povinné vstupy.
3. Systém ověří interval (`BR-01`), *(v0.2.1)* začátek v budoucnosti (`BR-06`) a *(v0.3)*
   zarovnání a délku (`BR-07`). Tyto kontroly nepotřebují databázi.
4. Systém ověří, že Agent existuje a je aktivní.
5. Systém ověří, že interval nepřekrývá žádnou `CONFIRMED` Reservation téhož Agenta.
6. Systém ověří limit aktivních Reservation Usera.
7. Systém uloží Reservation jako `CONFIRMED`, *(v0.2)* resp. `PENDING_APPROVAL`, pokud Agent
   vyžaduje schválení.
8. Systém vrátí identifikátor Reservation, identifikátor Agenta a stav.

Kroky 4 až 7 probíhají v jedné atomické transakci (OP-03, `REQ-07`).

#### Alternativní a chybové toky

V žádném z těchto případů Reservation nevznikne:

- User není přihlášen → odmítnuto (`401`);
- neplatné JSON nebo chybějící povinný údaj → odmítnuto (`400`);
- neplatný interval → odmítnuto (`400`);
- *(v0.2.1)* `startTime <= currentTime` (`BR-06`) → odmítnuto (`400 START_IN_PAST`);
- *(v0.2.1)* poznámka delší než 500 znaků → odmítnuto (`400`);
- *(v0.3)* interval mimo 15minutovou mřížku nebo delší než 4 hodiny (`BR-07`) → odmítnuto
  jako neplatný vstup (`400 NOT_SLOT_ALIGNED` / `DURATION_EXCEEDED`);
- neznámý nebo neaktivní Agent → odmítnuto (`404`);
- překrývající se `CONFIRMED` Reservation → odmítnuto (`409 AGENT_UNAVAILABLE`);
- překročen limit aktivních Reservation → odmítnuto (`403 QUOTA_EXCEEDED`);
- selhání uložení → systém nehlásí úspěch (`500`).

#### Verification examples

- aktivní Agent + volný `[10:00,11:00)` → vznikne jedna `CONFIRMED` Reservation; vrácené ID
  je shodné s uloženým;
- *(v0.2)* aktivní Agent se schvalováním + volný interval → vznikne `PENDING_APPROVAL`;
  OP-02 na tentýž interval stále vrací `AVAILABLE`;
- `startTime == endTime` → odmítnuto;
- *(v0.2.1)* `startTime` hodinu před `currentTime` → odmítnuto (`START_IN_PAST`);
- *(v0.2.1)* `startTime` bez offsetu (`2035-01-15T10:00:00`) → odmítnuto;
- *(v0.3)* `[10:00,14:00)` (přesně 4 hodiny) → vytvořeno;
- *(v0.3)* `[10:07,10:52)`, `[10:00:30,11:00)` nebo `[10:00,14:15)` → odmítnuto;
- neaktivní Agent → odmítnuto; neznámý Agent → odmítnuto;
- nepřihlášený User → odmítnuto, nic nevznikne;
- Agent má `CONFIRMED` `[10:00,11:00)`, požadavek na `[10:30,11:30)` → odmítnuto (`409`);
- Agent má `CONFIRMED` `[10:00,11:00)`, požadavek na `[11:00,12:00)` → vznikne `CONFIRMED`;
- User už má `N` aktivních Reservation → odmítnuto; do limitu se počítají `CONFIRMED` i
  *(v0.2)* `PENDING_APPROVAL`;
- dva souběžné požadavky na tentýž volný interval téhož Agenta → právě jeden uspěje (`201`),
  druhý je odmítnut (`409`).

#### Odůvodnění

Systém nemá žádný uložený mezistav. Validace i potvrzení proběhnou dřív, než se Reservation
commitne, takže nevzniká záznam, který by nikdo nepotvrdil. *(v0.2)* U Agentů se schvalováním
je čekání na rozhodnutí skutečný stav (`PENDING_APPROVAL`), protože Admin rozhoduje později.

Specifikace rozlišuje neznámého a neaktivního Agenta jen jako „odmítnuto“; implementace
v obou případech vrací stejné `404`, aby neprozrazovala, zda neaktivní Agent existuje.

Activity diagramy:
[03-activity-create-v01.mmd](../diagramy/chovani/mermaid/03-activity-create-v01.mmd),
[09-activity-create-v02.mmd](../diagramy/chovani/mermaid/09-activity-create-v02.mmd),
[17-activity-create-v03.mmd](../diagramy/chovani/mermaid/17-activity-create-v03.mmd).

### OP-02 — Check Availability

#### Cíl

User zjistí, zda je AI Agent (exkluzivní Resource) v požadovaném intervalu volný, tedy zda
ho neblokuje potvrzená Reservation.

#### Spouštěč

User požádá o dostupnost Agenta pro interval.

#### Rozhraní

- **Endpoint:** `GET /api/availability?agentId=…&startTime=…&endTime=…`; nevyžaduje
  přihlášení.
- **Úspěšná odpověď:** `200` `{agentId, availability}`, kde `availability` je `AVAILABLE`
  nebo `UNAVAILABLE`.

| HTTP | `code` | Kdy |
|---|---|---|
| `400` | — | chybí `agentId`, `startTime` nebo `endTime` |
| `400` | — | neplatný okamžik, okamžik bez offsetu nebo `startTime >= endTime` (`BR-01`) |
| `404` | — | Agent neexistuje |

Neaktivní Agent není chyba: odpověď je `200` s `UNAVAILABLE`. Dotaz neodmítá interval
v minulosti ani interval mimo mřížku — `BR-06` a `BR-07` platí jen pro Create. Výsledek
neobsahuje seznam konfliktních Reservation. Seznam
aktivních Agentů pro výběr vrací `GET /api/agents` (bez přihlášení, seřazeno podle názvu).

#### Požadavky

**REQ-05:** Pro platný interval systém označí aktivního Agenta jako `UNAVAILABLE`, pokud
interval překrývá jakoukoli `CONFIRMED` Reservation tohoto Agenta; jinak ho označí jako
`AVAILABLE`.

Neaktivní Agent je `UNAVAILABLE`.

Agenta blokují jen Reservation ve stavu `CONFIRMED`. *(v0.2)* `PENDING_APPROVAL` ho
neblokuje, stejně jako `CANCELLED`, `REJECTED` a `EXPIRED`.

#### Předpoklady

- Agent existuje.
- `startTime < endTime`.

#### Výsledný stav

- je vrácen výsledek dostupnosti;
- stav žádné Reservation se nezměnil.

#### Změna stavu

Žádná (read-only operace).

#### Pravidla

`BR-01`, `BR-02`, `BR-05`.

#### Hlavní scénář

1. User zadá Agenta a interval.
2. Systém ověří interval.
3. Systém ověří, že Agent existuje, a zjistí, zda je aktivní; neaktivní Agent → `UNAVAILABLE`.
4. Systém hledá překryv s `CONFIRMED` Reservation téhož Agenta (`BR-02`).
5. Systém vrátí `AVAILABLE` nebo `UNAVAILABLE`.

#### Alternativní a chybové toky

- chybějící údaj nebo neplatný interval → odmítnuto (`400`);
- neznámý Agent → odmítnuto (`404`);
- neaktivní Agent → `UNAVAILABLE`.

#### Verification examples

Existující `CONFIRMED`: `[10:00,11:00)`

- `[09:00,10:00)` → `AVAILABLE`
- `[10:30,11:30)` → `UNAVAILABLE`
- `[11:00,12:00)` → `AVAILABLE`

Další případy:

- Agent bez Reservation → `AVAILABLE`;
- *(v0.2)* Agent se schvalováním má jen `PENDING_APPROVAL` `[10:00,11:00)`, dotaz na stejný
  interval → `AVAILABLE`;
- Agent má jen `CANCELLED` `[10:00,11:00)`, dotaz na stejný interval → `AVAILABLE`;
- neaktivní Agent → `UNAVAILABLE`;
- `CONFIRMED` Reservation je zrušena (OP-04) → stejný dotaz vrací `AVAILABLE`;
- *(v0.2)* `PENDING_APPROVAL` je schválena (OP-05) → dotaz na její interval vrací
  `UNAVAILABLE`;
- `startTime == endTime` → odmítnuto; neznámý Agent → odmítnuto.

#### Odůvodnění

Oddělení dotazu na dostupnost od vytvoření dovoluje Userovi najít volné sloty předem.
Výsledek je jen snímek v čase a do pozdějšího Create nebo *(v0.2)* schválení se může změnit,
proto Create i OP-05 překryv kontrolují znovu. Activity diagram:
[04-activity-availability-v01.mmd](../diagramy/chovani/mermaid/04-activity-availability-v01.mmd).

### OP-03 — Confirm Reservation

#### Cíl

Systém atomicky přijme platný požadavek jako závaznou alokaci Agenta: Reservation je
`CONFIRMED` a Agent je v jejím intervalu blokován. U Agenta bez schvalování k tomu User ani
Admin nedělá žádný další krok.

#### Spouštěč

- OP-01 dospěje k závěrečnému rozhodnutí o commitu po validaci celého vstupu;
- *(v0.2)* u Agenta se schvalováním: Admin požádá o schválení `PENDING_APPROVAL` Reservation
  (OP-05).

#### Rozhraní

OP-03 nemá vlastní endpoint. Realizuje se uvnitř `POST /api/reservations` (OP-01) a *(v0.2)*
uvnitř `PATCH /api/reservations/{id}/decision` s rozhodnutím `APPROVE` (OP-05).

| HTTP | `code` | Kdy |
|---|---|---|
| `409` | `AGENT_UNAVAILABLE` | překrývající se `CONFIRMED` Reservation, i když vznikla souběžným požadavkem (Create i Approve) |
| `409` | `AGENT_INACTIVE` | *(v0.2)* při schválení je Agent neaktivní (Create v tom případě vrací `404`, viz OP-01) |

Ostatní chyby jsou chybami nadřazené operace (OP-01, OP-05).

#### Požadavky

**REQ-06:** Reservation se smí stát commitnutou (`CONFIRMED`) jen tehdy, když:

- Agent je aktivní;
- interval je platný;
- neexistuje překrývající se `CONFIRMED` Reservation téhož Agenta;
- User nepřekračuje `BR-04`.

**REQ-07:** Při souběžných konfliktních pokusech o vytvoření nebo potvrzení se nejvýše jedna
Reservation stane `CONFIRMED`.

#### Předpoklady

- požadavek Create určuje existujícího aktivního Agenta;
- `startTime < endTime`;
- interval nepřekrývá jinou `CONFIRMED` Reservation Agenta;
- User zůstává v limitu aktivních Reservation;
- *(v0.2)* u schválení navíc: Reservation je `PENDING_APPROVAL` a `currentTime < startTime`
  (podrobnosti v OP-05).

#### Výsledný stav

- právě jedna uložená Reservation je `CONFIRMED`;
- Reservation blokuje Agenta v celém svém intervalu (OP-02 pro něj vrací `UNAVAILABLE`);
- `BR-02` stále platí.

#### Změna stavu

- `[none] → CONFIRMED` jako závěrečný atomický krok OP-01;
- *(v0.2)* `PENDING_APPROVAL → CONFIRMED` jen přes úspěšnou OP-05.

Neexistuje samostatný stav potvrzení ani druhý požadavek Usera.

#### Pravidla

`BR-01`, `BR-02`, `BR-04`, `BR-05`.

#### Hlavní scénář

Agent bez schvalování:

1. OP-01 zvaliduje požadavek a doménová pravidla.
2. Systém atomicky uloží jednu Reservation jako `CONFIRMED`.
3. Táž odpověď OP-01 vrátí její identifikátor a stav.

*(v0.2)* Agent se schvalováním:

1. Admin požádá o schválení `PENDING_APPROVAL` Reservation (OP-05).
2. Systém ověří čas, aktivitu Agenta a znovu překryv.
3. Systém v jedné transakci změní stav na `CONFIRMED`.

#### Alternativní a chybové toky

- neaktivní Agent → Create odmítnut, nic nevznikne; *(v0.2)* schválení odmítnuto,
  Reservation zůstává `PENDING_APPROVAL`;
- existuje překryv → Create odmítnut, druhá Reservation nevznikne (`409`); *(v0.2)*
  schválení odmítnuto (`409`), Reservation zůstává `PENDING_APPROVAL`;
- neplatný interval → nic nevznikne;
- překročen limit Usera → nic nevznikne;
- souběžný konflikt → nejvýše jeden požadavek uspěje, druhý je odmítnut (`409`).

Odmítnuté potvrzení Reservation nikdy nezruší.

#### Verification examples

- platný Create + aktivní Agent + žádný překryv → `CONFIRMED`;
- Create s překryvem → odmítnuto, druhá Reservation nevznikne;
- Create na `[11:00,12:00)` při existující `CONFIRMED` `[10:00,11:00)` → `CONFIRMED`;
- dva souběžné konfliktní požadavky → nejvýše jedna `CONFIRMED` (statusy `201` a `409`);
- *(v0.2)* schválení `PENDING_APPROVAL` bez překryvu, před `startTime`, aktivní Agent →
  `CONFIRMED`, OP-02 pak vrací `UNAVAILABLE`;
- *(v0.2)* dvě překrývající se `PENDING_APPROVAL` schvalované souběžně → nejvýše jedna
  `CONFIRMED`, druhá dostane `409` a zůstává `PENDING_APPROVAL`;
- *(v0.2)* mezi vytvořením žádosti a schválením vznikla překrývající se `CONFIRMED` →
  schválení odmítnuto (`409`), Reservation zůstává `PENDING_APPROVAL`.

#### Odůvodnění

API provádí kontroly potvrzení hned při vytvoření, takže umělý uložený mezistav by
neodpovídal skutečnému přijatému chování. Potvrzení přesto zůstává výslovným rozhodnutím
o alokaci (viz [4.2](#42-sémantika-confirm)). Notifikace Usera po potvrzení není součástí
žádné baseline; Notification Service v systému neexistuje. Způsob zajištění souběhu je
architektonické rozhodnutí C03
([ADR-001](../architektura/adr-001-vlastnik-zivotniho-cyklu.md)); specifikace požaduje jen
výsledek podle `REQ-07`.

### OP-04 — Cancel Reservation

#### Cíl

Oprávněný User stáhne existující budoucí Reservation a uvolní interval Agenta. Reservation
se přestane počítat do limitu, ale záznam zůstává uložen — fyzicky se nemaže.

#### Spouštěč

Přihlášený User (vlastník Reservation nebo Admin) požádá o zrušení Reservation.

#### Rozhraní

- **Endpoint:** `PATCH /api/reservations/{id}/cancel`, bez těla.
- **Úspěšná odpověď:** `200` `{id, status: "CANCELLED"}`, i u opakovaného zrušení.

| HTTP | `code` | Kdy |
|---|---|---|
| `401` | — | User není přihlášen |
| `404` | — | Reservation neexistuje |
| `403` | `NOT_OWNER` | volající není vlastník ani Admin; kontroluje se před stavem, takže platí i pro už zrušenou Reservation |
| `409` | `AFTER_START` | `CONFIRMED` Reservation a `currentTime >= startTime` |
| `409` | — | *(v0.2)* `PENDING_APPROVAL` a `currentTime >= startTime`: Reservation se zapíše jako `EXPIRED`, tělo obsahuje `{error, id, status: "EXPIRED"}` |
| `409` | `INVALID_STATE` | *(v0.2)* Reservation je `REJECTED` nebo `EXPIRED` |

#### Požadavky

**REQ-08:** `CONFIRMED` Reservation může přejít do `CANCELLED`, když
`currentTime < startTime`.

*(v0.2)* Rozšíření: zrušit lze `CONFIRMED` i `PENDING_APPROVAL` Reservation, když
`currentTime < startTime`. Obě přejdou do `CANCELLED` a dál neovlivňují dostupnost ani limit
aktivních Reservation.

#### Předpoklady

- Reservation existuje.
- Aktér je přihlášen a je jejím vlastníkem, nebo Adminem.
- Reservation je `CONFIRMED`, *(v0.2)* `PENDING_APPROVAL`, nebo už `CANCELLED`
  (idempotentní případ).
- `currentTime < startTime` (striktně); `currentTime` jsou systémové hodiny serveru.

#### Výsledný stav

- `Reservation.state = CANCELLED`;
- záznam Reservation zůstává uložen;
- Reservation už neblokuje dostupnost Agenta;
- Reservation se nepočítá do limitu (`BR-04`);
- `CANCELLED` je koncový stav, zrušenou Reservation nelze obnovit.

#### Změna stavu

- `CONFIRMED → CANCELLED`;
- *(v0.2)* `PENDING_APPROVAL → CANCELLED`;
- opakované zrušení: `CANCELLED → CANCELLED` (bez další změny).

#### Pravidla

`AR-01`, `BR-02`, `BR-03`, `BR-04`.

#### Hlavní scénář

1. User požádá o zrušení.
2. Systém ověří Session.
3. Systém načte Reservation.
4. Systém ověří vlastnictví nebo oprávnění Admina.
5. Systém zkontroluje stav a časovou hranici.
6. Systém změní stav na `CANCELLED`.
7. Systém vrátí identifikátor a aktuální stav.

#### Alternativní a chybové toky

- User není přihlášen → odmítnuto (`401`);
- Reservation neexistuje → odmítnuto (`404`);
- neoprávněný User → odmítnuto (`403 NOT_OWNER`);
- už `CANCELLED` → idempotentní úspěch bez další změny stavu;
- `currentTime >= startTime` u `CONFIRMED` → odmítnuto (`409 AFTER_START`), stav beze změny;
- *(v0.2)* `currentTime >= startTime` u `PENDING_APPROVAL` → Reservation se zapíše jako
  `EXPIRED` a požadavek je odmítnut (`409`);
- *(v0.2)* `REJECTED` nebo `EXPIRED` → odmítnuto (`409 INVALID_STATE`), stav beze změny;
- *(v0.2)* souběh Cancel × Approve / Reject téže `PENDING_APPROVAL` Reservation → operace
  běží v transakcích a rozhodne ta, která se zapíše první. Pokud vyhraje Cancel nebo Reject,
  druhá operace vidí neplatný zdrojový stav a dostane `409 INVALID_STATE`. Pokud vyhraje
  Approve, následný Cancel vidí `CONFIRMED` a před `startTime` ji běžně zruší. Výsledný stav
  je vždy jen jeden.

#### Verification examples

- vlastník ruší budoucí `CONFIRMED` → `CANCELLED`; OP-02 na její interval pak vrací
  `AVAILABLE`, pokud ho neblokuje jiná `CONFIRMED`;
- *(v0.2)* vlastník ruší budoucí `PENDING_APPROVAL` → `CANCELLED`;
- Admin ruší cizí budoucí Reservation → `CANCELLED`;
- `CONFIRMED` přesně v `startTime` → odmítnuto;
- Reservation, která už začala nebo proběhla → odmítnuto;
- *(v0.2)* `PENDING_APPROVAL` se `startTime` v minulosti → `EXPIRED` a odmítnuto;
- už `CANCELLED` → úspěch bez další změny stavu;
- běžný User ruší cizí Reservation → odmítnuto;
- zrušení neexistující Reservation → odmítnuto;
- zrušení bez přihlášení → odmítnuto.

#### Odůvodnění

Zrušení uvolní slot a vrátí Userovi místo v limitu. Reservation se ruší jen změnou stavu,
aby zůstala historie (viz [4.4](#44-sémantika-cancel)). Striktní hranice
`currentTime < startTime` a čas serveru dělají podmínku jednoznačně ověřitelnou; rozdíl
hodin mezi klientem a serverem se neřeší, rozhoduje server. Activity diagramy:
[06-activity-cancel-v01.mmd](../diagramy/chovani/mermaid/06-activity-cancel-v01.mmd),
[11-activity-cancel-v02.mmd](../diagramy/chovani/mermaid/11-activity-cancel-v02.mmd).

### OP-05 — Approve / Reject Reservation *(v0.2)*

#### Cíl

Oprávněný Admin rozhodne o Reservation čekající na schválení, takže je buď commitnuta,
zamítnuta, nebo rozpoznána jako expirovaná.

#### Spouštěč

Oprávněný Admin požádá o schválení nebo zamítnutí `PENDING_APPROVAL` Reservation.

#### Rozhraní

- **Endpoint:** `PATCH /api/reservations/{id}/decision`, tělo JSON
  `{decision: "APPROVE" | "REJECT"}` (velikost písmen nerozhoduje).
- **Úspěšná odpověď:** `200` `{id, status}`, kde `status` je `CONFIRMED` nebo `REJECTED`.

| HTTP | `code` | Kdy |
|---|---|---|
| `401` | — | User není přihlášen |
| `403` | — | přihlášený User není Admin |
| `400` | — | neplatné JSON nebo chybí platné `decision` |
| `404` | — | Reservation neexistuje |
| `409` | `INVALID_STATE` | Reservation není `PENDING_APPROVAL` |
| `409` | — | `currentTime >= startTime`: Reservation se zapíše jako `EXPIRED` (pro `APPROVE` i `REJECT`), tělo obsahuje `{error, id, status: "EXPIRED"}` |
| `409` | `AGENT_INACTIVE` | schválení, ale Agent je neaktivní |
| `409` | `AGENT_UNAVAILABLE` | schválení, ale interval překrývá `CONFIRMED` Reservation (i souběžně vzniklou) |

#### Požadavky

**REQ-09:** Systém schválí `PENDING_APPROVAL` Reservation jen tehdy, když
`currentTime < startTime`, Agent je aktivní a její interval nepřekrývá jinou `CONFIRMED`
Reservation téhož Agenta.

**REQ-10:** Při souběžných operacích Create nebo Approve, které jsou v konfliktu podle
`BR-02`, se nejvýše jedna Reservation stane `CONFIRMED`.

**REQ-11:** Oprávněný Admin smí zamítnout neexpirovanou `PENDING_APPROVAL` Reservation;
Reservation přejde do `REJECTED`.

**REQ-12:** Při `currentTime >= startTime` se `PENDING_APPROVAL` Reservation považuje za
`EXPIRED`, nesmí být schválena a stav se uloží nejpozději při jejím příštím čtení nebo
rozhodnutí.

#### Předpoklady

- Reservation existuje;
- aktér má přihlášenou Session s rolí `ADMIN`;
- Reservation je na začátku rozhodnutí `PENDING_APPROVAL`.

#### Výsledný stav

Schválení:

- `Reservation.state = CONFIRMED`;
- Reservation blokuje svého Agenta v celém intervalu;
- `BR-02` stále platí.

Zamítnutí:

- `Reservation.state = REJECTED`;
- Reservation neblokuje Agenta a nepočítá se do `BR-04`.

#### Změna stavu

- schválení: `PENDING_APPROVAL → CONFIRMED`;
- zamítnutí: `PENDING_APPROVAL → REJECTED`;
- expirace: `PENDING_APPROVAL → EXPIRED`.

#### Pravidla

`BR-01`, `BR-02`, `BR-03`, `BR-04` a `BR-05`. `BR-04` se při schválení nepočítá znovu,
protože `PENDING_APPROVAL` se do limitu počítá už od vytvoření. *(v0.3)* `BR-06` a `BR-07`
se při schválení nevyhodnocují; `PENDING_APPROVAL` uložená před v0.3 lze schválit, i když
porušuje `BR-07`.

#### Hlavní scénář

1. Admin požádá o schválení `PENDING_APPROVAL` Reservation.
2. Systém ověří Session a roli Admina.
3. Systém jednou přečte `currentTime` a ověří `currentTime < startTime`.
4. Systém ověří, že Agent je aktivní.
5. Systém znovu zkontroluje překryv s `CONFIRMED` Reservation.
6. Systém atomicky změní Reservation na `CONFIRMED`.
7. Systém vrátí identifikátor a aktuální stav.

#### Alternativní a chybové toky

- neoprávněný aktér → odmítnuto (`401` / `403`), stav beze změny;
- neznámá Reservation → odmítnuto (`404`);
- neplatný zdrojový stav → odmítnuto (`409 INVALID_STATE`), stav beze změny;
- Admin zamítne před expirací → `REJECTED`;
- `currentTime >= startTime` → `EXPIRED`, schválení odmítnuto (`409`);
- neaktivní Agent → schválení odmítnuto (`409 AGENT_INACTIVE`); Reservation zůstává
  `PENDING_APPROVAL`, dokud není zamítnuta, zrušena nebo neexpiruje;
- během čekání vznikl překryv → schválení odmítnuto (`409 AGENT_UNAVAILABLE`); Reservation
  zůstává `PENDING_APPROVAL`;
- souběžný konflikt → nejvýše jedna konfliktní Reservation se stane `CONFIRMED`.

#### Verification examples

- čekající + aktivní Agent + žádný překryv + před začátkem → `CONFIRMED`;
- čekající + během čekání vznikl překryv → schválení odmítnuto, zůstává čekající;
- oprávněný Admin zamítne před začátkem → `REJECTED`;
- `currentTime == startTime` → `EXPIRED`, schválení odmítnuto;
- neoprávněný User zkusí schválit → odmítnuto, stav beze změny;
- dva konfliktní pokusy o schválení / vytvoření → nejvýše jedna `CONFIRMED`.

#### Odůvodnění

Schválení je oddělené od Confirm, protože jde o výslovné rozhodnutí Admina, které může
přijít později. Doménovou konzistenci přesto vynucuje systém v okamžiku rozhodnutí.
Předpoklady a neznámé: pro baseline v0.2 žádné; přijatá hranice expirace je `startTime`.
Activity diagram:
[10-activity-approve-v02.mmd](../diagramy/chovani/mermaid/10-activity-approve-v02.mmd).

### OP-06 — Edit Reservation *(v0.4, UC4)*

#### Cíl

Vlastník přizpůsobí svou budoucí potvrzenou Reservation změněnému plánu: přesune ji na
jiný interval nebo jiného Agenta, nebo upraví poznámku. Reservation zůstává tentýž záznam a
zůstává `CONFIRMED`.

#### Spouštěč

Přihlášený User zvolí „Upravit“ u své Reservation v „Moje rezervace“ a odešle nové hodnoty.

#### Rozhraní

- **Endpoint:** `PATCH /api/reservations/{id}`, tělo `{agentId, startTime, endTime, note?}`
  (cílový stav celé Reservation, stejný formát jako Create; prázdná nebo chybějící
  poznámka = bez poznámky).
- **Úspěšná odpověď:** `200` `{id, agentId, status: "CONFIRMED"}`.

| HTTP | `code` | Kdy |
|---|---|---|
| `401` | — | User není přihlášen |
| `400` | — | neplatné JSON tělo, chybí pole, `BR-01` (neplatný interval, chybí offset), poznámka > 500 znaků |
| `404` | — | Reservation neexistuje; při změně Agenta nebo intervalu cílový Agent neexistuje nebo není aktivní (`BR-05`) |
| `403` | `NOT_OWNER` | volající není vlastník; platí i pro Admina |
| `409` | `INVALID_STATE` | Reservation není `CONFIRMED` |
| `409` | `AFTER_START` | `currentTime >= startTime` upravované Reservation |
| `400` | `START_IN_PAST` | nový interval nezačíná v budoucnosti (`BR-06`) |
| `400` | `NOT_SLOT_ALIGNED`, `DURATION_EXCEEDED` | nový interval porušuje `BR-07` |
| `409` | `APPROVAL_REQUIRED` | cílový Agent vyžaduje schválení (`BR-08`) |
| `409` | `AGENT_UNAVAILABLE` | nový interval se překrývá s jinou `CONFIRMED` Reservation cílového Agenta (`BR-02`) |

#### Požadavky

**REQ-14:** Vlastník může upravit Agenta, interval a poznámku své `CONFIRMED`
Reservation, když `currentTime < startTime`. Úprava zachová identitu Reservation (stejné
`id`) i stav `CONFIRMED`. Nový interval a Agent musí splnit stejná pravidla jako Create
(`BR-01`, `BR-02`, `BR-05`, `BR-06`, `BR-07`) a navíc `BR-08`. Při kontrole `BR-02` se
upravovaná Reservation nepočítá, takže se může překrývat sama se sebou.

**REQ-15:** Odmítnutá úprava nezmění žádný atribut Reservation ani jiná data.

#### Předpoklady

- Reservation existuje a aktér je přihlášen jako její vlastník.
- Reservation je `CONFIRMED` a `currentTime < startTime`.

#### Výsledný stav

- stejný záznam Reservation má nové `agentId`, `startTime`, `endTime` a `note`;
- stav zůstává `CONFIRMED`;
- původní interval přestává blokovat původního Agenta, nový interval blokuje cílového Agenta;
- počet aktivních Reservation Usera se nemění, proto se `BR-04` znovu nepočítá.

#### Změna stavu

Žádná: `CONFIRMED → CONFIRMED`.

#### Pravidla

`AR-01`, `BR-01`, `BR-02`, `BR-05`, `BR-06`, `BR-07`, `BR-08`.

#### Hlavní scénář

1. User zvolí „Upravit“ a odešle nový Agent, interval a poznámku.
2. Systém ověří Session a vstup (`BR-01`, poznámka).
3. Systém v jedné transakci načte Reservation a ověří vlastníka, stav `CONFIRMED` a čas.
4. Pokud se Agent i interval nemění, uloží jen poznámku.
5. Jinak ověří `BR-06`, `BR-07`, aktivní cílový Agent (`BR-05`), `BR-08` a `BR-02` bez
   upravované Reservation.
6. Systém uloží změnu a vrátí `id`, Agenta a stav `CONFIRMED`.

#### Alternativní a chybové toky

- User není přihlášen → `401`;
- neplatný vstup → `400`, nic se nemění;
- cizí Reservation, i pro Admina → `403 NOT_OWNER`;
- Reservation `PENDING_APPROVAL`, `CANCELLED`, `REJECTED` nebo `EXPIRED` → `409 INVALID_STATE`;
- Reservation už začala → `409 AFTER_START`;
- nový interval porušuje `BR-06` nebo `BR-07` → `400` s kódem;
- cílový Agent neexistuje nebo není aktivní → `404`;
- cílový Agent vyžaduje schválení → `409 APPROVAL_REQUIRED`;
- překryv s jinou `CONFIRMED` → `409 AGENT_UNAVAILABLE`;
- souběžné úpravy nebo Create na stejný interval → serializované transakce, uspěje nejvýše
  jedna, druhá dostane `409 AGENT_UNAVAILABLE` (stejný mechanismus jako Create podle ADR-001;
  samostatným souběžným testem pro Edit neověřeno).

Každé odmítnutí ponechá Reservation beze změny (`REQ-15`).

#### Verification examples

- budoucí `CONFIRMED` 10:00–11:00 se posune na 10:30–11:30 (překryv jen sama se sebou) →
  `200`, stejné `id`, `CONFIRMED`;
- posun na interval, který se kryje s jinou `CONFIRMED` téhož Agenta → `409`; sousední
  interval `[end, …)` → `200`;
- přesun na jiného volného Agenta bez schválení → `200`;
- přesun na Agenta se schválením → `409 APPROVAL_REQUIRED`; změna jen poznámky u Reservation
  takového Agenta → `200`;
- změna jen poznámky u Reservation uložené před v0.3 mimo 15minutovou mřížku → `200`;
- nový interval 4 h 15 min, mimo mřížku, v minulosti nebo bez offsetu → `400`;
- cizí User nebo Admin → `403`; bez přihlášení → `401`;
- zrušená Reservation → `409 INVALID_STATE`; začatá Reservation → `409 AFTER_START`.

Automatické testy: TC-V04-01 … 04 ([verifikační plán](verifikacni-plan.md)).

#### Odůvodnění

UC4 byl v modelu od C02. V0.4 ho dokončuje tak, aby úprava nikdy neobešla pravidla platná
pro Create ani schválení. Admin cizí Reservation neupravuje, jen ji může zrušit (OP-04), protože
změna plánu je rozhodnutí vlastníka. Edit je jen pro `CONFIRMED`: `PENDING_APPROVAL` čeká na
rozhodnutí Admina nad konkrétním intervalem a změna by toto rozhodnutí zneplatnila.

### OP-07 — Agent administration *(v0.4, UC5)*

#### Cíl

Admin udržuje katalog Agentů: přidá nového Agenta, upraví jeho název a popis, deaktivuje ho
nebo znovu aktivuje a nastaví, zda Reservation u něj vyžadují schválení.

#### Spouštěč

Admin použije sekci „Správa agentů“ na `/admin`.

#### Rozhraní

- `GET /api/admin/agents`: všichni Agenti včetně neaktivních → `200`.
- `POST /api/admin/agents`: tělo `{name, description?, requiresApproval?}` → `201` nový Agent
  (aktivní, kapacita 1).
- `PATCH /api/admin/agents/{id}`: tělo s libovolnou podmnožinou
  `{name, description, isActive, requiresApproval}` → `200` upravený Agent.

| HTTP | Kdy |
|---|---|
| `401` | volající není přihlášen |
| `403` | volající není Admin |
| `400` | neplatné JSON tělo; název chybí (POST) nebo nemá 2–100 znaků; popis > 500 znaků; `isActive` nebo `requiresApproval` není boolean; `isActive` při vytvoření; PATCH bez jakékoli změny |
| `404` | Agent neexistuje (PATCH) |
| `409` | název už má jiný Agent |

#### Požadavky

**REQ-16:** Katalog Agentů smí měnit jen Admin. Odmítnutý požadavek nic nezmění.

**REQ-17:** Admin může vytvořit Agenta a upravit jeho název a popis. Název je po oříznutí
mezer unikátní a má 2–100 znaků, popis nejvýše 500 znaků (prázdný = bez popisu). Nový
Agent je aktivní a má kapacitu 1.

**REQ-18:** Admin může Agenta deaktivovat a znovu aktivovat a měnit `requiresApproval`.
Neaktivní Agent se nenabízí v `GET /api/agents`, Create i Edit na něj vrací `404` a
Availability vrací `UNAVAILABLE`. Existující Reservation zůstávají beze změny. Změna
`requiresApproval` platí pro nově vytvořené Reservation; existující `PENDING_APPROVAL` dál
čekají na rozhodnutí Admina.

#### Předpoklady

- Aktér je přihlášen s rolí Admin.

#### Výsledný stav

Agent je uložen s novými hodnotami. Reservation se nemění.

#### Změna stavu

Agent: `isActive true ↔ false`, `requiresApproval true ↔ false`. Stav Reservation se nemění.

#### Pravidla

`AR-01`, `BR-05` (důsledek deaktivace), `BR-02` (kapacita 1).

#### Hlavní scénář

1. Admin otevře „Správa agentů“; systém vrátí všechny Agenty.
2. Admin vytvoří Agenta nebo změní název, popis, aktivitu či `requiresApproval`.
3. Systém ověří roli a vstup a uloží změnu.
4. Systém vrátí uloženého Agenta.

#### Alternativní a chybové toky

- nepřihlášený nebo běžný User → `401` / `403`, nic se nezmění;
- neplatný vstup → `400`;
- duplicitní název → `409`;
- neznámý Agent → `404`.

#### Verification examples

- Admin vytvoří Agenta „Batch Runner“ → `201`, aktivní; je v `GET /api/agents`;
- druhý Agent se stejným názvem → `409`;
- přejmenování a vymazání popisu → `200`, popis `null`;
- deaktivace → Agent zmizí z `GET /api/agents`, Create vrací `404`, Availability
  `UNAVAILABLE`, jeho dřívější `CONFIRMED` Reservation zůstává;
- znovu aktivace se `requiresApproval = true` → nový Create vrací `PENDING_APPROVAL`;
- běžný User nebo nepřihlášený → `403` / `401`.

Automatické testy: TC-V04-05 … 07 ([verifikační plán](verifikacni-plan.md)).

#### Odůvodnění

UC5 byl v modelu od C02, ale do v0.3 se Agenti zakládali jen seedem. Agent se nemaže, jen
deaktivuje, aby zůstala historie Reservation. Zpětné přepočítání čekajících Reservation
při změně `requiresApproval` by byla nová operace nad Reservation, proto se nezavádí.

## 4. Sémantika a konzistence

### 4.1 Baseline v0.1

Přijatý model nemá žádný uložený mezistav Reservation. Požadavek Create:

1. zvaliduje vstup;
2. ověří aktivitu Agenta;
3. ověří sémantiku intervalu;
4. ověří překryv;
5. ověří limit Usera;
6. uloží Reservation přímo jako `CONFIRMED`.

Pokud kterýkoli krok selže, žádná Reservation nevznikne. (Pozdější baseline doplnily
`BR-06` a `BR-07` a ustálily pořadí kontrol, viz OP-01.)

### 4.2 Sémantika Confirm

Zadání vyžaduje, aby byl obchodní význam Confirm Reservation explicitní.

V tomto projektu Confirm není akce Usera, samostatný use case, API volání ani uložený
přechod ve v0.1. Je to commit rozhodnutí systému uvnitř Create.

Musí to být vysvětleno jednotně v:

- textové specifikaci (OP-03);
- use case modelu (namapováno do UC2, nekreslí se jako další cíl Usera,
  [use-case-model.md](use-case-model.md));
- state diagramu;
- activity diagramu Create;
- verification examples.

### 4.3 Baseline v0.2

Pokud je vyžadováno schválení, uložený čekající stav je `PENDING_APPROVAL`. Žádný jiný
mezistav Reservation se nezavádí.

Schválení je výslovné rozhodnutí Admina. Je možné jen při `currentTime < startTime`; od
`startTime` je čekající Reservation `EXPIRED`. Dostupnost blokují jen `CONFIRMED`
Reservation.

### 4.4 Sémantika Cancel

UC3 z původního týmového diagramu se vykládá jako zrušení, ne fyzické smazání. Reservation
přejde do `CANCELLED`, takže historie zůstane zachována.

### 4.5 UC1 — globální přehled Reservation

UC1 záměrně **není omezen na přihlášeného Usera**.

Běžný User vidí časové sloty všech Reservation v systému. UI je zobrazuje jako Gantt chart
seskupený podle AI Agenta.

Jde o read-only přehled, který Userovi nedává oprávnění měnit Reservation jiného Usera.

Graf ukazuje Agenta, interval a stav Reservation. Identitu vlastníka běžnému Userovi
záměrně nezobrazuje (`GET /api/reservations` ji ani nevrací, stejně jako poznámku).

## 5. Requirement acceptance review

### REQ-01 až REQ-04 — Create

- Význam: vytvoření zahrnuje okamžitou validaci a commit.
- Potřeba: popisuje současný jednokrokový tok rezervace.
- Pozorovatelný výsledek: existuje buď jedna `CONFIRMED` Reservation, nebo žádná.
- Proveditelnost: odpovídá současnému modelu persistence.
- Ověření: odpověď API a uložený záznam lze porovnat podle ID a hodnot.
- Stav/čas: záleží na hranicích intervalu a na aktuálních aktivních Reservation.
- Souběh: současné konfliktní Create nesmí uspět oba.
- Konzistence: Availability i kontroly potvrzení používají stejné pravidlo překryvu.
- Nejistota: nepředpokládá se žádný uložený mezistav.

### REQ-05 — Availability

- Význam: Agenta blokují jen `CONFIRMED` Reservation.
- Potřeba: User zjistí dostupnost dřív, než se pokusí o vytvoření.
- Pozorovatelný výsledek: `AVAILABLE` / `UNAVAILABLE`.
- Ověření: příklady na hranicích intervalu.
- Stav/čas: používá `[start,end)`.
- Souběh: výsledek je snímek a do pozdějšího Create se může změnit.
- Konzistence: používá `BR-02`.
- Nejistota: žádná.

### REQ-06 / REQ-07 — Confirm

- Význam: potvrzení je commit rozhodnutí uvnitř Create.
- Potřeba: odděluje obchodní význam alokace od pouhého přijetí vstupu.
- Pozorovatelný výsledek: úspěšný Create vytvoří `CONFIRMED`.
- Ověření: úspěšné vytvoření, odmítnutí konfliktu, souběžný případ.
- Stav/čas: závisí na stavu Agenta a na intervalu.
- Souběh: nejvýše jeden konfliktní požadavek je commitnut.
- Konzistence: používá stejná pravidla jako Create a Availability.
- Nejistota: ve v0.1 žádná.

### REQ-08 — Cancel

- Význam: zrušení mění stav, fyzicky nemaže historii.
- Potřeba: uvolní budoucí rezervovaný výpočetní čas a zachová záznam.
- Pozorovatelný výsledek: `CANCELLED`.
- Ověření: před začátkem uspěje; v okamžiku začátku a po něm selže.
- Stav/čas: závisí na `currentTime < startTime`.
- Souběh: výsledný stav musí zůstat konzistentní, i když zrušení soupeří s jinou operací.
- Konzistence: `CANCELLED` neblokuje dostupnost.
- Nejistota: žádná.

### REQ-09 / REQ-10 — Schválení a souběh *(v0.2)*

- Význam: schválení commitne alokaci až po stejných kontrolách dostupnosti a Agenta, jaké
  používá Create.
- Potřeba: rozhodnutí se může zdržet, takže se podmínky během čekání mohou změnit.
- Pozorovatelný výsledek: schválení vrátí `CONFIRMED`, nebo definované selhání bez porušení
  `BR-02`.
- Proveditelnost: konzistentní s `BR-01`, `BR-02`, `BR-04` a `BR-05`.
- Ověření: příklady úspěchu, překryvu vzniklého během čekání a souběžného konfliktu.
- Stav/čas: zdrojový stav musí být `PENDING_APPROVAL` a rozhodnutí musí přijít před
  `startTime`.
- Souběh: nejvýše jedna konfliktní alokace se stane `CONFIRMED`.
- Nejistota: žádná.

### REQ-11 / REQ-12 — Zamítnutí a expirace *(v0.2)*

- Význam: zamítnutí je rozhodnutí Admina; expirace je výsledek systému odvozený z času.
- Potřeba: čekající žádosti musí mít koncový výsledek, i když nejsou schváleny.
- Pozorovatelný výsledek: `REJECTED` před hranicí, `EXPIRED` v ní nebo po ní.
- Proveditelnost: oba koncové stavy uvolní limit Usera a nikdy neblokují dostupnost.
- Ověření: zamítnutí před začátkem a pokus o schválení přesně v `startTime`.
- Stav/čas: systémové hodiny aplikace se čtou jednou za rozhodnutí.
- Souběh: rozhodnutí musí atomicky vyhrát nad Cancel nebo jiným rozhodnutím; uloží se právě
  jeden koncový výsledek.
- Nejistota: žádná.

### REQ-13 — Granularita slotů *(v0.3, CR-08)*

- Význam: Create přijme jen intervaly na 15minutové mřížce v UTC, dlouhé nejvýše 4 hodiny.
- Potřeba: spravedlivé sdílení exkluzivního Agenta (`BR-04` omezuje počet, ne délku) a rozvrh
  bez nepoužitelných mezer.
- Pozorovatelný výsledek: `400` s doménovým kódem a žádná uložená Reservation.
- Proveditelnost: čistá kontrola požadovaného intervalu, bez přístupu do databáze.
- Ověření: zarovnaný interval / přesně 4 h přijat; nezarovnání v minutách, sekundách
  a milisekundách a 4 h 15 min odmítnuty; offset `+05:45` obsloužen; řádky z doby před v0.3
  lze dál schválit a zrušit (TC-CR08-01 … 07).
- Stav/čas: nezávisí na `currentTime`; vyhodnocuje se po `BR-06`.
- Souběh: žádný — vyhodnocuje se před transakcí.
- Nejistota: zda 4 hodiny vyhovují dlouhým dávkovým Agentům (otázka pro peer review; limity
  podle Agenta odloženy v CR-08, varianta D).

### REQ-14 / REQ-15 — Edit *(v0.4)*

- Význam: vlastník přesune nebo upraví budoucí `CONFIRMED` Reservation, nic jiného se nezmění.
- Potřeba: plán práce se mění a dosud šlo jen zrušit a vytvořit znovu (UC4).
- Pozorovatelný výsledek: stejné `id`, stav `CONFIRMED`, nové hodnoty; po odmítnutí beze změny.
- Ověření: HTTP status a `code` a přímé čtení Reservation z DB.
- Stav/čas: jen `CONFIRMED` a `currentTime < startTime`; nový interval podle `BR-06` a `BR-07`.
- Souběh: `BR-02` se ověřuje v transakci bez upravované Reservation.
- Konzistence: stejná pravidla jako Create; `BR-08` brání vzniku neschváleného `CONFIRMED`;
  `BR-04` se nemění, protože počet aktivních Reservation zůstává stejný.
- Nejistota: žádná; pořadí kontrol je v [detailním návrhu § 8](../architektura/detailni-navrh.md).

### REQ-16 až REQ-18 — Agent administration *(v0.4)*

- Význam: Admin spravuje katalog Agentů bez mazání.
- Potřeba: do v0.3 šlo Agenty měnit jen seedem nebo přímo v DB (UC5).
- Pozorovatelný výsledek: uložený Agent; deaktivovaný Agent se nenabízí a nelze ho rezervovat.
- Ověření: HTTP status a přímé čtení Agenta z DB; důsledky přes `GET /api/agents`, Create a Availability.
- Stav/čas: změna `requiresApproval` platí jen pro nové Create.
- Souběh: bez zvláštních požadavků; unikátnost názvu hlídá databáze.
- Konzistence: deaktivace používá existující `BR-05`; historické Reservation se nemění.
- Nejistota: žádná.

## 6. Historie změn baseline

### 6.1 v0.2 — schvalovací proces

Datum 2026-10-05, commit `b107a9d`. Delty existujících operací (OP-01 až OP-04) jsou
začleněny přímo v [kapitole 3](#3-operace) a označeny *(v0.2)*.

#### Změněná podmínka

Někteří AI Agenti vyžadují rozhodnutí oprávněného Admina, než se Reservation může stát
`CONFIRMED`. Agent proto získává vlastnost `requiresApproval`.

#### Přijatá politika expirace

Schválení je možné jen před začátkem rezervovaného intervalu. Pro `PENDING_APPROVAL`
Reservation platí:

- `currentTime < startTime` → Admin smí schválit nebo zamítnout;
- `currentTime >= startTime` → Reservation je `EXPIRED` a nelze ji schválit.

Zdrojem `currentTime` jsou systémové hodiny aplikace rezervací. Přechod do `EXPIRED` se musí
uplatnit nejpozději při příštím čtení nebo rozhodnutí, které se Reservation týká. Tím se
nevymýšlí libovolný timeout schválení.

#### Analýza dopadu před implementací

| Oblast | Přijatý dopad v baseline v0.2 |
|---|---|
| Create | Kontrolují se okamžitě stejná pravidla. Platný požadavek se stane `CONFIRMED`, pokud schválení není potřeba, jinak `PENDING_APPROVAL`. |
| Availability | Agenta blokuje jen `CONFIRMED`. `PENDING_APPROVAL` je viditelná, ale dostupnost neblokuje. |
| Confirm | U Agenta bez schvalování zůstává atomickým commitem uvnitř Create. U Agenta se schvalováním nastane jen úspěšnou OP-05. |
| Approve / Reject | Nový cíl Admina a operace OP-05. Dostupnost a aktivita Agenta se v okamžiku schválení kontrolují znovu. |
| Cancel | Budoucí `PENDING_APPROVAL` Reservation lze zrušit se stejnou časovou hranicí jako `CONFIRMED`. |
| Agent administration | UC5 získává možnost nastavit `requiresApproval`. |
| Stavový model | Přibývají `PENDING_APPROVAL`, `REJECTED` a `EXPIRED`. |
| Limit Usera | Do limitu se počítají `PENDING_APPROVAL` a budoucí `CONFIRMED` Reservation. |

#### Výslovně nedotčené části

- Sémantika intervalu `BR-01` zůstává `[startTime,endTime)`, protože schválení rezervovaný
  interval nemění.
- `BR-02` se nemění: commitnutými alokacemi jsou jen `CONFIRMED` Reservation.
- UC1 zůstává read-only Gantt přehledem všech Reservation.
- UC4 dál upravuje jen budoucí `CONFIRMED` Reservation; úprava žádosti o schválení se touto
  změnou nezavádí.
- UC6 zůstává obecným administrativním přehledem; samotné rozhodnutí je UC8 / OP-05.
- Pro `requiresApproval = false` je celé chování Create z v0.1 beze změny.

### 6.2 v0.2.1 — code review

Datum 2026-10-19, commit `6fd380f`. Změny vzešly z code review
([code-review-v0.2.1.md](../evidence/code-review-v0.2.1.md)) a jsou ve specifikaci označeny
*(v0.2.1)*:

- `BR-06`: Create vyžaduje `currentTime < startTime` (dřív byl interval v minulosti
  nespecifikovaný a nezamítaný);
- `BR-01`: okamžiky musí nést explicitní offset nebo `Z`;
- poznámka Reservation má nejvýše 500 znaků;
- registrace nikdy nepřevezme existující účet (`AR-01`).

### 6.3 v0.3 — CR-08 granularita slotů

Datum 2026-11-09, commit `92685a6`.

#### Změněná podmínka

CR-08 (C08) přidává pro Create `BR-07` a `REQ-13`. Zdroj, alternativy, analýza dopadu
a rozhodnutí: [řízená změna CR-08](../evidence/c08-rizena-zmena.md).

#### Delta pro existující operace

| Operace | Delta v0.3 |
|---|---|
| OP-01 Create | `BR-07` se kontroluje po `BR-01` a `BR-06`; porušení → odmítnuto jako neplatný vstup (`NOT_SLOT_ALIGNED` nebo `DURATION_EXCEEDED`), žádná Reservation nevznikne |
| OP-02 Check Availability | beze změny — read-only dotaz nad jakýmkoli intervalem podle `BR-01` |
| OP-03 Confirm | beze změny — commit krok uvnitř Create (nebo OP-05) |
| OP-04 Cancel | beze změny — uložený interval znovu nevaliduje |
| OP-05 Approve / Reject | beze změny — `PENDING_APPROVAL` uloženou před v0.3 lze schválit, i když porušuje `BR-07` |

#### Výslovně nedotčené části

- sémantika `BR-01` a `BR-02` (polootevřené intervaly, podmínka překryvu);
- stavový model: neplatný Create nikdy nevytvoří Reservation (`[none]` zůstává);
- `BR-04` a limit aktivních Reservation;
- uložená data a databázové schéma — žádná migrace;
- konfigurace — 15minutový slot a 4hodinové maximum jsou konstanty této baseline; jejich
  změna je nový change request.

#### Activity diagram — Create Reservation v0.3

```mermaid
flowchart TD
  A([User submits Agent, interval, note]) --> B{BR-01: valid instants with offset, start < end?}
  B -- no --> X1[400 invalid range — nothing stored]
  B -- yes --> C{BR-06: startTime > currentTime?}
  C -- no --> X2[400 START_IN_PAST — nothing stored]
  C -- yes --> D{BR-07: on 15-min grid and at most 4 h?}
  D -- not aligned --> X3[400 NOT_SLOT_ALIGNED — nothing stored]
  D -- too long --> X4[400 DURATION_EXCEEDED — nothing stored]
  D -- yes --> E{BR-05: Agent exists and active?}
  E -- no --> X5[404 — nothing stored]
  E -- yes --> F{BR-02: overlapping CONFIRMED?}
  F -- yes --> X6[409 AGENT_UNAVAILABLE — nothing stored]
  F -- no --> G{BR-04: below active limit?}
  G -- no --> X7[403 QUOTA_EXCEEDED — nothing stored]
  G -- yes --> H[(Create CONFIRMED or PENDING_APPROVAL)]
```

Zdroj: [`17-activity-create-v03.mmd`](../diagramy/chovani/mermaid/17-activity-create-v03.mmd).
Acceptance review `REQ-13` je v [kapitole 5](#req-13--granularita-slotů-v03-cr-08).

### 6.4 v0.4 — dokončení rozsahu UC4 a UC5

#### Změněná podmínka

Use case model obsahoval od C02 use cases UC4 (Editace rezervace) a UC5 (Admin správa
agentů), ale specifikace je nepopisovala a implementace chyběla. V0.4 je dokončuje jako
OP-06 a OP-07 a doplňuje do specifikace chování, které kód měl a specifikace ne.

#### Delta

| Oblast | Změna |
|---|---|
| Pravidla | nové `BR-08`; `AR-01` doplněno o login throttle, `GET /api/auth/me` a odhlášení |
| Operace | nové OP-06 a OP-07; OP-01 doplněno o `GET /api/reservations/mine` |
| Požadavky | nové `REQ-14` až `REQ-18` |
| Rozsah | nová kapitola [8. Mimo rozsah](#8-mimo-rozsah-out-of-scope) |

#### Výslovně nedotčené části

OP-01 až OP-05 a pravidla `BR-01` až `BR-07` se nemění. Cancel, Approve a Reject se chovají
stejně. Stavový model Reservation nemá nový stav ani přechod. Edit mění atributy
`CONFIRMED` Reservation, ne její stav.

Záznam implementace a verifikace: [v0.4 — dokončení rozsahu](../evidence/v0.4-dokonceni-rozsahu.md).

## 7. Architektonické drivery pro C03

Rozpracování driverů je v [architektuře](../architektura/architektura.md) a
v [ADR-001](../architektura/adr-001-vlastnik-zivotniho-cyklu.md).

### 7.1 Souběžná rozhodnutí o Reservation

Souběžné operace Create a Approve nesmí vytvořit překrývající se `CONFIRMED` Reservation
téhož Agenta.

### 7.2 Perzistentní schvalovací proces

`PENDING_APPROVAL` musí přežít restart aplikace, protože schválení může přijít později.

### 7.3 Časově závislá expirace

Systém musí jednotně uplatňovat hranici `currentTime >= startTime` a uložit `EXPIRED`
nejpozději při příštím čtení nebo rozhodnutí.

## 8. Mimo rozsah (out of scope)

| Oblast | Proč / jak je to dnes |
|---|---|
| Správa Userů a nastavení limitu `N` přes UI | Účty a role Userů nemají administrační rozhraní; limit je `User.maxReservations` (výchozí 3, Admin ze seedu 100) a mění se jen přímo v databázi. |
| Availability window Agenta | Okno dostupnosti je zmíněno v [rámci projektu C01](../ramec-projektu.md), do specifikace převzato nebylo; Agent je jen aktivní, nebo neaktivní (`BR-05`). |
| Kapacita Agenta > 1 | Agent je exkluzivní Resource (`BR-02`); kapacita je vždy 1 a sdílení jednoho intervalu více Reservation se nepodporuje. |
| Mazání Agenta | Agent se nemaže, jen deaktivuje, aby jeho historické Reservation zůstaly zachované a navázané. |

## 9. Schválení baseline

### Specification Baseline v0.1

Stav: [x] Schváleno týmem

Přijatá klíčová rozhodnutí:

- žádný uložený mezistav Reservation;
- Create validuje okamžitě a úspěšná Reservation se uloží přímo jako `CONFIRMED`;
- potvrzení je atomický business krok uvnitř Create.

Schválili:

- IND0040

Datum: 2026-09-21

Poznámka: datum baseline commitu `cf37879`.

### Specification Baseline v0.2

Stav: [x] Schváleno týmem

Přijatá klíčová rozhodnutí:

- Agent bez požadavku na schválení: úspěšný Create → `CONFIRMED`;
- Agent vyžadující schválení: úspěšný Create → `PENDING_APPROVAL`;
- Approve → `CONFIRMED`;
- Reject → `REJECTED`;
- expirace → `EXPIRED`.

Schválili:

- IND0040
- KOL0603

Datum: 2026-10-05

Poznámka: datum baseline commitu `b107a9d`.

### Specification Baseline v0.2.1 (code review 2026-10-19)

Stav: [x] Schváleno týmem

Přijatá klíčová rozhodnutí:

- `BR-06`: Create vyžaduje `currentTime < startTime`;
- `BR-01`: okamžiky musí nést explicitní offset nebo `Z`;
- poznámka Reservation je omezena na 500 znaků;
- registrace nikdy nepřevezme existující účet.

Schválili:

- IND0040

Datum: 2026-10-19

Poznámka: datum baseline commitu `6fd380f`.

### Specification Baseline v0.3 (CR-08, C08/C09)

Stav: [x] Schváleno týmem

Přijatá klíčová rozhodnutí:

- `BR-07`: nová Reservation leží na 15minutové mřížce v UTC a trvá nejvýše 4 hodiny;
- `REQ-13`: porušující Create se odmítne jako neplatný vstup (`400`), nic se neuloží;
- Reservation z doby před v0.3 Cancel ani Approve znovu nevalidují;
- Availability (OP-02) dál přijímá jakýkoli interval podle `BR-01`.

Schválili:

- KOL0603

Datum: 2026-12-04

Poznámka: Schválení sdělil IND0040 dne 2026-12-04 (KOL0603 přečetl a souhlasí). Schválení proběhlo až po merge
a release candidate (2026-11-16), tedy dodatečně. Peer review CR-08 (vyžádané od James
Indrák) je k 2026-12-04 stále **PENDING**.

### Specification Baseline v0.4 (UC4, UC5)

Stav: [x] Schváleno týmem

Přijatá klíčová rozhodnutí:

- OP-06: vlastník upravuje jen budoucí `CONFIRMED`, stejné `id`, nový interval podle pravidel Create;
- `BR-08`: úprava nesmí přesunout Reservation na Agenta se schválením;
- OP-07: katalog Agentů spravuje jen Admin, Agent se nemaže, kapacita 1;
- doplnění existujícího chování: login throttle, `GET /api/auth/me`, `GET /api/reservations/mine`.

Schválili:

- KOL0603

Datum: 2026-12-04

Poznámka: návrh připraven 2026-12-04 na větvi `final-submission`. Schválení sdělil IND0040 dne 2026-12-04 (KOL0603 přečetl a souhlasí). Schválení zahrnuje
návrhové rozhodnutí `BR-08`.
