# Dokumentace — AI Agent Reservation System

> **Platí pro:** verze 0.4.0, Specification Baseline v0.4 · **Stav:** aktuální rozcestník

Dokumentace se dělí na tři vrstvy:

- **Aktuální stav produktu:** specifikace, architektura, diagramy.
- **Evidence cvičení:** historické záznamy C01–C12, každé cvičení v samostatném souboru.
- **Odevzdání:** [`SUBMISSION.md`](../SUBMISSION.md) v kořeni repozitáře je index pro hodnocení.

## 1. Struktura

```
docs/
├── README.md                     tento rozcestník
├── ramec-projektu.md             C01 rámec projektu a budoucí tlak
├── specifikace/
│   ├── specifikace.md            pravidla, operace OP-01–OP-07, historie baseline, schválení
│   ├── use-case-model.md         aktéři a use cases UC1–UC8
│   └── verifikacni-plan.md       případy ověření → automatické testy, pokrytí požadavků
├── architektura/
│   ├── architektura.md           C03 architektura (A–M) + vývoj po C03 (N)
│   ├── adr-001-vlastnik-zivotniho-cyklu.md
│   └── detailni-navrh.md         C05 detailní návrh
├── diagramy/
│   ├── README.md                 index všech diagramů
│   ├── chovani/                  use case, state a activity diagramy (Mermaid, DOT, SVG, PNG)
│   ├── architektura/             C03 diagramy (Mermaid .mmd)
│   └── obrazky/
└── evidence/                     záznamy cvičení C01–C12 a v0.4
    ├── vysledky-testu/           výstupy finálního npm run verify
    └── screenshoty/              snímky běžící aplikace
```

## 2. Aktuální stav produktu

| Dokument | Obsah |
|---|---|
| [Specifikace](specifikace/specifikace.md) | doména, pravidla `AR-01`, `BR-01`–`BR-08`, operace OP-01–OP-07, požadavky `REQ-01`–`REQ-18`, mimo rozsah, schválení baseline |
| [Use case model](specifikace/use-case-model.md) | aktéři, UC1–UC8, mapování na operace |
| [Verifikační plán](specifikace/verifikacni-plan.md) | pozitivní, negativní, hraniční a souběžné případy a jejich automatické testy |
| [Architektura](architektura/architektura.md) | modulární monolit, driver, pohledy, vlastnictví stavů, vývoj do v0.4 |
| [ADR-001](architektura/adr-001-vlastnik-zivotniho-cyklu.md) | `Reservation Service` je jediný vlastník životního cyklu Reservation |
| [Detailní návrh](architektura/detailni-navrh.md) | kontrakty policy a service, větve, odvozené testy, shoda návrhu s kódem |
| [Diagramy](diagramy/README.md) | všechny diagramy s náhledy a zdroji |

## 3. Evidence po cvičeních

| Cvičení | Záznam |
|---|---|
| C01 | [Rámec projektu](ramec-projektu.md), [spike a walking skeleton](evidence/c01-spike-a-walking-skeleton.md) |
| C02 | [Specifikace a aplikace](evidence/c02-specifikace-a-aplikace.md) |
| C03 | [Architektura (evidence)](evidence/c03-architektura.md) |
| C04 | [Kvalita a měření](evidence/c04-kvalita-a-mereni.md) |
| C05 | [Detailní návrh (evidence)](evidence/c05-detailni-navrh.md) |
| v0.2.1 | [Code review](evidence/code-review-v0.2.1.md) |
| C06 | [Přijaté hodnocení a vypořádání](evidence/c06-assessment.md), [naše hodnocení týmu TaksiRezervuj](evidence/c06-nase-hodnoceni.md) |
| C07/C08 (CP1) | [Technical review, rizika, status report](evidence/c07-c08-cp1.md); deck v [`presentation/`](../presentation/README.md) |
| C08 | [Řízená změna CR-08](evidence/c08-rizena-zmena.md) |
| C09 | [Integrace, CI a release](evidence/c09-integrace-a-release.md) |
| C10 | [Provozní situace a logy](evidence/c10-provoz-a-logy.md) |
| v0.4 | [Dokončení rozsahu (UC4, UC5)](evidence/v0.4-dokonceni-rozsahu.md), [výsledky testů](evidence/vysledky-testu/README.md), [screenshoty aplikace](evidence/screenshoty/README.md) |
| C11 | [Validační plány A–D](evidence/c11-validacni-plany.md) |
| C12 | [Záznam validace](evidence/c12-validace.md) |

## 4. Baseline a tagy

| Tag / commit | Co označuje |
|---|---|
| `c02-baseline-v0.2` → `b107a9d` | Specification v0.2 + aplikace C02 (tag doplněn 2026-12-04) |
| `c03-architecture` → `4669362` | C03 architektura (tag doplněn 2026-12-04) |
| `c05-detailed-design` | C05 detailní návrh |
| `c08-baseline` | před-změnová baseline CR-08 |
| `v0.3.0-rc.1` → `3c55a14` | C09 release candidate, Specification v0.3 (tag doplněn 2026-12-04) |
| `v0.4.0` | finální odevzdaná verze, Specification v0.4 |

## 5. Konvence

- Text je česky. Identifikátory (`BR-02`, OP-01, UC4, stavy, chybové kódy) a ustálené
  inženýrské pojmy (use case, baseline, commit, release, test case…) zůstávají anglicky.
- Doménové pojmy Reservation, Agent, User, Admin, Session se píší s velkým písmenem.
- Každý dokument začíná řádkem *Cvičení · Platí pro · Stav*. Historické záznamy se
  obsahově nemění, pozdější vývoj doplňuje poznámka **Pozdější stav**.
- Výsledky: **PASS**, **FAIL**, **NOT RUN**, **PENDING**. Co nebylo zaznamenáno, je tak
  označeno a nedoplňuje se odhadem.
