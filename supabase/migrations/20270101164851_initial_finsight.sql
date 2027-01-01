-- FinSight personal/small-business tracker, INR only. Monetary values are paise.
begin;
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text not null default '' check (char_length(phone) <= 40),
  created_at timestamptz not null default now()
);
create table public.preferences (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  timezone text not null default 'Asia/Kolkata' check (timezone in ('Asia/Kolkata','UTC')),
  created_at timestamptz not null default now()
);
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null default 'primary' check (kind in ('primary','savings','cash','other')),
  last_four text check (last_four ~ '^[0-9]{4}$'),
  opening_balance_minor bigint not null default 0 check (opening_balance_minor between -1000000000000 and 1000000000000),
  created_at timestamptz not null default now(),
  unique (user_id,id)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  kind text not null check (kind in ('income','expense')),
  unique (user_id,id,kind), unique (user_id,name,kind)
);
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text not null default '' check (char_length(email) <= 254),
  category text not null default 'New' check (category in ('Regular','Premium','New')),
  joined_on date not null default current_date,
  status text not null default 'Active' check (status in ('Active','Inactive')),
  unique(user_id,id)
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null,
  category_id uuid not null,
  customer_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  kind text not null check (kind in ('income','expense')),
  amount_minor bigint not null check (amount_minor between 1 and 1000000000000),
  occurred_on date not null,
  status text not null default 'Completed' check (status in ('Completed','Pending','Cancelled')),
  created_at timestamptz not null default now(),
  foreign key(user_id,account_id) references public.accounts(user_id,id) on delete restrict,
  foreign key(user_id,category_id,kind) references public.categories(user_id,id,kind) on delete restrict,
  foreign key(user_id,customer_id) references public.customers(user_id,id) on delete restrict
);
create index transactions_owner_date on public.transactions(user_id,occurred_on desc,id);
create index transactions_owner_account on public.transactions(user_id,account_id);
create index transactions_owner_category on public.transactions(user_id,category_id,kind);
create index transactions_owner_customer on public.transactions(user_id,customer_id);
create index customers_owner_joined on public.customers(user_id,joined_on desc);
-- Explicit exposure and ownership isolation; authenticated does not itself authorize a row.
do $$
declare t text;
begin
  foreach t in array array['profiles','preferences','accounts','categories','customers','transactions'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select, insert, update, delete on public.%I to authenticated',t);
    execute format('create policy own_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)',t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',t);
    execute format('create policy own_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',t);
    execute format('create policy own_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',t);
  end loop;
end $$;
-- Read-only ledger totals, with pending outgoing transactions reserved but not posted.
create view public.account_balances with (security_invoker=true) as
select a.id, a.user_id, a.name, a.kind, a.last_four, a.opening_balance_minor,
  a.opening_balance_minor + coalesce(sum(case when t.status='Completed' then
    case when t.kind='income' then t.amount_minor else -t.amount_minor end else 0 end),0) as balance_minor,
  coalesce(sum(case when t.status='Pending' and t.kind='expense' then t.amount_minor else 0 end),0) as reserved_minor
from public.accounts a left join public.transactions t on t.user_id=a.user_id and t.account_id=a.id
group by a.id;
revoke all on public.account_balances from public,anon,authenticated;
grant select on public.account_balances to authenticated;

-- An explicit, atomic example-data action for empty workspaces only.
create function public.seed_demo_data() returns void
language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  primary_id uuid;
  savings_id uuid;
  income_id uuid;
  food_id uuid;
  housing_id uuid;
  utilities_id uuid;
  month_start date;
  i integer;
begin
  if owner_id is null then raise exception 'Sign in first'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  if exists(select 1 from public.accounts where user_id=owner_id)
    or exists(select 1 from public.categories where user_id=owner_id)
    or exists(select 1 from public.customers where user_id=owner_id)
    or exists(select 1 from public.transactions where user_id=owner_id) then
    raise exception 'Sample data is available only for an empty workspace';
  end if;
  insert into public.accounts(name,kind,opening_balance_minor)
    values ('Demo primary','primary',1500000) returning id into primary_id;
  insert into public.accounts(name,kind,opening_balance_minor)
    values ('Demo savings','savings',2000000) returning id into savings_id;
  insert into public.categories(name,kind) values ('Salary','income') returning id into income_id;
  insert into public.categories(name,kind) values ('Food','expense') returning id into food_id;
  insert into public.categories(name,kind) values ('Housing','expense') returning id into housing_id;
  insert into public.categories(name,kind) values ('Utilities','expense') returning id into utilities_id;
  for i in 0..11 loop
    month_start := (pg_catalog.date_trunc('month', current_date) - pg_catalog.make_interval(months=>i))::date;
    insert into public.transactions(account_id,category_id,name,kind,amount_minor,occurred_on,status) values
      (primary_id,income_id,'Demo income','income',6000000+(11-i)*300000,month_start,'Completed'),
      (primary_id,housing_id,'Demo rent','expense',1800000,month_start,'Completed'),
      (primary_id,food_id,'Demo groceries','expense',800000+(i%4)*100000,month_start,'Completed'),
      (primary_id,utilities_id,'Demo utilities','expense',250000+(i%3)*50000,month_start,'Completed');
  end loop;
  insert into public.transactions(account_id,category_id,name,kind,amount_minor,occurred_on,status)
    values(primary_id,utilities_id,'Demo pending bill','expense',150000,current_date,'Pending');
  insert into public.customers(name,email,category,joined_on,status) values
    ('Example customer A','customer-a@example.test','Premium',current_date-50,'Active'),
    ('Example customer B','customer-b@example.test','Regular',current_date-30,'Active'),
    ('Example customer C','customer-c@example.test','New',current_date,'Active'),
    ('Example customer D','customer-d@example.test','Regular',current_date-71,'Inactive');
end $$;
revoke all on function public.seed_demo_data() from public, anon, authenticated;
grant execute on function public.seed_demo_data() to authenticated;

commit;
