# C12 — Záznam provedené validace

> **Cvičení:** C12 · **Platí pro:** verze 0.4.0, commit `c47c496` (kód shodný s tagem `v0.4.0`; pozdější commity mění jen dokumentaci) · **Stav:** provedeno 2026-12-04, rozhodnuto (§ 6)

Záznam skutečně provedeného validačního sezení. Plány jsou v [C11](c11-validacni-plany.md).
Zapisuje se jen to, co se stalo. Pozorování účastníka jsou zapsaná podle sdělení
IND0040, ne doslovně. Technický stav ověřuje read-only výpis databáze (readback).

## 1. Přehled sezení

| Sezení | Datum | Stav záznamu |
|---|---|---|
| S0, předběžné | 2026-12-03 | proběhlo před sepsáním plánů C11. Metoda, verze ani výsledky nejsou zaznamenány, takže se nevyhodnocuje (§ 7) |
| **S1** | **2026-12-04** | **zaznamenáno, vyhodnoceno v § 2–6** |

## 2. Metoda a validační otázka (S1)

| Položka | Obsah |
|---|---|
| Plánovaná metoda | A — pozorované uživatelské úlohy, karta A (A1: zajistit Claude Sonnet 5 14. 1. 2027 10:00–12:00; A2: posunout „Týdenní report“ na 14:00–15:00) |
| Skutečný průběh | **odchylka od plánu:** účastník úlohy A1/A2 neprovedl. Aplikaci si volně prohlédl, i na telefonu a v tmavém režimu, a přihlásil se účtem Admina, ne připraveným účtem P1 (§ 4). Ve skutečnosti tedy proběhlo volné prohlížení s ústní zpětnou vazbou, nejblíže metodě B bez strukturovaných otázek |
| Validační otázka, na kterou lze odpovědět | Je vzhled a použitelnost UI přijatelná pro člověka, který aplikaci nezná, na zařízení a v režimu, které běžně používá? |
| Na co odpovědět nelze | zda uživatel dokáže zajistit a upravit rezervaci (A1/A2 neproběhly) |

## 3. Provedení

| Položka | Obsah |
|---|---|
| Datum a čas | 2026-12-04, aplikace připravena 07:50:47 UTC (`app_start`), readback 07:54:26 UTC |
| Testovaná verze | commit `c47c496` (verze 0.4.0; kód shodný s tagem `v0.4.0`), čistý pracovní strom; produkční build (`next build` + `next start`) |
| Prostředí | Linux, Node v26.8.1 (podle `app_start`), port 3000, dostupné i v lokální síti |
| Data | `npm run validation:setup` těsně před sezením: izolovaná `validation.db`, 4 Agenti ze seedu, účastník P1, fixture 14. 1. 2027 |
| Účastník a role | P1, proxy pro roli User. Stejná blízká osoba člena týmu IND0040 jako v S0, takže aplikaci už jednou viděl. Osobní údaje se nezaznamenávají |
| Zařízení | mobilní telefon (podle sdělení), tmavý režim systému. Model a prohlížeč nezaznamenány |
| Moderace a pomoc | moderoval IND0040. Úroveň pomoci (H0–H3) nezaznamenána |

## 4. Výsledky

| Úloha / oblast | Pozorování / výrok (podle sdělení) | Nezávislé ověření stavu | Výsledek |
|---|---|---|---|
| A1 zajistit Sonnet 10:00–12:00 | neprovedena | readback 07:54:26 UTC: žádná nová Reservation; existují jen 2 Reservation z fixture | **NOT RUN** |
| A2 posunout „Týdenní report“ | neprovedena | readback: Vision Analyst 13:00–14:00 `CONFIRMED`, `updated` = čas vytvoření fixture, tedy beze změny | **NOT RUN** |
| Přihlášení | — | tabulka `Session` (read-only): jediná Session vytvořená 07:53:29 UTC pro `admin@agents.local`. Účet P1 nepoužit, nový účet nevznikl | Admin účet je uvedený v README a seedu. Proč ho účastník použil, není zaznamenáno |
| Zobrazení na telefonu | účastníkovi vadilo, jak aplikace vypadá na telefonu | konkrétní obrazovka ani problém nezaznamenány | zjištění F1 |
| Tmavý režim | kontrast v tmavém režimu nebyl příjemný | konkrétní prvky nezaznamenány | zjištění F2 |
| Celkový vzhled | vizuál je velmi jednoduchý | — | zjištění F3 |

## 5. Nálezy

| ID | Pozorování | Dopad na uživatele | Možná technická příčina (statická kontrola kódu, neověřeno na zařízení) | Závažnost |
|---|---|---|---|---|
| F1 | nepříjemné zobrazení na telefonu | cílový User může chtít zkontrolovat nebo zrušit rezervaci z telefonu. Když se UI špatně čte, roste riziko chyby nebo opuštění | přehled (Gantt) má pevnou minimální šířku `min-w-[760px]` a na úzkém displeji se posouvá vodorovně (`src/app/reservation-app.tsx:316`). Rozložení je navržené od šířky `sm`/`lg` a mobil nebyl cílem žádného požadavku | střední |
| F2 | nepříjemný kontrast v tmavém režimu | čitelnost stavů a textu, únava očí | tmavý režim se zapíná automaticky podle systému (`prefers-color-scheme`, `src/app/globals.css:25`). Barvy pruhů Gantt (`.bar-*`) jsou pevné, nezávislé na režimu. Primární tlačítko je světlé na téměř černém pozadí | nízká–střední |
| F3 | vizuál velmi jednoduchý | spíš estetický dojem; vliv na splnění cíle nezjištěn | — | nízká |

Omezení nálezů: jeden proxy účastník, výroky předané třetí osobou a bez konkrétních
obrazovek. F1 a F2 jsou podložené výrokem a pravděpodobnou příčinou v kódu, ale nebyly
reprodukovány na zařízení. Specifikace nemá požadavek na mobilní zobrazení ani přístupnost
(kontrast), takže nejde o porušení specifikace, ale o mezeru mezi specifikací a očekáváním
uživatele, což je typický výsledek validace.

## 6. Rozhodnutí

**Rozhodnutí týmu (2026-12-04): F1 a F2 DEFER, vedené jako known issue verze 0.4.0; F3 NO CHANGE; hlavní cíl ověřit znovu.**

| Nález | Rozhodnutí | Odůvodnění | Akce |
|---|---|---|---|
| F1 | **DEFER, known issue** | týká se použitelnosti, ale ne správnosti pravidel ani cílové funkce na desktopu. Mobil nebyl součástí specifikovaného rozsahu. Tým před odevzdáním do UI nezasahuje | možná pozdější změna: požadavek na použitelnost od šířky 360 px, přehled na mobilu jako seznam místo Gantt |
| F2 | **DEFER, known issue** | stavy jsou kromě barvy rozlišené i textem (`CONFIRMED`, `PENDING_APPROVAL`), takže informace se neztrácí. Jde o pohodlí čtení | možná pozdější změna: barvy tmavého režimu na kontrast podle WCAG AA (4,5 : 1 pro text) |
| F3 | **NO CHANGE** | estetika není součástí cíle ani kritériem. Jeden výrok bez dopadu na úlohu změnu neopravňuje | — |
| hlavní cíl (A1/A2) | **NEOVĚŘENO** | sezení na úlohy nedošlo | zopakovat metodu A s účastníkem, který aplikaci nezná |

Verze 0.4.0 se odevzdává s F1 a F2 jako known issues. Obejít je lze desktopovým
prohlížečem, případně světlým režimem systému.

## 7. Omezení

- Proběhlo jen volné prohlížení, ne pozorované úlohy. **Validace hlavního uživatelského
  cíle (zajistit a upravit rezervaci) zůstává neprovedená.**
- Jeden proxy účastník s blízkým vztahem k členovi týmu, který aplikaci viděl už v S0. Hrozí
  zkreslení ze vstřícnosti i z předchozí znalosti.
- Výroky nejsou doslovné, předal je moderátor. Konkrétní obrazovky, zařízení a míra pomoci
  nejsou zaznamenány.
- Přihlášení účtem Admina znamená, že účastník viděl i administrační část, kterou cílový
  User nemá.
- S0 (2026-12-03) neproběhlo podle protokolu a jeho výsledky nejsou zaznamenány.
