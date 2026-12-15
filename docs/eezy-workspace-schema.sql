-- Dedicated EEZY project only. Apply after owner and onboarding schemas.
begin;
create extension if not exists btree_gist with schema extensions;
set local search_path=public,extensions;
create function public.eezy_owns(b uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.eezy_businesses where id=b and technician_id=auth.uid());
$$;
create function public.eezy_can_operate(b uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select public.eezy_owns(b) and exists(select 1 from public.eezy_subscriptions where business_id=b and (status='trial' or (status='active' and current_period_end >= (now() at time zone 'Africa/Nairobi')::date)));
$$;
revoke all on function public.eezy_owns(uuid),public.eezy_can_operate(uuid) from public,anon;
grant execute on function public.eezy_owns(uuid),public.eezy_can_operate(uuid) to authenticated;
create table public.eezy_services(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.eezy_businesses(id),
 name text not null check(char_length(trim(name)) between 1 and 100),
 minutes integer not null check(minutes between 5 and 720),
 price_kes integer not null check(price_kes between 0 and 1000000),
 active boolean not null default true,
 unique(business_id,id)
);
create table public.eezy_clients(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.eezy_businesses(id),
 name text not null check(char_length(trim(name)) between 1 and 100),
 phone text not null default '' check(phone='' or phone ~ '^\+[1-9][0-9]{7,14}$'),
 notes text not null default '' check(char_length(notes)<=500),
 unique(business_id,id)
);
alter table public.eezy_appointments add column ends_at timestamptz;
update public.eezy_appointments set ends_at=starts_at+interval '30 minutes' where ends_at is null;
alter table public.eezy_appointments alter column ends_at set not null;
alter table public.eezy_appointments add constraint eezy_valid_duration check(ends_at>starts_at and ends_at<=starts_at+interval '12 hours'),
 add constraint eezy_appointment_tenant_key unique(business_id,id),
 add constraint eezy_no_overlapping_appointments exclude using gist(business_id with =,tstzrange(starts_at,ends_at,'[)') with &&) where (status in ('requested','confirmed','completed'));
create table public.eezy_booking_details(
 appointment_id uuid primary key,
 business_id uuid not null,
 client_id uuid not null,
 service_id uuid not null,
 service_name text not null check(char_length(service_name) between 1 and 100),
 price_kes integer not null check(price_kes between 0 and 1000000),
 deposit_kes integer not null default 0 check(deposit_kes between 0 and price_kes),
 foreign key(business_id,appointment_id) references public.eezy_appointments(business_id,id),
 foreign key(business_id,client_id) references public.eezy_clients(business_id,id),
 foreign key(business_id,service_id) references public.eezy_services(business_id,id)
);
create table public.eezy_cash_entries(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.eezy_businesses(id),
 entry_date date not null check(entry_date <= (now() at time zone 'Africa/Nairobi')::date),
 kind text not null check(kind in ('income','expense')),
 amount_kes integer not null check(amount_kes between 1 and 10000000),
 description text not null check(char_length(trim(description)) between 1 and 150),
 created_at timestamptz not null default now()
);
create index eezy_services_business_idx on public.eezy_services(business_id);
create index eezy_clients_business_idx on public.eezy_clients(business_id);
create index eezy_cash_business_date_idx on public.eezy_cash_entries(business_id,entry_date);
create index eezy_details_business_client_idx on public.eezy_booking_details(business_id,client_id);
do $$
declare t text;
begin
 foreach t in array array['eezy_services','eezy_clients','eezy_booking_details','eezy_cash_entries'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select,insert on public.%I to authenticated',t);
  execute format('create policy tenant_read on public.%I for select to authenticated using (public.eezy_owns(business_id))',t);
  execute format('create policy tenant_insert on public.%I for insert to authenticated with check (public.eezy_can_operate(business_id))',t);
 end loop;
end $$;
grant update(name,minutes,price_kes,active) on public.eezy_services to authenticated;
grant update(name,phone,notes) on public.eezy_clients to authenticated;
grant update(deposit_kes) on public.eezy_booking_details to authenticated;
create policy service_edit on public.eezy_services for update to authenticated using (public.eezy_can_operate(business_id)) with check (public.eezy_can_operate(business_id));
create policy client_edit on public.eezy_clients for update to authenticated using (public.eezy_can_operate(business_id)) with check (public.eezy_can_operate(business_id));
create policy deposit_edit on public.eezy_booking_details for update to authenticated using (public.eezy_can_operate(business_id)) with check (public.eezy_can_operate(business_id));
drop policy appointment_create on public.eezy_appointments;
drop policy appointment_edit on public.eezy_appointments;
create policy appointment_create on public.eezy_appointments for insert to authenticated with check(public.eezy_can_operate(business_id));
create policy appointment_edit on public.eezy_appointments for update to authenticated using(public.eezy_can_operate(business_id)) with check(public.eezy_can_operate(business_id));
revoke update(starts_at,status) on public.eezy_appointments from authenticated;
grant update(status) on public.eezy_appointments to authenticated;
-- Atomic creation. Actual service price/duration copied at booking time.
create function public.eezy_create_appointment(b uuid,c uuid,s uuid,starts timestamptz) returns uuid
language plpgsql security invoker set search_path='' as $$
declare svc public.eezy_services%rowtype; aid uuid;
begin
 if not public.eezy_can_operate(b) then raise exception 'Subscription access required' using errcode='42501'; end if;
 if starts<=now() or starts>now()+interval '365 days' then raise exception 'Invalid appointment date'; end if;
 select * into svc from public.eezy_services where business_id=b and id=s and active;
 if not found then raise exception 'Service unavailable'; end if;
 if not exists(select 1 from public.eezy_clients where business_id=b and id=c) then raise exception 'Client unavailable'; end if;
 if (starts at time zone 'Africa/Nairobi')::date <> ((starts+make_interval(mins=>svc.minutes)-interval '1 microsecond') at time zone 'Africa/Nairobi')::date then raise exception 'Appointment must end on the same day'; end if;
 insert into public.eezy_appointments(business_id,starts_at,ends_at) values(b,starts,starts+make_interval(mins=>svc.minutes)) returning id into aid;
 insert into public.eezy_booking_details(appointment_id,business_id,client_id,service_id,service_name,price_kes) values(aid,b,c,s,svc.name,svc.price_kes);
 return aid;
end $$;
revoke all on function public.eezy_create_appointment(uuid,uuid,uuid,timestamptz) from public,anon;
grant execute on function public.eezy_create_appointment(uuid,uuid,uuid,timestamptz) to authenticated;
-- Exact daily cash totals, independent of pagination and booking values.
create function public.eezy_daily_totals(b uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('income',coalesce(sum(amount_kes) filter(where kind='income'),0),'expenses',coalesce(sum(amount_kes) filter(where kind='expense'),0))
 from public.eezy_cash_entries where business_id=b and public.eezy_owns(b) and entry_date=(now() at time zone 'Africa/Nairobi')::date;
$$;
revoke all on function public.eezy_daily_totals(uuid) from public,anon;
grant execute on function public.eezy_daily_totals(uuid) to authenticated;
commit;
