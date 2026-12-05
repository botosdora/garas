# Garas – útmutató a projekten dolgozó Claude-nak

Személyes pénzügyi követő PWA: bevételek, kiadások kétszintű kategóriákkal, havi
keretek, rendszeres tételek, megtakarítások és célok (köztük a részletes ház cél),
teljes vagyon. A felület és a felhasználóval való kommunikáció **magyar**; a kód
azonosítói angolok, a kommentek magyarok. A felhasználó kezdő programozó: röviden,
szakszavak nélkül magyarázz, és amit lehet, csináld meg helyette.

## Terv és dizájn

- Teljes terv, minden döntéssel: https://claude.ai/artifact/7LFv3PubcAP7MjLcKAq26U
- Dizájnvázlatok (Lendület stílus, minden fő képernyő): https://claude.ai/artifact/3NtGVxLHKWGVTeexaXLfUm
  A vázlatok kattinthatók; a megvalósítás kövesse őket.
- Stílus: alap #F3F3EF, kártyák #FFFFFF, tinta #121212, neonzöld #D8F65C, fekete
  „hero” kártyák, kapszula gombok, Unbounded (számok, címek) + Manrope (szöveg).
  Világos és sötét téma; a kiemelő szín témánként külön választható
  (alap: lila #7B61FF világosban, kék #3D7BFF sötétben).

## Stack (a Kutyabajomhoz igazodva, de külön projekt)

- Next.js 16 App Router, Server Actions, React 19, TypeScript, Tailwind 4, lucide ikonok.
  Middleware helyett `src/proxy.ts`. Olvasd a `node_modules/next/dist/docs` vonatkozó
  részét, mielőtt Next-specifikus API-hoz nyúlsz.
- Supabase (projekt ref: `eujnngiimzbbvvzjnrfe`): Postgres + RLS, Auth (e-mail/jelszó,
  meghívókóddal), később Edge Functions + pg_cron (értesítések, havi pillanatkép).
- Vercel a `main` ágról: https://garasoskodom.vercel.app
- Környezeti változók: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (app),
  `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` (migrációk, típusok).

## Adatmodell (supabase/migrations/0001_alapok.sql)

- Minden pénzügyi adat egy **kasszához** (`ledgers`) tartozik, tagokkal
  (`ledger_members`). Most mindenkinek egy saját kasszája van; később közös is lehet.
  Minden kasszás tábla `ledger_id`-t és `is_ledger_member(ledger_id)` RLS szabályt
  kap (új táblánál is!). **Az admin sem lát mások pénzügyeibe** – ne lazíts rajta.
- Összegek egész forintban (`bigint`), mindig pozitívak; az irányt a tétel fajtája adja
  (`transactions.kind`: expense, income, saving, withdrawal, reallocation, adjustment).
- Rendszeres tételek alkalmait nem tároljuk: `recurring_occurrences()` számolja
  (összeg-történet: `recurring_amounts`, kihagyás: `recurring_skips`).
- Egyenlegek: `account_balances()`, `asset_balances()`, `goal_balances()`,
  `goal_targets()` (ház: önerő + járulékos költségek). Hónap kezdete:
  `ledgers.month_start_day`, `period_start()`.
- Regisztráció: `handle_new_user` ellenőrzi a meghívókódot, létrehozza a profilt,
  a kasszát és a kezdő kategóriákat (`seed_ledger`).
- A 0001 migráció **élesen lefuttatva** (2026-12-04); a `src/lib/database.types.ts` generált.

## Állapot és következő lépések

1. **Adatbázis – kész.** A „garas” felhőkörnyezet a Garas projektre mutat
   (`SUPABASE_PROJECT_REF=eujnngiimzbbvvzjnrfe`). Migráció: `npm run db:migrate`, típusok:
   `npm run db:types`.
2. **Első admin – kész.** A felhasználó regisztrált (meghívókóddal), admin. A Supabase
   Auth Site URL kézzel beállítva: `https://garasoskodom.vercel.app`. A magyar e-mail
   sablonok egyelőre nem kellenek (a felhasználó döntése; angol alaplevél megy); ha
   kellenek: `npm run auth:config -- https://garasoskodom.vercel.app` (a tokenhez
   `project_admin_write` jog kell) vagy kézzel. Új meghívókód:
   `insert into public.invites (code, note) values (public.new_invite_code(), '...')`
   a Management API-n (`/v1/projects/{ref}/database/query`); link: `/regisztracio?kod=XXXXXXXX`.
3. Kész: téma (világos/sötét/rendszer, kiemelő szín témánként, `globals.css` változók),
   belépés, regisztráció meghívókóddal, elfelejtett jelszó (`/auth/callback`,
   `/auth/uj-jelszo`), alsó menü, **főoldal** valós számításokkal (`src/lib/overview.ts`),
   **gyors rögzítés** (`/rogzites`: kiadás, bevétel, félretétel), **Fiókom** (`src/lib/settings.ts`,
   `fiokom/`): név, megjelenés, rendszeres bevételek/kiadások (`rendszeres/`: új, szerkesztés
   „csak mostantól / minden hónapban” összeg-módosítással, e havi kihagyás, megszüntetés),
   kategóriák és keretek (`kategoriak/`: fő- és alkategóriák, ikon, törlés = archiválás, keret
   „csak mostantól / minden hónapra”), hónap kezdőnapja, jelszó, kijelentkezés. A kezdő
   egyenlegek a Vagyon › Egyeztetésen és a Megtakarítások › + Új eszközön mennek. **Kiadások** (`src/lib/expenses.ts`, `kiadasok/ExpensesView.tsx`): hónapváltó
   (`?ho=` a pénzügyi hónap kezdete), „Rendszeres nélkül”, kördiagram lefúrással
   alkategóriákra, tételek naponként; tételre koppintva szerkesztés/törlés
   (`/rogzites?id=…&vissza=…`); **Bevétel fül** ugyanitt (`?tipus=bevetel`, ugyanaz a nézet
   `kind` paraméterrel). **Megtakarítások** (`src/lib/savings.ts`, `megtakaritasok/`):
   összesítő, célok (ház + egyszerű, `cel/[id]`, a ház oldalán összetétel, járulékos
   költségek súgóval, hitel-kalkulátor), eszközök (`eszkoz/uj`, `eszkoz/[id]` kivétellel),
   átcsoportosítás, napló; a cél oldalán a cél **naplója** hónapokra bontva
   (`loadGoalHistory`, `GoalHistory.tsx`: félretétel szerkeszthető, kivétel/átcsoportosítás
   törölhető). Közös űrlapelemek: `src/components/forms.tsx` (`ActionForm` +
   szerveroldali művelet `{done, to}` válasszal). `/rogzites?tipus=felretetel&cel=…` előre
   kiválasztja a célt. **Szabály:** a számla nélküli félretétel (`account_id` null) egy eszköz
   kezdő egyenlege, a havi számokból kimarad. **Vagyon** (`src/lib/wealth.ts`, `vagyon/`):
   teljes vagyon, görbe (fél év / 1 év / mind), megoszlás, számlák **egyeztetéssel**
   (`adjustment` tétel, ezzel adható meg a kezdő egyenleg is), célok szerint. A görbe és a
   főoldal kis görbéje a hónapvégi állapotot a tételekből számolja vissza
   (`totalsOn`, `recentMonthEnds`), nem a `net_worth_snapshots`-ból. **Átvezetés** (0003:
   `transfer` tétel, `to_account_id`; pl. készpénzfelvétel) a Vagyon számlák kártyáján.
   Figyelem: a `transactions`→`accounts` beágyazásnál két kapcsolat van, mindig
   `accounts!transactions_account_id_fkey(...)` formában írd.
   Élesen, valós adatbázissal fut; a regisztráció működik.
4. **Értesítések** (0002 migráció): `push_subscriptions` (eszközök), `notification_log`
   (kulcsonként egyszer küld), `private.run_notifications()` pg_cron-nal 15 percenként
   (napi emlékeztető, keret 75/100%, havi összefoglaló, cél 25/50/75/100%, lemaradás),
   a küldés pg_net-tel megy az app `/api/push` végpontjára (`x-push-secret`), ami a
   `web-push`-sal titkosítva küld. Titkok: `private.push_config` (send_url, secret) az
   adatbázisban, a Vercelen `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_SECRET`.
   **Ingyenes Supabase-csomag:** a naplók takarítása `private.cleanup()` naponta 3:17-kor
   (`notification_log` 60 nap, kivéve a `goal:` kulcsokat; `cron.job_run_details` 3 nap) –
   új háttérfeladatnál is ügyelj a tárhelyre. PWA: `src/app/manifest.ts`, `public/sw.js`,
   ikonok a `public/icons`-ban.
   **A Vercel-kulcsokat a felhasználó még nem írta be** (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
   PUSH_SECRET); amíg nincsenek, az értesítések nem mennek ki.
5. **Logó: „lyukas garas”** – érme négyszögletes lyukkal (`src/components/Logo.tsx`: `Coin`,
   `Logo`; az érme színe `--logo-coin`: világosban tinta, sötétben neon, fekete kártyán
   `onDark`). Ikonok: neon érme fekete alapon.
6. Kész még: adatmentés (`/api/export`, CSV pontosvesszővel + BOM, Fiókom › Fiók),
   napi ébresztő (`/api/ebreszto`, `vercel.json` cron – az ingyenes Supabase ne aludjon el),
   képernyőváltás-átúszás (`ViewTransition` az (app) layoutban), `CountUp` a nagy számokon.
7. Ötletlista, amit a felhasználó elvetett (most nem kell): rendszeres (automatikus)
   félretétel, ház cél határidőből számolt havi összeg, zár (Face ID/PIN).

Megjegyzések:
- Diagramok: a kategóriaszínek rögzített, színtévesztőkre ellenőrzött palettából jönnek
  (`--series-1…8` a `globals.css`-ben, világos/sötét külön), a színt a **ténylegesen használt**
  főkategóriák kapják, az összes tétel (és rendszeres tétel) szerinti gyakoriság sorrendjében
  (`ExpenseItem.colorIdx`, minden hónapra közös); a 8 utániak semleges szürkét – ne az adott
  hónap nagysága szerint színezz. Tételek: havi trend (`TrendBars`), Keretek fül (`Budgets`), keresés
  (`kiadasok/kereses`), havi zárás (`kiadasok/zaras`, `src/lib/monthclose.ts`; a havi
  összefoglaló értesítés ide visz, 0004). A vagyongörbe rámutatásra értéket mutat.
- Felület-építőelemek (`src/components/sheet.tsx`): `Sheet` / `SheetButton` (alulról felcsúszó
  panel, natív `<dialog>`), `MoreMenu` + `MenuSheetRow` / `MenuLinkRow` / `DangerAction` (a fejléc
  „⋯” menüje; a törlés mindig ide kerül, megerősítéssel), `useConfirm()` (a `ConfirmProvider` a
  gyökér layoutban). Az `ActionForm` sikeres mentéskor bezárja a panelt. Dátum: `DateField`
  (`forms.tsx`, magyar kijelzés, `quick` = Ma/Tegnap). Ne használj `window.confirm`-ot és
  `<details>`-t szerkesztésre.
- Töltés: `src/app/(app)/loading.tsx` és `src/app/rogzites/loading.tsx` vázakat mutat
  (`src/components/Skeleton.tsx`); új oldalcsoportnál is kell ilyen. Sikeres mentés után
  vissza a főoldalra + `showToast()` (`src/components/Toast.tsx`, a gyökér layoutban).
- Betűk: `@fontsource-variable/*` csomagokból (a `next/font/google` ebben a Next
  verzióban nem fordul le).
- A „szabadon költhető” a főoldalon (a felhasználó döntése, 2026-12-04): a szabad pénz most
  (folyószámla + pénztárca egyenlege) + a hónapban még beérkező rendszeres bevétel − a még
  hátralévő rendszeres kiadások − a célok havi tervéből még be nem tett rész (a hónap nettó
  félretétele = félretétel − kivétel). Így a korábbról maradt pénz is számít.
- Kivételnél a cél alapból az, amelyiké a legtöbb pénz az adott eszközön; „Általánosból”
  nem vehető ki több, mint a célhoz nem rendelt rész.

## Munkafolyamat

- Adatbázis-változás: új sorszámozott fájl a `supabase/migrations`-ben →
  `npm run db:migrate` → `npm run db:types`.
- Ellenőrzés: `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Commit magyar üzenettel.
