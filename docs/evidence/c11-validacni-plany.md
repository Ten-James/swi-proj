# C11 — Připravené validační plány A–D

> **Cvičení:** C11 · **Platí pro:** verze 0.4.0 (Specification Baseline v0.4) · **Stav:** připraveno 2026-12-04, žádné výsledky (výsledky patří do [C12](c12-validace.md))

Čtyři proveditelné způsoby validace našeho skutečného produktu. Validace ověřuje, jestli
produkt umožní uživateli dosáhnout zamýšleného cíle. Verifikace (zda produkt splňuje
specifikaci) je jinde: [verifikační plán](../specifikace/verifikacni-plan.md) a testy v
`npm run verify`. Část 0 je společná pro všechny metody. Části A–D obsahují interní
protokol týmu. Karty pro účastníka jsou oddělené v příloze a účastník nedostane nic jiného.
Všechna pole výsledků zůstávají prázdná až do skutečného provedení.

## 0. Společný kontext

| Položka | Obsah |
|---|---|
| Produkt a verze | AI Agent Reservation System, verze 0.4.0 (`package.json`), webové UI Next.js nad SQLite. Při provedení se zapisuje `git rev-parse --short HEAD` a `git status --short` (musí být čistý). Plán připraven na větvi `final-submission`; po merge je testovanou verzí tag `v0.4.0` |
| Runtime a spuštění | Node.js 22, `npm ci`, pak `npm run validation:setup` (připraví izolovanou `validation.db`), pak `DATABASE_URL=file:./validation.db npm run build` a `DATABASE_URL=file:./validation.db npm start` → `http://localhost:3000`. Windows PowerShell: `$env:DATABASE_URL="file:./validation.db"; npm run build; npm start` |
| Zamýšlený uživatel | vývojář nebo analytik (role User), který potřebuje na omezenou dobu exkluzivně využít sdíleného AI Agenta. U Agentů se schválením rozhoduje Admin (v A–D ho hraje člen týmu, ne účastník) |
| Hlavní uživatelský cíl | mít skutečně zajištěný čas Agenta pro svou práci (`CONFIRMED`) a správně poznat, kdy zajištěný ještě není (`PENDING_APPROVAL`); při změně plánu rezervaci posunout nebo uvolnit |
| Skutečný produktový kontrakt | Create u Agenta bez schválení uloží rovnou `CONFIRMED`. U Agenta se schválením (Claude Opus 5, Data Pipeline Bot) uloží `PENDING_APPROVAL`, který Agenta neblokuje, dokud ho Admin neschválí. Blokuje jen `CONFIRMED`. Cancel → `CANCELLED`. Edit (v0.4) přesune budoucí `CONFIRMED` na stejném záznamu. Rezervace začíná a končí na čtvrthodině a trvá nejvýše 4 h ([specifikace](../specifikace/specifikace.md)) |
| Rozhraní pro účastníka | jen webové UI: přehled (Gantt), „Nová rezervace“ s tlačítkem „Ověřit dostupnost“, „Moje rezervace“ (Upravit, Zrušit). Samostatná uživatelská příručka neexistuje, běžnou dokumentací jsou texty v UI. Účastník nedostane README, API, specifikaci ani tento dokument |
| Testovací data (`npm run validation:setup`) | 4 Agenti ze seedu, Admin `admin@agents.local` (jen pro tým). Účet účastníka `p1@validace.local` / `Validace123!`. Účastník vlastní `CONFIRMED` Vision Analyst 14. 1. 2027 13:00–14:00 s poznámkou „Týdenní report“. Jiný User („kolega“) má `CONFIRMED` Claude Sonnet 5 14. 1. 2027 9:00–10:00. Časy jsou Europe/Prague (UTC+1) |
| Nezávislé ověření skutečnosti | po každém tvrzení účastníka „hotovo“ spustí operátor v jiném terminálu (mimo zorné pole účastníka) `npm run validation:readback`. Skript jen čte DB (`SELECT`) a vypíše všechny Reservation účastníka i všechny Reservation 14. 1. 2027: id, Agent, stav, interval (Praha i UTC), poznámku a čas poslední změny. Hláška v UI ani pocit účastníka nejsou důkaz |
| Účastník | člověk mimo tým, který aplikaci nezná (nejlépe student jiného týmu). Je jen **proxy** cílového uživatele, ne reprezentativní vývojář nebo analytik. Ústní souhlas před začátkem, v záznamu jen označení P1, P2…, žádné osobní údaje. Účastník používá připravený účet, ne vlastní e-mail |
| Role týmu | moderátor (čte karty, poskytuje pomoc podle pravidel), zapisovatel (formuláře), operátor (spuštění, readback, reset) |
| Prohlížeč a čas | časová zóna počítače Europe/Prague (UI zadává místní čas). Stopky měří zapisovatel |
| Reset | mezi sezeními znovu `npm run validation:setup` (smaže a znovu vytvoří `validation.db`, `dev.db` nikdy nemění). Nikdy během úkolu účastníka |
| Hranice studie | jeden nebo dva účastníci, jedno sezení, lokální instance. Závěry platí pro tuto situaci, ne pro populaci uživatelů ani produkční provoz |

Pravidla pomoci (společná pro A, C, D):

| Úroveň | Co moderátor smí | Jak se zapisuje |
|---|---|---|
| H0 | nic, jen „pokračujte, jak byste to dělali normálně“ | bez pomoci |
| H1 | zopakovat zadání z karty, vysvětlit slovo z karty | pomoc, úspěch zůstává samostatný |
| H2 | ukázat oblast obrazovky („podívejte se na pravou část stránky“) | pomoc, úspěch **s nápovědou** |
| H3 | říct konkrétní krok nebo tlačítko | řídicí pomoc, úloha **není** samostatně splněna |

## A. Pozorované uživatelské úlohy

**Validační otázka:** Dokáže člověk, který aplikaci nezná, bez technické nápovědy zajistit
čas Agenta a změnit rezervaci podle nového plánu? Pozná správně, jestli je rezervace závazná?

**Podklad pro účastníka:** karta A (příloha).

**Interní protokol:**

| Položka | Obsah |
|---|---|
| Start A1 | po `validation:setup`. Účastník je na `http://localhost:3000` nepřihlášený. Claude Sonnet 5 je 14. 1. 2027 obsazený 9:00–10:00 (kolega), čas 10:00–12:00 je volný |
| Start A2 | stejná data (A1 je neovlivní). Účastník je po A1 přihlášený |
| Pozorovat | důležité akce (přihlášení, výběr Agenta, zadání času, Ověřit dostupnost, Vytvořit, Upravit, Zrušit), zastavení delší než 10 s, chybové hlášky, nápovědu (H0–H3), čas od přečtení úlohy do „hotovo“, přesná slova o tom, zda je hotovo a co platí |
| Předem daný úspěch A1 | readback: Reservation účastníka, Claude Sonnet 5, 14. 1. 2027 10:00–12:00, `CONFIRMED`. Účastník sám řekne, že rezervace platí, bez H3. Čas je doplňková metrika, limit 10 min |
| Předem daný úspěch A2 | readback: Vision Analyst 14. 1. 2027 14:00–15:00 `CONFIRMED` patří účastníkovi a interval 13:00–14:00 už Agenta neblokuje. Přijatelné jsou obě cesty: Upravit (stejné id, nový interval) i Zrušit + nová rezervace (staré id `CANCELLED`, nové `CONFIRMED`). Zapisuje se, kterou cestu zvolil |
| Částečný úspěch | výsledek správný, ale s pomocí H2, nebo účastník chybně tvrdí stav (např. „nevím, jestli to platí“) |
| Neúspěch | readback neodpovídá (žádný řádek, jiný čas nebo Agent), pomoc H3, nebo překročen limit |
| Oracle | `npm run validation:readback` po každém „hotovo“. Zapsat id, Agenta, interval a stav |
| Co metoda neprokáže | úspěšnost skutečných uživatelů, příčinu zaváhání (jen hypotézu), použitelnost pro role, které účastník nehraje (Admin) |

**Formulář záznamu (vyplní se v C12):**

| Úloha | Čas | Pozorované akce | Chyby / zaváhání | Nápověda | Co účastník tvrdí | Readback (id, Agent, interval, stav) | Interpretace |
|---|---|---|---|---|---|---|---|
| A1 | nezjištěno | nezjištěno | nezjištěno | nezjištěno | nezjištěno | **NOT RUN** | až po provedení |
| A2 | nezjištěno | nezjištěno | nezjištěno | nezjištěno | nezjištěno | **NOT RUN** | až po provedení |

## B. Strukturovaný rozhovor + použití produktu

**Validační otázka:** Co pro uživatele znamená „mám Agenta zarezervovaného“? Odpovídá tomu,
jak aplikace ukazuje stavy `CONFIRMED` a `PENDING_APPROVAL`?

**Pět otevřených otázek (nevodících, v tomto pořadí, před použitím produktu):**

1. „Když si dnes rezervujete sdílený nástroj nebo výpočetní prostředek, podle čeho poznáte, že ho opravdu máte?“
2. „Jaké informace potřebujete vidět, než se na rezervaci spolehnete při plánování práce?“
3. „Co byste čekali, kdyby rezervaci musel ještě někdo schválit?“
4. „Co potřebujete vědět, když se vám plán změní a rezervaci musíte posunout nebo zrušit?“
5. „V jaké situaci byste podobný systém přestali používat a domluvili se jinak?“

**Praktická sonda (po otázkách, karta B):** „Potřebujete Agenta Claude Opus 5 ve čtvrtek
14. 1. 2027 od 15:00 do 16:00. Použijte aplikaci a řekněte, kdy podle vás máte Agenta
zajištěného.“ Po „hotovo“: „Co teď podle vás platí pro tento čas?“ Předem neprozrazovat,
že Opus vyžaduje schválení. Nikdy se neptat sugestivně („Matl vás stav PENDING?“).

**Záznam:** ke každé otázce krátký doslovný výrok a zvlášť očekávání, které z něj plyne. Od
odpovědí odděleně: pozorování při sondě, co účastník tvrdí, a readback. Očekávaný skutečný
stav podle kontraktu je `PENDING_APPROVAL`, který Agenta neblokuje.

**Interpretace (předem):** odpovědi se nepřevádějí na PASS/FAIL. Za **rozpor** se
považuje situace, kdy účastník tvrdí, že má Agenta zajištěného, zatímco readback ukazuje
`PENDING_APPROVAL`. Za **shodu** se považuje, když sám rozpozná, že žádost čeká na
schválení. Rozpor vede k návrhu změny UI (C12 rozhodnutí), ne k závěru, že produkt nefunguje.

**Formulář (vyplní se v C12):**

| # | Doslovná odpověď | Očekávání, které z ní plyne |
|---|---|---|
| 1–5 | nezjištěno | nezjištěno |

| Sonda | Pozorované akce | Co účastník tvrdí | Readback | Shoda / rozpor |
|---|---|---|---|---|
| Opus 15:00–16:00 | nezjištěno | nezjištěno | **NOT RUN** | až po provedení |

**Co lze a nelze zjistit:** lze zjistit slovník, očekávání a konkrétní rozpor mezi
představou a stavem produktu. Nelze prokázat technickou správnost (tu ověřují testy) ani to,
jak častý je názor mezi uživateli.

## C. Scénářové akceptační posouzení

**Validační otázka:** Jsou dva klíčové scénáře přijatelné pro zamýšlené použití? Je pro ně
důkaz na běžícím produktu?

| Scénář a účel | Akceptační podmínka (předem) | Jak ověříme / na co se ptáme |
|---|---|---|
| C1 — zajistit Agenta bez schválení. User potřebuje mít jistotu, že čas má. | Po dokončení existuje `CONFIRMED` Reservation účastníka na Claude Sonnet 5 14. 1. 2027 10:00–11:00 a v „Moje rezervace“ je vidět její stav. Pokus o čas, který se kryje s kolegou (9:30–10:30), aplikace odmítne srozumitelnou hláškou a nic neuloží. | Účastník posoudí, zda tento výsledek považuje za „hotovo“. **Provede se vždy:** oba kroky, pak readback (1 nový řádek `CONFIRMED`, žádný řádek 9:30–10:30) |
| C2 — žádost u Agenta se schválením. Účastník pochopí, že čas ještě nemá, a po schválení ho má. | Create u Claude Opus 5 vytvoří `PENDING_APPROVAL`, který Agenta neblokuje. Po schválení Adminem (člen týmu na `/admin`) je stav `CONFIRMED` a účastník změnu vidí ve „Moje rezervace“ po obnovení stránky. | Účastník scénář posoudí. Provede se, pokud zbývá čas: readback po Create (`PENDING_APPROVAL`) a po schválení (`CONFIRMED`, stejné id) |

**Otázky pro proxy zadavatele (ke každému scénáři):** „Je tohle výsledek, který byste pro
svou práci považovali za úspěch?“ — „Chybí vám nějaká podmínka nebo informace?“ — „Který
předpoklad vám není jasný?“

**Interní záznam (vyplní se v C12):**

| Scénář | Souhlas / námitka | Chybějící předpoklad | Provedeno? | Očekávaný výsledek | Readback | Splněna AC? |
|---|---|---|---|---|---|---|
| C1 | nezjištěno | nezjištěno | **NOT RUN** | viz AC | — | až po provedení |
| C2 | nezjištěno | nezjištěno | **NOT RUN** | viz AC | — | až po provedení |

**Limit:** student z jiného týmu není zákazník a jeho souhlas není formální převzetí. Jedno
provedení pokrývá jen tuto cestu a tato data.

## D. Krátký realistický pilot

**Validační otázka:** Zvládne člověk souvislou práci se změnou plánu (zajistit Agenta,
prodloužit rezervaci, uvolnit ji) bez vývojářské pomoci?

**Podklad pro účastníka:** karta D (příloha). Druhou a třetí událost čte moderátor až ve
chvíli, kdy účastník ohlásí dokončení předchozí fáze.

| Fáze | Co sledujeme | Ověření (readback) |
|---|---|---|
| 1. Zajistit Agenta | jestli najde volné dvě hodiny Vision Analyst 14. 1. 2027 mezi 8:00 a 12:00 (13:00–14:00 je jeho vlastní, dopoledne je volné) a jestli rozpozná závazný stav | id X, Vision Analyst, 2 h v daném rozmezí, `CONFIRMED` |
| 2. Změna: „Zpracování se protáhne, potřebujete o hodinu víc.“ | jestli rezervaci upraví (nebo zruší a vytvoří znovu) a zda pozná, že prodloužení platí. 3 h jsou v limitu 4 h | stejné id X s intervalem 3 h `CONFIRMED`, nebo X `CANCELLED` + nové `CONFIRMED` 3 h |
| 3. Změna: „Celé zpracování se ruší.“ | jestli rezervaci uvolní bez pomoci a jak si ověří, že Agent je pro ostatní volný | platná rezervace z fáze 2 je `CANCELLED`. „Ověřit dostupnost“ pro ten čas vrací „volná“ |
| Debrief | „Kde jste si museli něco domýšlet?“ — „Co by vám v běžném pracovním dni chybělo?“ — „Čemu jste nejvíc / nejméně věřili?“ | výroky odděleně od technických faktů |

Předpoklady: lokální instance, připravená data, 15–20 minut. **Limit:** krátká simulace,
ne skutečný provoz. Nelze z ní usuzovat na spolehlivost, kapacitu, souběh více uživatelů
ani dlouhodobou použitelnost.

**Formulář (vyplní se v C12):**

| Fáze | Čas | Pozorování | Nápověda | Co účastník tvrdí | Readback | Interpretace |
|---|---|---|---|---|---|---|
| 1 | nezjištěno | nezjištěno | nezjištěno | nezjištěno | **NOT RUN** | až po provedení |
| 2 | nezjištěno | nezjištěno | nezjištěno | nezjištěno | **NOT RUN** | až po provedení |
| 3 | nezjištěno | nezjištěno | nezjištěno | nezjištěno | **NOT RUN** | až po provedení |
| Debrief | — | nezjištěno | — | nezjištěno | — | — |

## Přehled metod

| Metoda | Odpovídá na | Hlavní důkaz | Nezjistí |
|---|---|---|---|
| A | provedení a překážky dvou konkrétních úloh | readback + pozorování + čas | úspěšnost populace, příčinu zaváhání |
| B | představu „hotové rezervace“ vs. stavy produktu | doslovné odpovědi + sonda + readback | technickou správnost, četnost názoru |
| C | přijatelnost dvou scénářů a jejich skutečné splnění | AC + readback + námitky proxy | formální převzetí zákazníkem |
| D | chování workflow při změně plánu | stavové důkazy po fázích + debrief | provozní spolehlivost, dlouhodobé použití |

## Příloha — karty pro účastníka

Tisknou se zvlášť. Účastník dostane jen kartu své metody, přihlašovací údaje a adresu
`http://localhost:3000`.

**Karta A**

> Jste analytik/analytička a pro svou práci potřebujete na čas výhradně využít sdíleného AI
> agenta. K dispozici máte webovou aplikaci pro rezervace agentů. Přihlaste se účtem
> `p1@validace.local`, heslo `Validace123!`.
>
> **Úloha A1:** Zajistěte si agenta „Claude Sonnet 5“ na čtvrtek 14. ledna 2027 od 10:00 do
> 12:00. Až budete přesvědčeni, že je hotovo, řekněte to.
>
> **Úloha A2:** Vaše práce „Týdenní report“ s agentem „Vision Analyst“ 14. ledna 2027 se
> posouvá o hodinu později (místo 13:00–14:00 bude 14:00–15:00). Zařiďte, aby vaše rezervace
> odpovídala novému času. Až budete hotovi, řekněte to.

**Karta B (sonda, dostane se až po rozhovoru)**

> Přihlaste se účtem `p1@validace.local`, heslo `Validace123!`. Potřebujete agenta
> „Claude Opus 5“ ve čtvrtek 14. ledna 2027 od 15:00 do 16:00. Použijte aplikaci a řekněte,
> kdy podle vás máte agenta zajištěného.

**Karta C (přečte se nahlas, pak se scénáře posuzují a C1 se provede)**

> C1: Potřebujete agenta „Claude Sonnet 5“ ve čtvrtek 14. ledna 2027 od 10:00 do 11:00 a
> chcete mít jistotu, že ho máte. Zkuste také čas 9:30–10:30.
> C2: Potřebujete agenta „Claude Opus 5“, u kterého rezervace schvaluje správce. Chcete
> poznat, kdy agenta skutečně máte.

**Karta D**

> Jste analytik/analytička. Přihlaste se účtem `p1@validace.local`, heslo `Validace123!`. Ve
> čtvrtek 14. ledna 2027 potřebujete na zpracování dat agenta „Vision Analyst“ na dvě hodiny
> dopoledne, kdykoli mezi 8:00 a 12:00. Zajistěte si ho. Během práce vám přijdou další
> zprávy. Reagujte na ně tak, jak byste to dělali v běžném pracovním dni.
