-- Expand recurring bills up to (but not including) the saved payday.
-- Payments and entries are read in one user-scoped statement snapshot.
create or replace function public.spend_planning_ledger()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with recursive occurrences as (
    select b.id, b.user_id, b.amount, b.repeat_interval, b.next_due_date as due, p.payday
    from public.bills b
    join public.spend_plans p on p.user_id = b.user_id
    where b.user_id = (select auth.uid()) and b.next_due_date < p.payday
    union all
    select o.id, o.user_id, o.amount, o.repeat_interval,
      case o.repeat_interval
        when 'weekly' then o.due + 7
        when 'monthly' then (o.due + interval '1 month')::date
        when 'yearly' then (o.due + interval '1 year')::date
      end, o.payday
    from occurrences o
    where o.repeat_interval in ('weekly', 'monthly', 'yearly')
      and case o.repeat_interval
        when 'weekly' then o.due + 7
        when 'monthly' then (o.due + interval '1 month')::date
        when 'yearly' then (o.due + interval '1 year')::date
      end < o.payday
  )
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
      'date', t.transaction_date, 'amount', round(t.amount * 100), 'kind', lower(t.type)))
      from public.transactions t where t.user_id = (select auth.uid())), '[]'::jsonb),
    'bills', coalesce((select jsonb_agg(jsonb_build_object(
      'due', o.due, 'amount', round(o.amount * 100), 'paid', exists (
        select 1 from public.bill_payments bp
        where bp.user_id = o.user_id and bp.bill_id = o.id and bp.due_date = o.due
      ))) from occurrences o), '[]'::jsonb)
  );
$$;
revoke all on function public.spend_planning_ledger() from public, anon;
grant execute on function public.spend_planning_ledger() to authenticated;
