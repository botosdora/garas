-- Garas – alapok: profilok, meghívók, kasszák, kategóriák, keretek, rendszeres
-- tételek, szabad pénz helyei, megtakarítási eszközök, célok (a ház céllal),
-- tételek és havi vagyon-pillanatképek.
--
-- Minden pénzügyi adat egy kasszához (ledger) tartozik, a kasszának tagjai vannak.
-- Most mindenkinek egy saját kasszája van egy taggal; később egy kassza közös is
-- lehet. Az adatokat sorszintű biztonság (RLS) védi: csak a kassza tagjai látják
-- és módosítják. Az admin sem lát bele senki pénzügyeibe.
--
-- Összegek: egész forint (bigint), mindig pozitív; az irányt a tétel fajtája adja.

-- Profil és admin --------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  is_admin boolean not null default false,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  accent_light text not null default '#7B61FF' check (accent_light ~ '^#[0-9A-Fa-f]{6}$'),
  accent_dark text not null default '#3D7BFF' check (accent_dark ~ '^#[0-9A-Fa-f]{6}$'),
  notify_daily boolean not null default true,
  daily_reminder_time time not null default '21:00',
  notify_budget boolean not null default true,
  notify_monthly_summary boolean not null default true,
  notify_goal_milestone boolean not null default true,
  notify_goal_behind boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create policy "Saját profil, admin mindenkiét" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "Saját profil módosítása" on public.profiles
  for update using (id = auth.uid());

-- A felhasználó a saját beállításait módosíthatja, az is_admin oszlopot nem.
revoke update on public.profiles from authenticated;
grant update (full_name, theme, accent_light, accent_dark, notify_daily, daily_reminder_time,
  notify_budget, notify_monthly_summary, notify_goal_milestone, notify_goal_behind)
  on public.profiles to authenticated;

-- Meghívók ------------------------------------------------------------------------

create table public.invites (
  code text primary key,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);

alter table public.invites enable row level security;
create policy "Admin kezeli a meghívókat" on public.invites
  for all using (public.is_admin()) with check (public.is_admin());

-- Új meghívókód (8 karakter, könnyen begépelhető: nincs benne 0/O, 1/I).
create function public.new_invite_code()
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_code text;
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  loop
    select string_agg(substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1), '')
      into v_code from generate_series(1, 8);
    exit when not exists (select 1 from public.invites where code = v_code);
  end loop;
  return v_code;
end;
$$;
revoke execute on function public.new_invite_code() from public, anon, authenticated;

create function public.create_invite(p_note text default null)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_code text;
begin
  if not public.is_admin() then
    raise exception 'Meghívót csak az admin készíthet';
  end if;
  v_code := public.new_invite_code();
  insert into public.invites (code, created_by, note) values (v_code, auth.uid(), p_note);
  return v_code;
end;
$$;

create function public.invite_is_valid(p_code text)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.invites
    where code = upper(trim(p_code)) and used_by is null and expires_at > now()
  );
$$;
grant execute on function public.invite_is_valid(text) to anon, authenticated;

-- Kasszák és tagjaik --------------------------------------------------------------

create table public.ledgers (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Saját kassza',
  month_start_day smallint not null default 1 check (month_start_day between 1 and 28),
  created_at timestamptz not null default now()
);

create table public.ledger_members (
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (ledger_id, user_id)
);
create index ledger_members_user_idx on public.ledger_members (user_id);

-- security definer, hogy az RLS szabályokon belül hívva ne fusson körbe.
create function public.is_ledger_member(p_ledger_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ledger_members
    where ledger_id = p_ledger_id and user_id = auth.uid()
  );
$$;

alter table public.ledgers enable row level security;
alter table public.ledger_members enable row level security;

create policy "Tagok látják a kasszát" on public.ledgers
  for select using (public.is_ledger_member(id));
create policy "Tagok módosítják a kasszát" on public.ledgers
  for update using (public.is_ledger_member(id));
create policy "Tagok látják a társtagokat" on public.ledger_members
  for select using (public.is_ledger_member(ledger_id));

-- Kategóriák (kétszintű) ------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  parent_id uuid references public.categories (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  name text not null check (length(trim(name)) > 0),
  icon text,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index categories_ledger_idx on public.categories (ledger_id);
create index categories_parent_idx on public.categories (parent_id);

-- Havi keretek. Módosításkor „csak mostantól”: új sor a hónap elejétől;
-- „minden hónapra”: a kategória összes sorát lecseréljük egyetlen sorra.
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  amount bigint not null check (amount >= 0),
  valid_from date not null,
  created_at timestamptz not null default now(),
  unique (category_id, valid_from)
);
create index budgets_ledger_idx on public.budgets (ledger_id);

-- Szabad pénz helyei: folyószámla és pénztárca --------------------------------------

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  kind text not null check (kind in ('checking', 'cash')),
  name text not null,
  opening_balance bigint not null default 0,
  opening_date date not null default current_date,
  is_default boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index accounts_ledger_idx on public.accounts (ledger_id);

-- Megtakarítási eszközök: állampapír, bankbetét, félretett készpénz, egyéb ----------

create table public.savings_assets (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  kind text not null check (kind in ('government_bond', 'deposit', 'cash', 'other')),
  name text not null,
  maturity_date date,
  note text,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index savings_assets_ledger_idx on public.savings_assets (ledger_id);

-- Célok ------------------------------------------------------------------------------

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  kind text not null default 'simple' check (kind in ('simple', 'house')),
  name text not null,
  icon text,
  target_amount bigint check (target_amount is null or target_amount > 0),
  deadline date,
  monthly_plan bigint check (monthly_plan is null or monthly_plan >= 0),
  position integer not null default 0,
  achieved_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index goals_ledger_idx on public.goals (ledger_id);

-- A ház cél részletei: a célösszeg = önerő + járulékos költségek (lásd goal_targets).
create table public.house_details (
  goal_id uuid primary key references public.goals (id) on delete cascade,
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  purchase_price bigint not null check (purchase_price > 0),
  down_payment_pct numeric(5, 2) not null default 20 check (down_payment_pct > 0 and down_payment_pct <= 100),
  loan_years smallint not null default 25 check (loan_years between 1 and 40),
  loan_rate numeric(5, 2) not null default 6.5 check (loan_rate >= 0 and loan_rate < 50)
);

create table public.house_costs (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals (id) on delete cascade,
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  label text not null,
  amount bigint not null check (amount >= 0),
  -- 'tax': az összeg a vételár százalékából számolódik (rate_pct)
  calc text not null default 'fixed' check (calc in ('fixed', 'percent_of_price')),
  rate_pct numeric(5, 2),
  position integer not null default 0
);
create index house_costs_goal_idx on public.house_costs (goal_id);

-- Rendszeres tételek -----------------------------------------------------------------
-- Előre nem tároljuk az alkalmakat: a recurring_occurrences() számolja ki őket,
-- így az összegváltozás és a kihagyás nem hagy szétszórt sorokat maga után.

create table public.recurring_items (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  name text not null,
  category_id uuid references public.categories (id) on delete set null,
  account_id uuid references public.accounts (id) on delete set null,
  day_of_month smallint not null check (day_of_month between 1 and 31),
  starts_on date not null default current_date,
  ends_on date,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);
create index recurring_items_ledger_idx on public.recurring_items (ledger_id);

-- Összeg-történet: „csak mostantól” = új sor; „minden hónapban” = egy sor marad.
create table public.recurring_amounts (
  id uuid primary key default gen_random_uuid(),
  recurring_id uuid not null references public.recurring_items (id) on delete cascade,
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  amount bigint not null check (amount > 0),
  valid_from date not null,
  unique (recurring_id, valid_from)
);

-- „Ebben a hónapban kihagy”
create table public.recurring_skips (
  recurring_id uuid not null references public.recurring_items (id) on delete cascade,
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  primary key (recurring_id, month)
);

-- Tételek --------------------------------------------------------------------------
-- expense:     account_id-ról, category_id-ra
-- income:      account_id-ra, category_id (bevételi kategória)
-- saving:      account_id-ról asset_id-ba, goal_id opcionális (nincs = általános)
-- withdrawal:  asset_id-ból account_id-ra; amount = kapott összeg,
--              principal = amennyivel az eszköz egyenlege csökken (különbözet = hozam)
-- reallocation: goal_id-ról to_goal_id-ra (null = általános); pénz nem mozdul
-- adjustment:  egyeztetés, account_id egyenlegét igazítja; signed_amount előjeles

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income', 'saving', 'withdrawal', 'reallocation', 'adjustment')),
  occurred_on date not null default current_date,
  amount bigint not null check (amount > 0),
  principal bigint check (principal is null or principal > 0),
  signed_amount bigint,
  category_id uuid references public.categories (id) on delete set null,
  account_id uuid references public.accounts (id) on delete set null,
  asset_id uuid references public.savings_assets (id) on delete set null,
  goal_id uuid references public.goals (id) on delete set null,
  to_goal_id uuid references public.goals (id) on delete set null,
  note text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (kind <> 'withdrawal' or (principal is not null and asset_id is not null)),
  check (kind <> 'saving' or asset_id is not null),
  check (kind <> 'adjustment' or (signed_amount is not null and amount = abs(signed_amount)))
);
create index transactions_ledger_date_idx on public.transactions (ledger_id, occurred_on desc);
create index transactions_category_idx on public.transactions (category_id);
create index transactions_asset_idx on public.transactions (asset_id);
create index transactions_goal_idx on public.transactions (goal_id);

-- Havi vagyon-pillanatkép (a hónap végén a pg_cron menti; a vagyon görbéhez) ---------

create table public.net_worth_snapshots (
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  free_amount bigint not null,
  saved_amount bigint not null,
  created_at timestamptz not null default now(),
  primary key (ledger_id, month)
);

-- RLS: minden kasszához tartozó táblán ugyanaz a szabály ------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'budgets', 'accounts', 'savings_assets', 'goals',
    'house_details', 'house_costs', 'recurring_items', 'recurring_amounts', 'recurring_skips',
    'transactions', 'net_worth_snapshots']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Kassza tagjai olvassák" on public.%I for select using (public.is_ledger_member(ledger_id))', t);
    execute format('create policy "Kassza tagjai felveszik" on public.%I for insert with check (public.is_ledger_member(ledger_id))', t);
    execute format('create policy "Kassza tagjai módosítják" on public.%I for update using (public.is_ledger_member(ledger_id)) with check (public.is_ledger_member(ledger_id))', t);
    execute format('create policy "Kassza tagjai törlik" on public.%I for delete using (public.is_ledger_member(ledger_id))', t);
  end loop;
end;
$$;

-- Új kassza alapadatai: kategóriák és a két szabad pénz hely ---------------------------

create function public.seed_ledger(p_ledger_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_parent uuid;
  r record;
  s text;
  i integer := 0;
  j integer;
begin
  for r in
    select * from (values
      ('Étel', 'food', array['Bevásárlás', 'Kiszállítás', 'Helyben, gyorskaja', 'Étterem', 'Kávé, pékség']),
      ('Lakás', 'home', array['Albérlet', 'Rezsi', 'Internet']),
      ('Közlekedés', 'bus', array['Bérlet', 'Taxi', 'Üzemanyag']),
      ('Szórakozás', 'star', array[]::text[]),
      ('Egészség', 'heart', array[]::text[]),
      ('Ruha', 'shirt', array[]::text[]),
      ('Előfizetés', 'repeat', array[]::text[]),
      ('Ajándék', 'gift', array[]::text[]),
      ('Egyéb', 'dots', array[]::text[])
    ) as v (name, icon, subs)
  loop
    insert into public.categories (ledger_id, kind, name, icon, position)
    values (p_ledger_id, 'expense', r.name, r.icon, i)
    returning id into v_parent;
    j := 0;
    foreach s in array r.subs loop
      insert into public.categories (ledger_id, parent_id, kind, name, position)
      values (p_ledger_id, v_parent, 'expense', s, j);
      j := j + 1;
    end loop;
    i := i + 1;
  end loop;

  insert into public.categories (ledger_id, kind, name, icon, position) values
    (p_ledger_id, 'income', 'Fizetés', 'wallet', 0),
    (p_ledger_id, 'income', 'Mellékes', 'bag', 1),
    (p_ledger_id, 'income', 'Ajándék', 'gift', 2),
    (p_ledger_id, 'income', 'Visszatérítés', 'back', 3),
    (p_ledger_id, 'income', 'Egyéb', 'dots', 4);

  insert into public.accounts (ledger_id, kind, name, is_default) values
    (p_ledger_id, 'checking', 'Folyószámla', true),
    (p_ledger_id, 'cash', 'Pénztárca', false);
end;
$$;
revoke execute on function public.seed_ledger(uuid) from public, anon, authenticated;

-- Regisztráció: csak érvényes meghívókóddal; létrejön a profil és egy saját kassza ------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_ledger uuid;
begin
  update public.invites
     set used_by = new.id, used_at = now()
   where code = v_code and used_by is null and expires_at > now();
  if not found then
    raise exception 'Érvénytelen vagy lejárt meghívókód' using errcode = 'P0001';
  end if;

  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.email);

  insert into public.ledgers (name) values ('Saját kassza') returning id into v_ledger;
  insert into public.ledger_members (ledger_id, user_id, role) values (v_ledger, new.id, 'owner');
  perform public.seed_ledger(v_ledger);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Számítások --------------------------------------------------------------------------

-- A pénzügyi hónap kezdete egy adott napra, a kassza kezdőnapja szerint.
create function public.period_start(p_day date, p_start_day smallint)
returns date
language sql
immutable
as $$
  select case
    when extract(day from p_day) >= p_start_day
      then make_date(extract(year from p_day)::int, extract(month from p_day)::int, p_start_day)
    else (make_date(extract(year from p_day)::int, extract(month from p_day)::int, p_start_day) - interval '1 month')::date
  end;
$$;

-- Rendszeres tételek alkalmai egy időszakban (a hónap napja a hónap hosszára vágva).
create function public.recurring_occurrences(p_ledger_id uuid, p_from date, p_to date)
returns table (recurring_id uuid, kind text, name text, category_id uuid, account_id uuid,
  occurs_on date, amount bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with months as (
    select generate_series(date_trunc('month', p_from)::date, date_trunc('month', p_to)::date, interval '1 month')::date as m
  )
  select ri.id, ri.kind, ri.name, ri.category_id, ri.account_id, d.occurs_on,
    (select ra.amount from public.recurring_amounts ra
      where ra.recurring_id = ri.id and ra.valid_from <= d.occurs_on
      order by ra.valid_from desc limit 1)
  from public.recurring_items ri
  cross join months
  cross join lateral (
    select make_date(extract(year from months.m)::int, extract(month from months.m)::int,
      least(ri.day_of_month::int, extract(day from (months.m + interval '1 month - 1 day'))::int)) as occurs_on
  ) d
  where ri.ledger_id = p_ledger_id
    and d.occurs_on between p_from and p_to
    and d.occurs_on >= ri.starts_on
    and (ri.ends_on is null or d.occurs_on <= ri.ends_on)
    and not exists (
      select 1 from public.recurring_skips s
      where s.recurring_id = ri.id and s.month = months.m
    )
    and exists (
      select 1 from public.recurring_amounts ra
      where ra.recurring_id = ri.id and ra.valid_from <= d.occurs_on
    );
$$;

-- Szabad pénz helyeinek egyenlege egy adott napon.
create function public.account_balances(p_ledger_id uuid, p_on date default current_date)
returns table (account_id uuid, name text, kind text, balance bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.name, a.kind,
    a.opening_balance
    + coalesce((select sum(case t.kind
          when 'income' then t.amount
          when 'withdrawal' then t.amount
          when 'expense' then -t.amount
          when 'saving' then -t.amount
          when 'adjustment' then t.signed_amount
          else 0 end)
        from public.transactions t
        where t.account_id = a.id and t.occurred_on between a.opening_date and p_on), 0)
    + coalesce((select sum(case o.kind when 'income' then o.amount else -o.amount end)
        from public.recurring_occurrences(p_ledger_id, a.opening_date, p_on) o
        where o.account_id = a.id), 0)
  from public.accounts a
  where a.ledger_id = p_ledger_id and a.archived_at is null;
$$;

-- Megtakarítási eszközök egyenlege (félretételek mínusz kivételek tőkerésze).
create function public.asset_balances(p_ledger_id uuid, p_on date default current_date)
returns table (asset_id uuid, name text, kind text, maturity_date date, balance bigint, earned bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id, s.name, s.kind, s.maturity_date,
    coalesce(sum(case t.kind when 'saving' then t.amount when 'withdrawal' then -t.principal else 0 end), 0)::bigint,
    coalesce(sum(case t.kind when 'withdrawal' then t.amount - t.principal else 0 end), 0)::bigint
  from public.savings_assets s
  left join public.transactions t on t.asset_id = s.id and t.occurred_on <= p_on
  where s.ledger_id = p_ledger_id and s.archived_at is null
  group by s.id;
$$;

-- Célokhoz rendelt összeg: félretételek a célra, plusz/mínusz átcsoportosítások.
-- Kivételnél a goal_id jelzi, melyik célból ment ki a tőkerész.
create function public.goal_balances(p_ledger_id uuid)
returns table (goal_id uuid, balance bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.id,
    coalesce((select sum(t.amount) from public.transactions t where t.goal_id = g.id and t.kind = 'saving'), 0)
    - coalesce((select sum(t.principal) from public.transactions t where t.goal_id = g.id and t.kind = 'withdrawal'), 0)
    - coalesce((select sum(t.amount) from public.transactions t where t.goal_id = g.id and t.kind = 'reallocation'), 0)
    + coalesce((select sum(t.amount) from public.transactions t where t.to_goal_id = g.id and t.kind = 'reallocation'), 0)
  from public.goals g
  where g.ledger_id = p_ledger_id and g.archived_at is null;
$$;

-- A célok célösszege: a ház célnál önerő + járulékos költségek.
create function public.goal_targets(p_ledger_id uuid)
returns table (goal_id uuid, target bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.id,
    case when g.kind = 'house' then
      (select round(h.purchase_price * h.down_payment_pct / 100)::bigint
        + coalesce((select sum(case c.calc when 'percent_of_price' then round(h.purchase_price * c.rate_pct / 100) else c.amount end)
            from public.house_costs c where c.goal_id = g.id), 0)::bigint
       from public.house_details h where h.goal_id = g.id)
    else g.target_amount end
  from public.goals g
  where g.ledger_id = p_ledger_id and g.archived_at is null;
$$;

-- A bejelentkezett felhasználó kasszái (a felület ebből választja az aktívat).
create function public.my_ledgers()
returns table (ledger_id uuid, name text, role text, month_start_day smallint)
language sql
stable
security invoker
set search_path = ''
as $$
  select l.id, l.name, m.role, l.month_start_day
  from public.ledgers l
  join public.ledger_members m on m.ledger_id = l.id and m.user_id = auth.uid()
  order by m.created_at;
$$;
