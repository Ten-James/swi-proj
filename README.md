# AI Agent Reservation System

Rezervace exkluzivního výpočetního času sdílených AI agentů (semestrální projekt SWI,
verze 0.4.0). Aplikace používá Next.js, Prisma a SQLite.

- Odevzdání a index všech výstupů C01–C12: [SUBMISSION.md](SUBMISSION.md)
- Dokumentace (rozcestník): [docs/README.md](docs/README.md)

## Požadavky

- Node.js 22 (`.nvmrc`, `engines` v `package.json`; CI používá stejnou verzi) a npm 10+;
- git; jiný software ani databázový server není potřeba (SQLite soubor);
- žádné tajné hodnoty: jediná konfigurace je `DATABASE_URL` (výchozí `file:./dev.db`).

## Spuštění

Linux / macOS (bash):

```bash
cp .env.example .env     # volitelné; výchozí DATABASE_URL je file:./dev.db
npm ci                   # přesně podle package-lock.json, spustí i prisma generate
npm run db:deploy
npm run db:seed
npm run dev
```

Windows (PowerShell):

```powershell
copy .env.example .env   # volitelné; výchozí DATABASE_URL je file:./dev.db
npm ci
npm run db:deploy
npm run db:seed
npm run dev
```

Aplikace je poté dostupná na `http://localhost:3000`. Seed vytvoří čtyři agenty,
z nichž dva vyžadují schválení, a demo administrátora:

- e-mail: `admin@agents.local`
- heslo: `Admin123!`

Běžný User si vytvoří účet na `/login`. Schvalování a úplný administrativní přehled
jsou po přihlášení Admina dostupné na `/admin`.

## Implementované operace

- `POST /api/reservations` — vytvoření Reservation jako `CONFIRMED` nebo
  `PENDING_APPROVAL`;
- `GET /api/availability` — ověření dostupnosti Agenta pro interval;
- `PATCH /api/reservations/{id}/cancel` — zrušení budoucí Reservation;
- `PATCH /api/reservations/{id}/decision` — Admin schválení nebo zamítnutí;
- `PATCH /api/reservations/{id}` — úprava budoucí `CONFIRMED` Reservation vlastníkem (v0.4, UC4);
- `GET /api/reservations` — globální přehled bez identity vlastníků;
- `GET /api/agents` — seznam aktivních Agentů;
- `GET/POST /api/admin/agents`, `PATCH /api/admin/agents/{id}` — správa Agentů Adminem (v0.4, UC5).

Mutace Reservation odvozují Usera nebo Admina z databázové Session uložené v
`HttpOnly` cookie. Registrační a přihlašovací endpointy jsou pod `/api/auth/*`;
uživatelské Reservation vrací `/api/reservations/mine` a Admin přehled
`/api/admin/reservations`.

## Ověření jedním příkazem (C09)

```bash
npm ci
npm run verify
```

`verify` spustí lint, typecheck, unit testy (`test:c05`), architektonické pravidlo,
smaže a znovu připraví izolovanou databázi `verify.db` (nikdy `dev.db`), sestaví
produkční build, spustí `next start` na portu 3100 a proti němu pustí všechny HTTP + DB
sady (`test:api-persistence`, `test:c02`, `test:c08`, `test:cr08`, `test:v04`) a
provozní scénáře C10 (`trial:c10`, vlastní server a databáze). Nakonec zapíše
manifest release candidate. Výstupy jsou v adresáři `release/` (`verify.log`,
`server.log`, `verify-results.json`, `manifest.json`), exit code je 0 jen při úspěchu
všech kroků. Stejný příkaz spouští CI při každém push/PR. Volitelné proměnné:
`VERIFY_DATABASE_URL` (výchozí `file:./verify.db`) a `VERIFY_PORT` (výchozí `3100`).

## Jednotlivé sady testů

Unit testy a kontrola architektury nepotřebují databázi ani běžící aplikaci:

```bash
npm run lint
npm run typecheck
npm run test:c05            # unit testy z C05 detailního návrhu + BR-07 + v0.4
npm run test:architecture   # vlastník zápisů Reservation a Agentů, transakce, withApiErrors
```

HTTP sady běží proti běžící aplikaci (`npm run build && npm start` nebo `npm run dev`)
na adrese `API_URL` (výchozí `http://localhost:3000`). Spouští se v jiném terminálu se
stejnou `DATABASE_URL` jako server, protože výsledek ověřují i přímým čtením DB:

```bash
npm run test:api-persistence  # C01 walking skeleton
npm run test:c02              # OP-01–OP-05, autorizace, souběh, měření C04
npm run test:c08              # TC-C08-01/02 (regrese BR-02)
npm run test:cr08             # TC-CR08-01 … 06 (BR-07)
npm run test:v04              # TC-V04-01 … 07 (UC4 Edit, UC5 správa agentů)
npm run build && npm run trial:c10   # C10: úspěch, kolize, výpadek DB, restart (vlastní c10.db, port 3200)
```

Sady po sobě uklízejí testovací data. Výstupy `trial:c10` jsou v
`release/c10/<kolo>/report.md`.

## Validace (C11/C12)

```bash
npm run validation:setup      # izolovaná validation.db s účastníkem P1 a daty 14. 1. 2027
npm run validation:readback   # read-only výpis stavu jako nezávislý oracle
```

Postup, karty pro účastníka a formuláře jsou v
[docs/evidence/c11-validacni-plany.md](docs/evidence/c11-validacni-plany.md).

## Provozní logy (C10)

Aplikace zapisuje na stdout/stderr jen tyto JSON události (`src/lib/ops-log.ts`):
`app_start` (verze, pid, DB soubor), `app_stop` (exit code) a `technical_failure`
(operace, typ a kód chyby, volání DB, výsledek). Úspěšné operace a doménová zamítnutí
se nelogují; osobní údaje, hesla, tokeny ani texty chyb datové vrstvy se nezapisují.
Záznam a závěry: [docs/evidence/c10-provoz-a-logy.md](docs/evidence/c10-provoz-a-logy.md).
