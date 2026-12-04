-- Push értesítések: feliratkozások, napló, és a negyedóránként futó ellenőrzés.
-- A küldés: az adatbázis (pg_net) szól az app /api/push végpontjának egy titkos kulccsal,
-- az app titkosítja és küldi ki az értesítést a telefonra. A titok és a cím a
-- private.push_config táblában van (nem migrációban, hanem kézzel beállítva).

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- Eszközök, amelyekre értesítést küldünk ---------------------------------------------

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "Saját eszközök látása" on public.push_subscriptions
  for select using (user_id = auth.uid());
create policy "Saját eszköz felvétele" on public.push_subscriptions
  for insert with check (user_id = auth.uid());
create policy "Saját eszköz törlése" on public.push_subscriptions
  for delete using (user_id = auth.uid());

-- Elküldött értesítések (hogy semmi ne menjen ki kétszer). Csak a háttérfolyamat írja.
create table public.notification_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.notification_log enable row level security;

-- Beállítások, amelyekhez a felhasználók nem férnek hozzá -----------------------------

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.push_config (
  id boolean primary key default true check (id),
  send_url text not null,
  secret text not null
);

-- „a” vagy „az” névelő (magánhangzóval vagy 1-gyel, 5-tel kezdődő szó előtt „az”)
create function private.article(p_word text)
returns text
language sql
immutable
as $$
  select case when lower(left(p_word, 1)) ~ '[aáeéiíoóöőuúüű15]' then 'az' else 'a' end;
$$;

-- Bejegyzi a naplóba; igazat ad, ha most került be (vagyis még nem ment ki).
create function private.mark(p_user uuid, p_key text)
returns boolean
language plpgsql
as $$
begin
  insert into public.notification_log (user_id, key) values (p_user, p_key) on conflict do nothing;
  return found;
end;
$$;

-- Értesítés a felhasználó összes eszközére (csak egyszer kulcsonként).
create function private.notify(p_user uuid, p_key text, p_title text, p_body text, p_url text)
returns void
language plpgsql
as $$
declare
  cfg private.push_config;
  s public.push_subscriptions;
begin
  select * into cfg from private.push_config limit 1;
  if cfg is null then return; end if;
  if not private.mark(p_user, p_key) then return; end if;
  for s in select * from public.push_subscriptions where user_id = p_user loop
    perform net.http_post(
      url := cfg.send_url,
      body := jsonb_build_object(
        'subscription', jsonb_build_object(
          'endpoint', s.endpoint,
          'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)),
        'payload', jsonb_build_object('title', p_title, 'body', p_body, 'url', p_url, 'tag', p_key)),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', cfg.secret),
      timeout_milliseconds := 10000
    );
  end loop;
end;
$$;

-- Ezres tagolás: 120000 → „120 000”
create function private.ft(p_amount bigint)
returns text
language sql
immutable
as $$
  select regexp_replace(p_amount::text, '(\d)(?=(\d{3})+$)', '\1 ', 'g');
$$;

-- A negyedóránkénti ellenőrzés ------------------------------------------------------

create function private.run_notifications()
returns void
language plpgsql
as $$
declare
  v_now timestamp := now() at time zone 'Europe/Budapest';
  v_today date := (now() at time zone 'Europe/Budapest')::date;
  v_time time := (now() at time zone 'Europe/Budapest')::time;
  r record;
  b record;
  g record;
  ps date;
  pe date;
  prev_ps date;
  v_spent bigint;
  v_saved bigint;
  v_step int;
  i int;
begin
  for r in
    select p.id as user_id, p.notify_daily, p.daily_reminder_time, p.notify_budget,
      p.notify_monthly_summary, p.notify_goal_milestone, p.notify_goal_behind,
      m.ledger_id, l.month_start_day
    from public.profiles p
    join public.ledger_members m on m.user_id = p.id
    join public.ledgers l on l.id = m.ledger_id
    where exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
  loop
    ps := public.period_start(v_today, r.month_start_day);
    pe := (ps + interval '1 month' - interval '1 day')::date;

    -- 1. Napi emlékeztető (a választott időpont után két órán belül, naponta egyszer)
    if r.notify_daily and v_time >= r.daily_reminder_time
       and v_time < r.daily_reminder_time + interval '2 hours' then
      perform private.notify(r.user_id, 'daily:' || v_today, 'Mit költöttél ma?',
        'Pár másodperc az egész: rögzítsd a mai kiadásaidat.', '/rogzites');
    end if;

    -- 2. Keretek: 75% és 100% (a rendszeresekből a ma esedékesekig)
    if r.notify_budget then
      for b in
        select distinct on (bu.category_id) bu.category_id, bu.amount, c.name
        from public.budgets bu
        join public.categories c on c.id = bu.category_id and c.archived_at is null
        where bu.ledger_id = r.ledger_id and bu.valid_from <= pe
        order by bu.category_id, bu.valid_from desc
      loop
        continue when b.amount <= 0;
        select coalesce((select sum(t.amount) from public.transactions t
            where t.ledger_id = r.ledger_id and t.kind = 'expense'
              and t.occurred_on between ps and pe
              and t.category_id in (select id from public.categories where id = b.category_id or parent_id = b.category_id)), 0)
          + coalesce((select sum(o.amount) from public.recurring_occurrences(r.ledger_id, ps, v_today) o
            where o.kind = 'expense'
              and o.category_id in (select id from public.categories where id = b.category_id or parent_id = b.category_id)), 0)
          into v_spent;
        if v_spent >= b.amount then
          perform private.mark(r.user_id, 'budget:' || b.category_id || ':' || ps || ':75');
          perform private.notify(r.user_id, 'budget:' || b.category_id || ':' || ps || ':100',
            'Elfogyott ' || private.article(b.name) || ' ' || b.name || ' kerete',
            'Eddig ' || private.ft(v_spent) || ' Ft ment el a ' || private.ft(b.amount) || ' Ft-os keretből.', '/kiadasok');
        elsif v_spent * 4 >= b.amount * 3 then
          perform private.notify(r.user_id, 'budget:' || b.category_id || ':' || ps || ':75',
            initcap(private.article(b.name)) || ' ' || b.name || ' keret 75%-a elfogyott',
            'Még ' || private.ft(b.amount - v_spent) || ' Ft maradt erre a hónapra.', '/kiadasok');
        end if;
      end loop;
    end if;

    -- 3. Havi összefoglaló: az új hónap első napján, reggel 9 után
    if r.notify_monthly_summary and v_today = ps and v_time >= time '09:00' then
      prev_ps := (ps - interval '1 month')::date;
      select coalesce((select sum(t.amount) from public.transactions t
          where t.ledger_id = r.ledger_id and t.kind = 'expense' and t.occurred_on between prev_ps and ps - 1), 0)
        + coalesce((select sum(o.amount) from public.recurring_occurrences(r.ledger_id, prev_ps, ps - 1) o
          where o.kind = 'expense'), 0)
        into v_spent;
      select coalesce(sum(t.amount), 0) into v_saved from public.transactions t
        where t.ledger_id = r.ledger_id and t.kind = 'saving' and t.account_id is not null
          and t.occurred_on between prev_ps and ps - 1;
      if v_spent > 0 or v_saved > 0 then
        perform private.notify(r.user_id, 'month:' || prev_ps, 'Lezárult a hónap',
          'Kiadás: ' || private.ft(v_spent) || ' Ft · félretéve: ' || private.ft(v_saved) || ' Ft.',
          '/kiadasok?ho=' || prev_ps);
      end if;
    end if;

    -- 4. Cél mérföldkövek: 25, 50, 75, 100%
    if r.notify_goal_milestone then
      for g in
        select gl.id, gl.name, coalesce(gb.balance, 0) as balance, gt.target
        from public.goals gl
        join public.goal_targets(r.ledger_id) gt on gt.goal_id = gl.id
        left join public.goal_balances(r.ledger_id) gb on gb.goal_id = gl.id
        where gl.ledger_id = r.ledger_id and gl.archived_at is null and gt.target > 0
      loop
        v_step := least(floor(g.balance * 4.0 / g.target)::int, 4);
        continue when v_step < 1;
        for i in 1 .. v_step - 1 loop
          perform private.mark(r.user_id, 'goal:' || g.id || ':' || (i * 25));
        end loop;
        if v_step = 4 then
          perform private.notify(r.user_id, 'goal:' || g.id || ':100', 'Megvan!',
            initcap(private.article(g.name)) || ' ' || g.name || ' cél teljesült.', '/megtakaritasok/cel/' || g.id);
        else
          perform private.notify(r.user_id, 'goal:' || g.id || ':' || (v_step * 25),
            initcap(private.article(g.name)) || ' ' || g.name || ' cél elérte ' || private.article((v_step * 25)::text) || ' ' || (v_step * 25) || '%-ot!',
            'Eddig ' || private.ft(g.balance) || ' Ft gyűlt össze a ' || private.ft(g.target) || ' Ft-ból.',
            '/megtakaritasok/cel/' || g.id);
        end if;
      end loop;
    end if;

    -- 5. Lemaradás: a hónap 20. napjától este 6 után, ha egy tervezett célra még nem ment semmi
    if r.notify_goal_behind and v_today >= ps + 19 and v_time >= time '18:00' then
      for g in
        select gl.id, gl.name, gl.monthly_plan
        from public.goals gl
        where gl.ledger_id = r.ledger_id and gl.archived_at is null and gl.achieved_at is null
          and coalesce(gl.monthly_plan, 0) > 0
          and not exists (select 1 from public.transactions t
            where t.goal_id = gl.id and t.kind = 'saving' and t.account_id is not null
              and t.occurred_on between ps and v_today)
      loop
        perform private.notify(r.user_id, 'behind:' || g.id || ':' || ps,
          'Még nem tettél félre ' || private.article(g.name) || ' ' || g.name || ' célra',
          'A terv havi ' || private.ft(g.monthly_plan) || ' Ft. Még van idő a hónapból!',
          '/megtakaritasok/cel/' || g.id);
      end loop;
    end if;
  end loop;
end;
$$;

-- Takarítás (ingyenes csomag: ne nőjenek a naplók) -----------------------------------
-- A cél-mérföldkövek maradnak (különben újra kimenne ugyanaz), minden más 2 hónap után törlődik;
-- az ütemező saját futásnaplója 3 nap után.
create function private.cleanup()
returns void
language sql
as $$
  delete from public.notification_log
    where key not like 'goal:%' and sent_at < now() - interval '60 days';
  delete from cron.job_run_details where end_time < now() - interval '3 days';
$$;

revoke all on all functions in schema private from public, anon, authenticated;

select cron.schedule('garas-ertesitesek', '*/15 * * * *', 'select private.run_notifications()');
select cron.schedule('garas-takaritas', '17 3 * * *', 'select private.cleanup()');
