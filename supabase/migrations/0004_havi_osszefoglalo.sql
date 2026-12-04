-- A havi összefoglaló értesítés: nettó félretétel (kivétellel csökkentve), és a havi zárás
-- képernyőre visz. A függvény többi része változatlan (lásd 0002).

create or replace function private.run_notifications()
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
      -- nettó félretétel: félretétel (számláról) − kivétel
      select coalesce(sum(case when t.kind = 'saving' then t.amount else -t.amount end), 0) into v_saved
        from public.transactions t
        where t.ledger_id = r.ledger_id
          and ((t.kind = 'saving' and t.account_id is not null) or t.kind = 'withdrawal')
          and t.occurred_on between prev_ps and ps - 1;
      if v_spent > 0 or v_saved > 0 then
        perform private.notify(r.user_id, 'month:' || prev_ps, 'Lezárult a hónap',
          'Kiadás: ' || private.ft(v_spent) || ' Ft · félretéve: ' || private.ft(greatest(v_saved, 0)) || ' Ft.',
          '/kiadasok/zaras?ho=' || prev_ps);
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

revoke all on function private.run_notifications() from public, anon, authenticated;
