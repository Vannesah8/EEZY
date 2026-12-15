-- Apply only to the dedicated EEZY Supabase project, never FAZOO.
begin;
create table public.eezy_owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.eezy_businesses (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null unique references auth.users(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 64),
  created_at timestamptz not null default now()
);
create table public.eezy_subscriptions (
  business_id uuid primary key references public.eezy_businesses(id) on delete restrict,
  plan text not null default 'standard' check (plan in ('standard','graduate')),
  status text not null default 'trial' check (status in ('trial','active','past_due','cancelled')),
  monthly_kes integer generated always as (case when plan='graduate' then 200 else 500 end) stored,
  current_period_end date,
  updated_at timestamptz not null default now(),
  check (status <> 'active' or current_period_end is not null)
);
create table public.eezy_subscription_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.eezy_businesses(id) on delete restrict,
  amount_kes integer not null check (amount_kes > 0 and amount_kes <= 1000000),
  reference text not null unique check (char_length(reference) between 3 and 100 and reference=upper(trim(reference))),
  received_on date not null check (received_on <= (now() at time zone 'Africa/Nairobi')::date),
  recorded_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
-- Appointment operational metadata only. Do not store client names or phone numbers here.
create table public.eezy_appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.eezy_businesses(id) on delete restrict,
  starts_at timestamptz not null,
  status text not null default 'requested' check (status in ('requested','confirmed','completed','cancelled','no_show')),
  created_at timestamptz not null default now()
);
create index eezy_appointments_business_idx on public.eezy_appointments(business_id);
create index eezy_payments_date_idx on public.eezy_subscription_payments(received_on desc);
alter table public.eezy_owners enable row level security;
alter table public.eezy_businesses enable row level security;
alter table public.eezy_subscriptions enable row level security;
alter table public.eezy_subscription_payments enable row level security;
alter table public.eezy_appointments enable row level security;
revoke all on public.eezy_owners,public.eezy_businesses,public.eezy_subscriptions,public.eezy_subscription_payments,public.eezy_appointments from anon, authenticated;
grant select on public.eezy_owners to authenticated;
grant select,insert on public.eezy_businesses to authenticated;
grant update(name,slug) on public.eezy_businesses to authenticated;
grant select on public.eezy_subscriptions to authenticated;
grant insert(business_id), update(plan,status,current_period_end,updated_at) on public.eezy_subscriptions to authenticated;
grant select,insert on public.eezy_subscription_payments to authenticated;
grant select,insert on public.eezy_appointments to authenticated;
grant update(starts_at,status) on public.eezy_appointments to authenticated;
create policy owner_self on public.eezy_owners for select to authenticated using (user_id=(select auth.uid()));
create policy business_read on public.eezy_businesses for select to authenticated using (technician_id=(select auth.uid()) or exists(select 1 from public.eezy_owners where user_id=(select auth.uid())));
create policy business_create on public.eezy_businesses for insert to authenticated with check (technician_id=(select auth.uid()) and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false);
create policy business_edit on public.eezy_businesses for update to authenticated using (technician_id=(select auth.uid())) with check (technician_id=(select auth.uid()));
create policy subscription_read on public.eezy_subscriptions for select to authenticated using (exists(select 1 from public.eezy_businesses b where b.id=business_id));
create policy subscription_create_trial on public.eezy_subscriptions for insert to authenticated with check (plan='standard' and status='trial' and current_period_end is null and exists(select 1 from public.eezy_businesses b where b.id=business_id and b.technician_id=(select auth.uid())));
create policy subscription_owner_edit on public.eezy_subscriptions for update to authenticated using (exists(select 1 from public.eezy_owners where user_id=(select auth.uid()))) with check (exists(select 1 from public.eezy_owners where user_id=(select auth.uid())));
create policy payment_owner_read on public.eezy_subscription_payments for select to authenticated using (exists(select 1 from public.eezy_owners where user_id=(select auth.uid())));
create policy payment_owner_insert on public.eezy_subscription_payments for insert to authenticated with check (recorded_by=(select auth.uid()) and exists(select 1 from public.eezy_owners where user_id=(select auth.uid())));
create policy appointment_read on public.eezy_appointments for select to authenticated using (exists(select 1 from public.eezy_businesses b where b.id=business_id));
create policy appointment_create on public.eezy_appointments for insert to authenticated with check (exists(select 1 from public.eezy_businesses b where b.id=business_id and b.technician_id=(select auth.uid())));
create policy appointment_edit on public.eezy_appointments for update to authenticated using (exists(select 1 from public.eezy_businesses b where b.id=business_id and b.technician_id=(select auth.uid()))) with check (exists(select 1 from public.eezy_businesses b where b.id=business_id and b.technician_id=(select auth.uid())));
-- Admin aggregate is invoker-only and explicitly checks membership. No service key.
create function public.eezy_owner_snapshot(search_name text default '') returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare d date := (now() at time zone 'Africa/Nairobi')::date; result jsonb;
begin
 if not exists(select 1 from public.eezy_owners where user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
 select jsonb_build_object(
 'businesses',(select count(*) from public.eezy_businesses),
 'active',(select count(*) from public.eezy_subscriptions where status='active' and current_period_end>=d),
 'trials',(select count(*) from public.eezy_subscriptions where status='trial'),
 'overdue',(select count(*) from public.eezy_subscriptions where status='past_due' or (status='active' and current_period_end<d)),
 'cancelled',(select count(*) from public.eezy_subscriptions where status='cancelled'),
 'mrr',(select coalesce(sum(monthly_kes),0) from public.eezy_subscriptions where status='active' and current_period_end>=d),
 'received',(select coalesce(sum(amount_kes),0) from public.eezy_subscription_payments where received_on>=date_trunc('month',d)::date and received_on<=d),
 'appointments',(select count(*) from public.eezy_appointments),
 'rows',coalesce((select jsonb_agg(to_jsonb(r)) from (select b.id,b.name,b.slug,b.created_at,s.plan,s.status,s.monthly_kes,s.current_period_end from public.eezy_businesses b left join public.eezy_subscriptions s on s.business_id=b.id where b.name ilike '%'||left(coalesce(search_name,''),120)||'%' order by b.created_at desc limit 100) r),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(p)) from (select x.id,b.name,x.amount_kes,x.reference,x.received_on from public.eezy_subscription_payments x join public.eezy_businesses b on b.id=x.business_id order by x.received_on desc,x.created_at desc limit 20) p),'[]'::jsonb)
 ) into result;
 return result;
end; $$;
revoke all on function public.eezy_owner_snapshot(text) from public,anon;
grant execute on function public.eezy_owner_snapshot(text) to authenticated;
commit;
-- After creating your verified owner in Authentication > Users, run separately:
-- insert into public.eezy_owners(user_id) values ('YOUR_AUTH_USER_UUID');
