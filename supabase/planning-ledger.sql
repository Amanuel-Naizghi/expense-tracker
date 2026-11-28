-- Apply after mapping team transactions and bills to the two views described in README.
-- Both source views must be security_invoker and their source tables enforce owner RLS.
create or replace function public.spend_planning_ledger()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
      'date', t.posted_on, 'amount', t.amount_cents, 'kind', t.kind))
      from public.spend_posted_entries t where t.user_id = (select auth.uid())), '[]'::jsonb),
    'bills', coalesce((select jsonb_agg(jsonb_build_object(
      'due', b.due_on, 'amount', b.amount_cents, 'paid', b.paid))
      from public.spend_bill_reserves b where b.user_id = (select auth.uid())), '[]'::jsonb)
  );
$$;
revoke all on function public.spend_planning_ledger() from public, anon;
grant execute on function public.spend_planning_ledger() to authenticated;
