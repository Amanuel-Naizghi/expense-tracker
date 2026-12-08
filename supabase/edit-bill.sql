-- Apply after schemas/bill_payments.sql. Changing a schedule with payment
-- history is rejected while holding the same bill lock used by pay_bill.
create or replace function public.edit_bill(
  p_bill_id uuid,
  p_name text,
  p_amount numeric,
  p_due_date date,
  p_repeat_interval text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_bill public.bills%rowtype;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_bill from public.bills where id = p_bill_id and user_id = v_user for update;
  if not found then raise exception 'Bill not found or access denied'; end if;
  if nullif(btrim(p_name), '') is null or p_amount is null or p_amount <= 0
    or p_due_date is null or p_repeat_interval is null
    or p_repeat_interval not in ('once', 'weekly', 'monthly', 'yearly') then
    raise exception 'Invalid bill details';
  end if;
  if (p_due_date <> v_bill.next_due_date or p_repeat_interval <> v_bill.repeat_interval)
    and exists (select 1 from public.bill_payments where bill_id = p_bill_id and user_id = v_user) then
    raise exception 'Cannot change the schedule of a bill with payment history';
  end if;
  update public.bills set name = btrim(p_name), amount = p_amount,
    next_due_date = p_due_date, repeat_interval = p_repeat_interval
  where id = p_bill_id and user_id = v_user;
end;
$$;

revoke all on function public.edit_bill(uuid, text, numeric, date, text) from public, anon;
grant execute on function public.edit_bill(uuid, text, numeric, date, text) to authenticated;
