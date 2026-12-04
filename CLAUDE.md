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
- Vercel a `main` ágról.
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
- A 0001 migráció helyi Postgresen tesztelve, **élesen még nincs lefuttatva**.

## Állapot és következő lépések

1. `npm install`, `npm run db:migrate`, `npm run db:types`.
2. Az első admin: a felhasználó regisztrációjához SQL-lel kell egy meghívókód
   (`insert into public.invites (code) values (public.new_invite_code())` a service
   jogosultsággal), majd `update public.profiles set is_admin = true where email = ...`.
3. App váz: a `src/lib/supabase` és a `src/proxy.ts` a Kutyabajomból átvéve; hiányzik
   a layout, a téma, a belépés/regisztráció oldalak és a képernyők.
4. Képernyők sorrendje: belépés → főoldal → gyors rögzítés → kiadások →
   megtakarítások + ház → vagyon → fiókom → értesítések.

## Munkafolyamat

- Adatbázis-változás: új sorszámozott fájl a `supabase/migrations`-ben →
  `npm run db:migrate` → `npm run db:types`.
- Ellenőrzés: `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Commit magyar üzenettel.
