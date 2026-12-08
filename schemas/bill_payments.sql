-- Previously applied in the project database. Review before applying elsewhere.
-- Payment records identify the exact bill occurrence and its corresponding expense.
BEGIN;

CREATE TABLE public.bill_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bill_id uuid NOT NULL REFERENCES public.bills(id) ON DELETE RESTRICT,
  transaction_id uuid NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE RESTRICT,
  due_date date NOT NULL,
  UNIQUE (bill_id, due_date)
);

ALTER TABLE public.bill_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bill_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bill_payments TO authenticated;
CREATE POLICY bill_payments_select_own ON public.bill_payments
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE FUNCTION public.bill_next_occurrence(p_due date, p_interval text)
RETURNS date LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_interval
    WHEN 'weekly' THEN p_due + 7
    WHEN 'monthly' THEN (p_due + interval '1 month')::date
    WHEN 'yearly' THEN (p_due + interval '1 year')::date
    WHEN 'once' THEN NULL
  END;
$$;
REVOKE ALL ON FUNCTION public.bill_next_occurrence(date, text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.pay_bill(p_bill_id uuid, p_due_date date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_bill public.bills%ROWTYPE;
  v_transaction_id uuid;
  v_next date;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_bill FROM public.bills WHERE id = p_bill_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bill not found or access denied'; END IF;
  IF p_due_date IS NULL OR v_bill.next_due_date <> p_due_date THEN RAISE EXCEPTION 'Bill due date changed; refresh and try again'; END IF;
  IF EXISTS (SELECT 1 FROM public.bill_payments WHERE bill_id = p_bill_id AND due_date = p_due_date) THEN
    RAISE EXCEPTION 'This bill occurrence is already paid';
  END IF;
  INSERT INTO public.transactions (user_id, category_id, type, amount, transaction_date, note)
    VALUES (v_user, v_bill.category_id, 'expense', v_bill.amount, CURRENT_DATE, v_bill.name)
    RETURNING id INTO v_transaction_id;
  INSERT INTO public.bill_payments (user_id, bill_id, transaction_id, due_date)
    VALUES (v_user, p_bill_id, v_transaction_id, p_due_date);
  v_next := public.bill_next_occurrence(p_due_date, v_bill.repeat_interval);
  WHILE v_next IS NOT NULL AND EXISTS (SELECT 1 FROM public.bill_payments WHERE bill_id = p_bill_id AND due_date = v_next) LOOP
    v_next := public.bill_next_occurrence(v_next, v_bill.repeat_interval);
  END LOOP;
  IF v_next IS NOT NULL THEN UPDATE public.bills SET next_due_date = v_next WHERE id = p_bill_id; END IF;
END;
$$;

CREATE FUNCTION public.delete_bill_with_expenses(p_bill_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_ids uuid[];
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  PERFORM 1 FROM public.bills WHERE id = p_bill_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bill not found or access denied'; END IF;
  SELECT array_agg(transaction_id) INTO v_ids FROM public.bill_payments WHERE bill_id = p_bill_id AND user_id = v_user;
  DELETE FROM public.bill_payments WHERE bill_id = p_bill_id AND user_id = v_user;
  DELETE FROM public.transactions WHERE user_id = v_user AND id = ANY(v_ids);
  DELETE FROM public.bills WHERE id = p_bill_id AND user_id = v_user;
END;
$$;

CREATE FUNCTION public.delete_transaction_with_bill_reopen(p_transaction_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_payment public.bill_payments%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_payment FROM public.bill_payments WHERE transaction_id = p_transaction_id AND user_id = v_user;
  IF FOUND THEN
    PERFORM 1 FROM public.bills WHERE id = v_payment.bill_id AND user_id = v_user FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Linked bill not found'; END IF;
    SELECT * INTO v_payment FROM public.bill_payments WHERE transaction_id = p_transaction_id AND user_id = v_user;
    IF FOUND THEN
      DELETE FROM public.bill_payments WHERE id = v_payment.id;
      UPDATE public.bills SET next_due_date = LEAST(next_due_date, v_payment.due_date) WHERE id = v_payment.bill_id AND user_id = v_user;
    END IF;
  END IF;
  DELETE FROM public.transactions WHERE id = p_transaction_id AND user_id = v_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaction not found or access denied'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.pay_bill(uuid, date), public.delete_bill_with_expenses(uuid), public.delete_transaction_with_bill_reopen(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pay_bill(uuid, date), public.delete_bill_with_expenses(uuid), public.delete_transaction_with_bill_reopen(uuid) TO authenticated;
COMMIT;
