# C12 — Záznam provedené validace

> **Cvičení:** C12 · **Platí pro:** testovaná verze **nezaznamenána** · **Stav:** **NEÚPLNÝ ZÁZNAM**: chybí metoda, průběh, výsledky a rozhodnutí; doplní tým

Záznam jednoho skutečně provedeného validačního sezení. Plány, ze kterých má sezení
vycházet, jsou v [C11](c11-validacni-plany.md). Do tohoto záznamu se píše jen to, co se
opravdu stalo. Pole, která tým zatím nezaznamenal, zůstávají označená **NEZAZNAMENÁNO** a
nesmí se doplnit odhadem.

## 1. Co je doloženo

| Položka | Obsah | Zdroj |
|---|---|---|
| Datum sezení | 2026-12-03 | sdělení IND0040 (2026-12-04) |
| Účastník | P1, proxy uživatel mimo tým, blízká osoba člena týmu IND0040. Osobní údaje se nezaznamenávají | sdělení IND0040 |
| Vztah k plánům C11 | plány C11 byly sepsány až 2026-12-04, **po** sezení. Sezení proto neproběhlo podle protokolu C11 (karty, pravidla pomoci, readback `npm run validation:readback`) | časová posloupnost |

## 2. Metoda a validační otázka

| Položka | Obsah |
|---|---|
| Metoda (A / B / C / D) | **NEZAZNAMENÁNO** |
| Validační otázka | **NEZAZNAMENÁNO** |
| Odchylky od plánu C11 | sezení předcházelo plánu (§ 1); konkrétní postup **NEZAZNAMENÁN** |

## 3. Provedení

| Položka | Obsah |
|---|---|
| Datum | 2026-12-03 |
| Testovaná verze (commit / tag) | **NEZAZNAMENÁNO**. Kandidáti podle data: `main` `2826841` (PR #20) nebo pracovní kopie s v0.4, nelze rozhodnout |
| Prostředí a data | **NEZAZNAMENÁNO** (seed `dev.db`, nebo jiná data?) |
| Účastník a role | P1, proxy pro roli User (§ 1) |
| Podmínky (doba, pomoc, kdo moderoval) | **NEZAZNAMENÁNO** |

## 4. Výsledky

| Úloha / otázka / scénář / fáze | Pozorování | Co účastník tvrdil | Nezávislé ověření stavu | Výsledek |
|---|---|---|---|---|
| **NEZAZNAMENÁNO** | — | — | **NEOVĚŘENO**: readback ze sezení neexistuje | — |

## 5. Nálezy

Žádný nález není zaznamenán. Návrh změny UI se nezakládá na výsledku, který nebyl
zapsán. Pokud tým nějakou změnu chce, zdůvodní ji nálezem z doplněného záznamu (pozorování
→ dopad na uživatele → navržená změna) nebo jako samostatné rozhodnutí mimo C12.

## 6. Rozhodnutí

**NEROZHODNUTO.** Bez výsledků nelze rozhodnout o přijetí, změně ani dalším ověření.

## 7. Omezení

- Jeden proxy účastník s blízkým vztahem k členovi týmu. Hrozí zkreslení ze vstřícnosti
  (účastník nechce kritizovat) a ze sdílené znalosti projektu.
- Sezení neproběhlo podle předem připraveného protokolu C11, takže kritéria úspěchu nebyla
  stanovena předem.
- Testovaná verze není známa, takže výsledek nejde přiřadit ke konkrétní baseline.
- Bez nezávislého ověření stavu (readback) nelze odlišit tvrzení účastníka od skutečného
  stavu dat.

## 8. Jak záznam dokončit

1. Doplnit § 2–4 z poznámek ze sezení 2026-12-03. Co si nikdo nepamatuje přesně, ponechat
   **NEZAZNAMENÁNO**.
2. Lepší varianta: provést nové sezení přesně podle jedné metody z [C11](c11-validacni-plany.md)
   (doporučena metoda A, je nejkratší). Před sezením spustit `npm run validation:setup` a po
   každém „hotovo“ `npm run validation:readback`. Zapsat commit (`git rev-parse --short HEAD`).
   Nové sezení zapsat jako nový záznam § 1–7 a toto sezení ponechat jako předběžné.
3. Podle výsledku vyplnit § 5 a § 6 a aktualizovat release decision v
   [`SUBMISSION.md`](../../SUBMISSION.md).
