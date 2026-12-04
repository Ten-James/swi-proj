# ADR-001 — Kde se vlastní autoritativní rozhodnutí o životním cyklu Reservation?

> **Cvičení:** C03 · **Platí pro:** architektura od tagu `c03-architecture` (`4669362`), stav k v0.4 na konci dokumentu · **Stav:** aktuální

Architektonické rozhodnutí C03 o jediném vlastníkovi životního cyklu Reservation. Kontext,
porovnání alternativ a ověření jsou v [architektuře C03](architektura.md), vývoj po C03 v
sekci [N](architektura.md#n-vývoj-architektury-po-c03-stav-v04).

**Stav rozhodnutí:** přijato pro baseline C03

**Datum:** 2026-10-05

## Kontext

Baseline v0.2 umožňuje okamžité potvrzení i odložené schválení Adminem. Create a Approve
mohou běžet souběžně, přičemž BR-02 vyžaduje, aby se dvě překrývající se Reservation
jednoho Agenta nikdy obě nestaly `CONFIRMED`.

Implementace AS-IS měla rozhodnutí o životním cyklu a zápisy přes Prisma v několika HTTP
Route Handlerech. Transportní vrstva se tak stala spoluvlastníkem stejného invariantu a
chování expirace bylo zduplikované napříč dotazovými routami.

## Drivery

- BR-02 a REQ-07/REQ-10: zachovat invariant exkluzivního Agenta při souběhu.
- REQ-09 až REQ-12: stav odloženého schválení musí přetrvat a později se znovu ověřit.
- Hranice expirace `currentTime >= startTime` se musí aplikovat konzistentně.
- AR-01: autentizace a autorizace Admina musí zůstat mimo doménová rozhodnutí.
- Projekt dnes používá jeden proces Next.js a SQLite; provozní složitost musí zůstat
  úměrná projektu.

## Alternativa A — Reservation Service v současné nasaditelné jednotce

HTTP adaptery autentizují aktéry, validují transportní vstup a volají jeden
`Reservation Service`. Service vlastní všechny přechody životního cyklu Reservation,
pravidla dostupnosti a hranice transakcí. Prisma/SQLite zůstává adapterem persistence ve
stejném procesu.

## Alternativa B — samostatný Reservation Decision Service

Aplikace Next.js přeposílá příkazy Create, Cancel a Approve samostatně nasazené službě.
Ta vlastní životní cyklus i vlastní hranici databáze.

## Rozhodnutí

Volíme alternativu A: modulární monolit s jedním `Reservation Service` uvnitř procesu.

## Odůvodnění

Jediného vlastníka životního cyklu zajistí obě alternativy. Alternativa A zachovává
atomickou transakci SQLite, kterou používají ověřené scénáře souběhu, nepřidává žádný
režim síťového selhání a je přímo testovatelná v existující aplikaci. Alternativa B by
vyžadovala samostatně vlastněnou databázi nebo protokol distribuované konzistence; při
současné zátěži a nasazení tento náklad nepodporuje žádný driver.

## Přijaté negativní důsledky

- Propustnost Reservation a nasazení škálují s celým procesem Next.js.
- Service dnes závisí na Prisma adapteru persistence, ne na implementaci repository
  nezávislé na databázi.
- Dlouho běžící procesy na pozadí by stále sdílely nasaditelnou jednotku webu.
- SQLite zůstává hranicí persistence na jednom uzlu.

## Kdy rozhodnutí přehodnotit

- rozhodování o Reservation vyžaduje nezávislé škálování nebo nasazení;
- zpracování schválení se stane řízené událostmi nebo musí pokračovat bez webového procesu;
- současný runtime s jedním procesem a SQLite nahradí více instancí aplikace nebo
  distribuovaná databáze;
- externí integrace přinese retry nebo izolaci selhání, kterou nelze bezpečně zvládnout
  uvnitř současné nasaditelné jednotky.

## Stav k v0.4

- Rozhodnutí platí. Runtime je stále jeden proces Next.js / Node.js s jedním souborem
  SQLite.
- Nové operace nad Reservation vlastní stejný Reservation Service: úprava budoucí
  `CONFIRMED` Reservation (UC4, OP-06) je `editReservation` v
  `src/lib/reservation-service.ts` a pravidla úpravy (`planEdit`, `BR-08`
  `assertEditNeedsNoApproval`) jsou v čisté policy `src/lib/reservation-policy.ts`.
- Katalog Agentů (UC5, OP-07) má podle stejného principu vlastního jediného zapisovatele,
  `Agent Service` v `src/lib/agent-service.ts`. Oba vlastníky zápisů hlídá
  `npm run test:architecture` (`scripts/architecture-check.ts`).
- Podmínky přehodnocení jsou beze změny; C04 je převzalo jako trigger pro jiné varianty
  souběhu, viz [c04-kvalita-a-mereni.md](../evidence/c04-kvalita-a-mereni.md#6-engineering-decision).
