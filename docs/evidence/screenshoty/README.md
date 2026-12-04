# Screenshoty běžící aplikace (verze 0.4.0)

> **Cvičení:** finální odevzdání (doplněk k C02, v0.4 a C12) · **Platí pro:** commit `f912f7f` (kód shodný s tagem `v0.4.0`) · **Stav:** pořízeno 2026-12-04

Skutečná aplikace v produkčním buildu (`next build` + `next start`) nad samostatnou databází
připravenou `VALIDATION_DATABASE_URL=file:./screenshots.db npm run validation:setup`. Data:
4 Agenti ze seedu, účastník P1 (`p1@validace.local`) s `CONFIRMED` Vision Analyst 14. 1. 2027
13:00–14:00 a cizí `CONFIRMED` Claude Sonnet 5 9:00–10:00. Snímky pořídil headless Chrome
(`playwright-core`), který procházel UI krok za krokem jako uživatel. Okno 1440 × 900,
časové pásmo Europe/Prague, snímky 13 a 14 na telefonu a v tmavém režimu.

| Snímek | Co ukazuje | Vazba |
|---|---|---|
| [01-prehled-verejny.png](01-prehled-verejny.png) | veřejný přehled bez přihlášení: Agenti a Gantt bez identity vlastníků | UC1, OP-01 přehled |
| [02-prihlaseni.png](02-prihlaseni.png) | přihlášení / registrace | `AR-01` |
| [03-user-prehled.png](03-user-prehled.png) | přihlášený User: formulář Nová rezervace a Moje rezervace | UC2, UC3 |
| [04-overeni-dostupnosti.png](04-overeni-dostupnosti.png) | Sonnet 14. 1. 2027 10:00–12:00 → „Dostupnost: volná“ | OP-02, UC7 |
| [05-vytvoreno-confirmed.png](05-vytvoreno-confirmed.png) | rezervace vytvořena rovnou jako `CONFIRMED` | OP-01, OP-03 |
| [06-kolize-odmitnuta.png](06-kolize-odmitnuta.png) | 9:30–10:30 se kryje s cizí `CONFIRMED` → chyba, nic se neuložilo (Moje rezervace = 2) | `BR-02` |
| [07-pending-approval.png](07-pending-approval.png) | Claude Opus 5 → `PENDING_APPROVAL`, Agenta neblokuje | v0.2, OP-01 |
| [08-editace-formular.png](08-editace-formular.png) | úprava vlastní `CONFIRMED` na 14:00–15:00 | OP-06, UC4 |
| [09-editace-ulozena.png](09-editace-ulozena.png) | „Rezervace byla upravena a zůstává potvrzená.“ | OP-06, `REQ-14` |
| [10-admin-cekajici.png](10-admin-cekajici.png) | Admin vidí čekající rezervaci | OP-05, UC6, UC8 |
| [11-admin-schvaleno.png](11-admin-schvaleno.png) | schváleno → `CONFIRMED` | OP-05 |
| [12-sprava-agentu.png](12-sprava-agentu.png) | Admin přidal Agenta „Batch Runner“ | OP-07, UC5 |
| [13-known-issue-mobil.png](13-known-issue-mobil.png) | telefon 390 px: Gantt má pevnou šířku a je oříznutý / posouvá se do strany | C12 F1, known issue |
| [14-known-issue-tmavy-rezim.png](14-known-issue-tmavy-rezim.png) | tmavý režim podle systému | C12 F2, known issue |

Poznámky k tomu, co je na snímcích vidět:

- Datumová pole jsou ve formátu `mm/dd/yyyy` podle jazyka headless prohlížeče, ne aplikace.
- Hláška o kolizi (06) je anglický text chyby z API („Agent is not free in the requested time
  window“). Štítek „Dostupnost: volná“ vpravo dole zůstal z předchozího ověření jiného
  intervalu, protože UI ho po změně formuláře nemaže.
- Odmítnutí nezarovnaného času (`BR-07`) na snímku není: odeslání zablokuje už prohlížeč,
  protože pole mají krok 15 minut. Serverovou kontrolu dokládají testy TC-CR08 ve
  [výsledcích testů](../vysledky-testu/README.md).
