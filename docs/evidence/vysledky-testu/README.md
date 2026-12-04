# Výsledky automatických testů (verze 0.4.0)

> **Cvičení:** C09/C10, finální odevzdání · **Platí pro:** commit `f912f7f` (tag `v0.4.0` obsahuje stejný kód) · **Stav:** záznam běhu 2026-12-04

Výstupy jednoho běhu `npm run verify` 2026-12-04 (dokončeno 08:02:19 UTC; Linux, Node v26.8.1,
izolovaná `verify.db`, `next start` na portu 3100). Běh skončil s výsledkem **verify PASS**
a exit code 0. Pipeline normálně zapisuje do neverzovaného adresáře `release/`; tyto soubory
jsou kopií, aby byl výsledek v odevzdání vidět bez spuštění. Jediná úprava kopie: absolutní
lokální cesta k repozitáři je nahrazena `<repo>`.

## 1. Souhrn

| Krok | Příkaz | Výsledek |
|---|---|---|
| lint | `npm run lint` | **PASS** |
| typecheck | `npm run typecheck` | **PASS** |
| unit testy (C05 + BR-07 + v0.4) | `npm run test:c05` | **PASS**, 32/32 |
| pravidla architektury | `npm run test:architecture` | **PASS** |
| čistá DB, migrace, seed | `db:deploy`, `db:seed` | **PASS** |
| produkční build a start | `npm run build`, `next start -p 3100` | **PASS** |
| C01 API persistence | `npm run test:api-persistence` | **PASS** |
| C02 chování OP-01–OP-05, autorizace, souběh, C04 měření | `npm run test:c02` | **PASS**, 34/34 |
| C08 regrese `BR-02` | `npm run test:c08` | **PASS**, TC-C08-01/02 |
| CR-08 `BR-07` | `npm run test:cr08` | **PASS**, TC-CR08-01 … 06 |
| v0.4 UC4 Edit, UC5 správa Agentů | `npm run test:v04` | **PASS**, TC-V04-01 … 07 |
| C10 provozní situace | `npm run trial:c10` | **PASS**, S1–S4 + log contract |

## 2. Soubory

| Soubor | Obsah |
|---|---|
| [verify.log](verify.log) | úplný výstup všech kroků, včetně jednotlivých testů a jejich verdiktů |
| [verify-results.json](verify-results.json) | strojově čitelný souhrn kroků (stav, exit code, doba) |
| [manifest.json](manifest.json) | manifest release candidate: verze, commit, `dirty: false`, tag, build ID a hash artefaktu |
| [c10-report.md](c10-report.md) | report provozních situací C10 S1–S4: očekávání, skutečnost, kontrola DB, výstup aplikace |

## 3. Jak výsledek zopakovat

```bash
git checkout v0.4.0
npm ci
npm run verify      # výstupy v release/
```

Stejný příkaz spouští CI (GitHub Actions) při každém push a PR.
