-- Átvezetés a szabad pénz helyei között (pl. készpénzfelvétel: folyószámla → pénztárca).
-- A vagyont nem változtatja, csak azt, hogy melyik számlán van a pénz.

alter table public.transactions drop constraint transactions_kind_check;
alter table public.transactions add constraint transactions_kind_check
  check (kind in ('expense', 'income', 'saving', 'withdrawal', 'reallocation', 'adjustment', 'transfer'));

alter table public.transactions
  add column to_account_id uuid references public.accounts (id) on delete set null;
alter table public.transactions add constraint transactions_transfer_check
  check (kind <> 'transfer' or (account_id is not null and to_account_id is not null and account_id <> to_account_id));

create or replace function public.account_balances(p_ledger_id uuid, p_on date default current_date)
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
          when 'transfer' then -t.amount
          when 'adjustment' then t.signed_amount
          else 0 end)
        from public.transactions t
        where t.account_id = a.id and t.occurred_on between a.opening_date and p_on), 0)
    + coalesce((select sum(t.amount)
        from public.transactions t
        where t.to_account_id = a.id and t.kind = 'transfer' and t.occurred_on between a.opening_date and p_on), 0)
    + coalesce((select sum(case o.kind when 'income' then o.amount else -o.amount end)
        from public.recurring_occurrences(p_ledger_id, a.opening_date, p_on) o
        where o.account_id = a.id), 0)
  from public.accounts a
  where a.ledger_id = p_ledger_id and a.archived_at is null;
$$;
