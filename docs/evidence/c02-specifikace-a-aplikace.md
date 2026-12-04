# C02 — Specifikace → běžící aplikace

> **Cvičení:** C02 · **Platí pro:** Specification Baseline v0.1 a v0.2 (commit `b107a9d`) · **Stav:** historický záznam

Záznam C02: přijatá baseline, předvedené operace, skutečně provedené příklady ověření,
nalezený nesoulad, dopad změny v0.2 a kontrolní seznam cvičení. Specifikace je v
[specifikace.md](../specifikace/specifikace.md), use case model v
[use-case-model.md](../specifikace/use-case-model.md), diagramy chování v
[indexu diagramů](../diagramy/README.md). Navazuje [C03 architektura](c03-architektura.md).

Dokument spojuje dva původní záznamy: podrobný záznam ověření z 2026-10-03
(`docs/evidence-and-evolution-c02.md`) a souhrn C02 doplněný při code review 2026-10-19
(sekce C02 v `docs/evidence-and-evolution.md`). Kde se liší, jsou uvedeny oba.

## 1. Přijatá baseline

**Souhrn (2026-10-19):** [Specification Baseline v0.1 a v0.2](../specifikace/specifikace.md).
Obě baseline jsou implementované a ověřené; formální schválení týmem se zaznamenává ve
specifikaci (§ Schválení baseline).

**Podrobný záznam (2026-10-03):**

- Baseline v0.1: implementována a ověřena; formální schválení týmem zůstává otevřené.
- Baseline v0.2: implementována a ověřena; formální schválení týmem zůstává otevřené.

> **Pozdější stav:** baseline v0.1 i v0.2 byly týmem schváleny (v0.1 IND0040, datum
> podle commitu `cf37879`; v0.2 IND0040 a KOL0603, datum podle commitu `b107a9d`), viz
> [specifikace § Schválení baseline](../specifikace/specifikace.md).

## 2. Předvedené základní operace

**Souhrn:** OP-01 Create (`POST /api/reservations`), OP-02 Check Availability
(`GET /api/availability`), OP-03 Confirm (atomický commit krok uvnitř Create, u Agentů
se schválením dokončen OP-05), OP-04 Cancel (`PATCH /api/reservations/{id}/cancel`),
OP-05 Approve / Reject (`PATCH /api/reservations/{id}/decision`, pouze Admin).

**Podrobně:**

- OP-01 Create vytvoří `CONFIRMED` nebo `PENDING_APPROVAL` podle `Agent.requiresApproval`.
- OP-02 Check Availability vrací `AVAILABLE` / `UNAVAILABLE` s polouzavřenými intervaly;
  blokují jen `CONFIRMED` Reservation.
- OP-03 Confirm je atomický commit krok uvnitř Create u Agentů bez schválení; u Agentů
  se schválením ho dokončí OP-05.
- OP-04 Cancel autorizuje vlastníka nebo Admina, hlídá hranici `startTime` a je
  idempotentní pro již zrušenou Reservation.
- OP-05 Approve / Reject autorizuje Admina a podle přijatých pravidel uloží `CONFIRMED`,
  `REJECTED` nebo `EXPIRED`.
- UC1 zobrazuje globální přehled Reservation seskupený podle Agenta bez identity
  vlastníka.
- Registrace a přihlášení vytváří serverové Session; Create, Cancel a OP-05 odvozují
  aktéra ze Session, ne z e-mailu zaslaného klientem.
- Schvalování a úplný administrativní seznam Reservation jsou na samostatné stránce
  `/admin` dostupné jen Adminovi.

## 3. Skutečně provedené příklady ověření

### 3.1 Běh 2026-10-03 (podrobný záznam)

Spuštěno 2026-10-03 proti běžící aplikaci příkazem:

`npm run test:c02`

Pozorovaný výsledek: `C02 verification PASSED`, všechny automatické případy prošly:

- registrace vytvořila Usera a přihlášenou Session;
- přihlášení s chybným heslem bylo odmítnuto;
- odhlášení zneplatnilo aktivní Session;
- anonymní Create a přístup běžného Usera k Admin API byly odmítnuty;
- přihlášený Admin měl k Admin API přístup;
- úspěšný okamžitý Create uložil `CONFIRMED`;
- nulový interval a neaktivní Agent byly odmítnuty;
- limit aktivních Reservation se uplatnil pro `CONFIRMED` i `PENDING_APPROVAL`;
- sousední polouzavřené intervaly byly dostupné, překrývající se nedostupné;
- dva souběžné konfliktní Create skončily jedním úspěchem a jedním konfliktem;
- budoucí `CONFIRMED` Reservation byla zrušena, neoprávněné zrušení bylo odmítnuto a
  opakované zrušení zůstalo idempotentní;
- zrušení v `startTime` nebo později bylo odmítnuto;
- Create u Agenta se schválením uložil `PENDING_APPROVAL` a neblokoval dostupnost;
- zrušení budoucí čekající Reservation vedlo na `CANCELLED`, zrušení na časové hranici
  uložilo `EXPIRED`;
- platné schválení vedlo na `CONFIRMED` a interval se poté stal nedostupným;
- neoprávněné schválení bylo odmítnuto beze změny čekajícího stavu;
- zamítnutí Adminem uložilo `REJECTED`;
- překryv a neaktivní Agent vzniklé před schválením byly znovu zkontrolovány a
  Reservation zůstala čekající;
- pokus o schválení v `startTime` nebo později uložil `EXPIRED`;
- dvě souběžná konfliktní schválení skončila jedním potvrzením a jedním konfliktem;
- globální přehled vrátil Reservation bez identity Usera a bez poznámek.

Prošly i podpůrné kontroly kvality:

- `npm run lint`;
- `npx tsc --noEmit`;
- `npm run build`.

### 3.2 Souhrn (2026-10-19)

`npm run test:c02` — pro každou operaci úspěšný i negativní/hraniční scénář, mj. nulový
interval, neaktivní Agent, limit `BR-04`, sousední polouzavřené intervaly, souběžné
konfliktní Create, zrušení přesně v `startTime`, konflikt vzniklý během čekání na
schválení, expirace na hranici `startTime` a souběžná konfliktní schválení. Poslední
běh 2026-10-19: **PASS 26/26**.

## 4. Nalezený nesoulad a způsob vyřešení

**Souhrn:** zadání předpokládá stav `DRAFT` a samostatné Confirm. Aplikace ani přijatý
model mezistav nemají; tým rozhodl, že Confirm je commit krok uvnitř Create
(`[none] → CONFIRMED`) a tuto sémantiku promítl do textu, use case modelu, stavového
diagramu i testů ([specifikace — consistency notes](../specifikace/specifikace.md)).
Opraven byl zdroj (specifikace), ne kód.

**Podrobný záznam (2026-10-03):** známé modelovací rozhodnutí už bylo vyřešeno —
přijatá specifikace používá okamžitou validaci a přímé vytvoření jako `CONFIRMED`;
potvrzení není v baseline v0.1 samostatnou akcí Usera. Po ověření nebyl nalezen žádný
další nesoulad.

## 5. Shrnutí dopadu změny

**Souhrn:** Agent s `requiresApproval` vytváří `PENDING_APPROVAL`, který neblokuje
dostupnost, ale počítá se do `BR-04`. Nová operace OP-05 a aktér Admin; nové koncové
stavy `REJECTED` a `EXPIRED` (`currentTime >= startTime`). Nezměněny: `BR-01`, `BR-02`,
OP-02 (blokuje jen `CONFIRMED`).

**Podrobný záznam:** Agenti se schválením zavádí `PENDING_APPROVAL` a chování
Admin / Approver. `PENDING_APPROVAL` neblokuje Resource. Při schválení se dostupnost
kontroluje znovu.

## 6. Zbývající předpoklad / neznámá

**Souhrn:** expirace se perzistuje líně (při dalším čtení nebo rozhodnutí), ne časovačem.
Vytvoření Reservation se `startTime` v minulosti bylo neošetřené; ve v0.2.1 ho řeší
`BR-06` (schváleno, viz [specifikace § Schválení baseline](../specifikace/specifikace.md)
a [code review v0.2.1](code-review-v0.2.1.md)).

**Podrobný záznam:** v přijatém modelu v0.2 nezůstává žádné nevyřešené chování.
Schválení vyprší, když `currentTime >= Reservation.startTime`.

## 7. Architektonické drivery přenesené do C03

- souběžné Create/Approve vs. `BR-02` (konzistence souběžných rozhodnutí);
- perzistentní čekající schválení přežívající request (asynchronní schvalování);
- jednotný vlastník časové hranice `startTime` (expirace závislá na čase).

## 8. Commit a tag aplikace

`b107a9d` (merge PR #9, baseline v0.2 + autentizace), tag `c02-baseline-v0.2`.

> **Pozdější stav (2026-12-04):** tag `c02-baseline-v0.2` v repozitáři původně
> neexistoval, přestože ho tento záznam uváděl. Byl vytvořen dodatečně 2026-12-04 na
> commitu `b107a9d`.

## 9. Kontrolní seznam

### 9.1 Specifikace

- [x] Baseline výslovně uvádí okamžitou validaci a přímé vytvoření `CONFIRMED`.
- [x] Všechny čtyři povinné operace mají textovou specifikaci.
- [x] Sdílená doménová pravidla jsou definována jednou.
- [x] Use case model vychází z existujícího týmového diagramu UC1–UC6.
- [x] State diagramy jsou připraveny pro v0.1 i v0.2.
- [x] Activity diagramy jsou připraveny.
- [x] Analýza dopadu změny (schvalovací proces) je připravena.
- [x] Změněné a nedotčené části baseline v0.2 jsou výslovně určeny.
- [x] Operace Approve / Reject je specifikována.
- [x] `REQ-09` až `REQ-12` prošly requirement acceptance review.
- [x] Hranice expirace schválení a zdroj času jsou definovány.
- [x] Architektonické drivery pro C03 jsou určeny.
- [x] Tým výslovně schválil baseline v0.1 — schváleno, viz [specifikace § Schválení baseline](../specifikace/specifikace.md).
- [x] Tým výslovně schválil baseline v0.2 — schváleno, viz [specifikace § Schválení baseline](../specifikace/specifikace.md).

### 9.2 Běžící aplikace / evidence

- [x] Aplikace předvádí Create Reservation.
- [x] Aplikace předvádí Check Availability.
- [x] Aplikace předvádí chování Confirm.
- [x] Aplikace předvádí Cancel Reservation.
- [x] Pro Create byl proveden pozitivní a negativní/hraniční příklad.
- [x] Pro Availability byl proveden pozitivní a negativní/hraniční příklad.
- [x] Pro chování Confirm byl proveden pozitivní a negativní/hraniční příklad.
- [x] Pro Cancel byl proveden pozitivní a negativní/hraniční příklad.
- [x] Běžící aplikace je aktualizována na baseline v0.2.
- [x] Změněné příklady v0.2 jsou skutečně provedeny.
- [x] Evidence obsahuje skutečně pozorované výsledky.
- [x] Create a Cancel odvozují Usera z přihlášené Session.
- [x] OP-05 a administrativní přehled Reservation vyžadují roli `ADMIN`.
- [x] Registrace, přihlášení a odhlášení jsou implementovány a ověřeny.
- [x] Admin operace jsou oddělené na `/admin`.
- [x] Commit/tag aplikace je zaznamenán (`b107a9d`, tag `c02-baseline-v0.2`).
