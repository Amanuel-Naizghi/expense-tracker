-- Review alongside the team's existing schema before applying.
begin;
create table public.spend_plans (
  user_id uuid primary key references auth.users on delete cascade,
  opening bigint not null check (opening >= 0),
  buffer bigint not null check (buffer >= 0),
  "defaultBudget" bigint not null check ("defaultBudget" > 0),
  start date not null, payday date not null check (payday > start)
);
create table public.spend_budgets (
  user_id uuid references auth.users on delete cascade,
  month text check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  target bigint not null check (target > 0),
  primary key (user_id, month)
);
alter table public.spend_plans enable row level security;
alter table public.spend_budgets enable row level security;
create policy own_plan on public.spend_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_budgets on public.spend_budgets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.spend_plans, public.spend_budgets from public, anon, authenticated;
grant select, insert, update on public.spend_plans, public.spend_budgets to authenticated;
commit;
