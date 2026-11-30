-- Each bill row represents its next outstanding occurrence.
create or replace function public.spend_planning_ledger()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
      'date', t.transaction_date, 'amount', round(t.amount * 100), 'kind', lower(t.type)))
      from public.transactions t where t.user_id = (select auth.uid())), '[]'::jsonb),
    'bills', coalesce((select jsonb_agg(jsonb_build_object(
      'due', b.next_due_date, 'amount', round(b.amount * 100), 'paid', false))
      from public.bills b where b.user_id = (select auth.uid())), '[]'::jsonb)
  );
$$;
revoke all on function public.spend_planning_ledger() from public, anon;
grant execute on function public.spend_planning_ledger() to authenticated;
