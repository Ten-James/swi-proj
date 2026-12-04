# C01 — Engineering spike a walking skeleton

> **Cvičení:** C01 · **Platí pro:** počáteční stav aplikace (2026-09-15 až 2026-09-21) · **Stav:** historický záznam

Záznam C01: engineering spike ověřující perzistenci Reservation a první funkční průchod
UI → API → SQLite (walking skeleton). Doménový a projektový rámec je v
[Rámci projektu](../ramec-projektu.md), navazující specifikace v
[C02 evidence](c02-specifikace-a-aplikace.md).

## 1. Engineering spike

| Položka | Obsah |
|---|---|
| Otázka / neznámá | Ověřit, zda dokážeme Reservation skutečně uložit do databáze pomocí Prisma a následně ji z databáze znovu načíst. |
| Postup | Spustili jsme aplikaci a databázi. Pomocí `POST /api/reservations` jsme vytvořili testovací rezervaci. Poté jsme ověřili její existenci a uložené hodnoty v databázi. |
| Pozorovaný výsledek | Rezervace byla úspěšně vytvořena a uložena do databáze. Po následném načtení obsahovala správný `userId`, `agentId`, `startTime`, `endTime` a `status`. |
| Rozhodnutí / co se na základě výsledku mění | Prisma a současnou databázi ponecháme jako persistence vrstvu reservation systému a použijeme ji také pro CP1 walking skeleton. |

## 2. Walking skeleton

První funkční průchod celou aplikací: UI (`src/app/page.tsx`) načte Agenty přes
`GET /api/agents` a formulářem odešle `POST /api/reservations`; Route Handler
`src/app/api/reservations/route.ts` v Prisma transakci uloží Reservation jako
`CONFIRMED` do SQLite (`prisma/schema.prisma`, migrace `20260915071546_init`, seed s
Agenty v `prisma/seed.ts`).

Opakovatelné ověření průchodu API → SQLite je skript
`scripts/api-persistence-spike.ts` (`npm run test:api-persistence`): vytvoří fixturu
Agenta přímo v DB, Reservation založí přes skutečné HTTP API (`POST /api/reservations`,
interval `[2030-01-01T10:00:00.000Z, 11:00:00.000Z)`), zkontroluje odpověď (`201`, `id`,
`agentId`, `status = CONFIRMED`) a stejnou Reservation pak načte přímo z databáze.
Stejný commit přidal první CI workflow (`.github/workflows/ci.yml`, job
`api-persistence-test`: `npm ci`, `prisma db push`, `npm run build`, `npm start`,
`npm run test:api-persistence`).

### 2.1 Commity

| Commit | Datum | Obsah |
|---|---|---|
| `8b6685f` „init next js“ | 2026-09-15 | Next.js aplikace, Prisma schéma a první migrace, seed, `GET /api/agents`, `POST /api/reservations`, UI `src/app/page.tsx` |
| `87927e8` | 2026-09-15 | merge PR #5 (`next-init`) |
| `d5f5636` „added evidence and evolution“ | 2026-09-15 | první verze záznamu spiku (`docs/evidence-and-evolution.md`) |
| `790511e` „added persistence test“ | 2026-09-15 | `scripts/api-persistence-spike.ts`, skript `test:api-persistence` v `package.json`, CI workflow |
| `bffb3a2` | 2026-09-21 | merge PR #6 (`evidence-and-evolution`) |

### 2.2 Neúspěšný pokus spiku (PR #7, nesloučen)

Commit `88a2092` „created spike fail“ (2026-09-21, rodič `bffb3a2`) leží jen na větvi
`spike_fail` a do `main` nebyl sloučen; PR #7 „created spike fail“ je podle GitHubu
stále otevřený. Commit v `src/app/api/reservations/route.ts` zakomentuje zápis
`tx.reservation.create` a místo něj vrátí pevný objekt (`id: 19`, `status: "CONFIRMED"`)
bez uložení do DB. API tedy hlásí úspěch, ale Reservation v databázi nevznikne — právě
tento případ má `npm run test:api-persistence` odhalit (Reservation vrácená API v DB
neexistuje). Záznam o skutečném běhu testu nad tímto commitem v repozitáři není.
