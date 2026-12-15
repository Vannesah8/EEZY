
-- Pilot defaults: 14 calendar days trial, two hours for unpaid online requests.
-- No changes to actual customer payments are made by the maintenance worker.
alter table public.eezy_subscriptions alter column current_period_end set default ((now() at time zone 'Africa/Nairobi')::date+13);
update public.eezy_subscriptions set current_period_end=(now() at time zone 'Africa/Nairobi')::date+13 where status='trial' and current_period_end is null;
create or replace function public.eezy_trial_date_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='trial' and new.current_period_end is null then new.current_period_end:=(now() at time zone 'Africa/Nairobi')::date+13; end if;
 return new;
end $$;
create trigger eezy_trial_date_guard before insert or update of status,current_period_end on public.eezy_subscriptions for each row execute function public.eezy_trial_date_guard();
-- The original trial RLS allowed only a NULL period. The server-derived date is now mandatory.
alter policy subscription_create_trial on public.eezy_subscriptions with check (
 plan='standard' and status='trial' and current_period_end=(now() at time zone 'Africa/Nairobi')::date+13
 and exists(select 1 from public.eezy_businesses b where b.id=business_id and b.technician_id=auth.uid()));
create or replace function public.eezy_can_operate(b uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select public.eezy_owns(b) and exists(select 1 from public.eezy_subscriptions where business_id=b and status in ('trial','active') and current_period_end >= (now() at time zone 'Africa/Nairobi')::date);
$$;
create or replace function eezy_private.eligible_roster(studio text) returns table(roster_id uuid,business_id uuid,worker_id uuid,service_id uuid,public_name text,minutes integer,price_kes integer,service_name text)
language sql stable security definer set search_path='' as $$
 select r.id,r.business_id,r.worker_id,r.service_id,r.public_name,s.minutes,s.price_kes,s.name
 from public.eezy_online_roster r join public.eezy_storefronts f on f.business_id=r.business_id
 join public.eezy_services s on s.id=r.service_id and s.business_id=r.business_id
 join public.eezy_businesses b on b.id=r.business_id join public.eezy_subscriptions sub on sub.business_id=b.id
 where f.slug=studio and f.published and r.enabled and s.active
 and sub.current_period_end >= (now() at time zone 'Africa/Nairobi')::date
 and (sub.status='trial' and r.worker_id=b.technician_id or sub.status='active')
 and (r.worker_id=b.technician_id or exists(select 1 from public.eezy_team_members m where m.business_id=b.id and m.user_id=r.worker_id and m.status='active'));
$$;
-- Permanent receipt-to-period linkage; client and callback never have write access.
create table eezy_private.subscription_renewals (
 payment_id uuid primary key references public.eezy_subscription_payments(id) on delete restrict,
 business_id uuid not null references public.eezy_businesses(id) on delete restrict,
 period_start date not null, period_end date not null check(period_end>=period_start),
 created_at timestamptz not null default now()
);
alter table eezy_private.subscription_renewals enable row level security;
revoke all on eezy_private.subscription_renewals from public,anon,authenticated;
create function eezy_private.reconcile_subscription(b uuid,amount integer,receipt_ref text,received date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.eezy_subscriptions%rowtype;p public.eezy_subscription_payments%rowtype;
 r eezy_private.subscription_renewals%rowtype;d date:=(now() at time zone 'Africa/Nairobi')::date;
 ref text:=upper(trim(receipt_ref)); first_day date; last_day date;
begin
 if auth.uid() is null or not exists(select 1 from public.eezy_owners where user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501';end if;
 if b is null or amount is null or ref is null or ref !~ '^[A-Z0-9][A-Z0-9_-]{2,79}$' or received is distinct from d then raise exception 'Verify receipt and record it on the reconciliation day';end if;
 perform pg_advisory_xact_lock(hashtextextended('eezy-platform-payment:'||ref,0));
 select * into s from public.eezy_subscriptions where business_id=b for update;
 if not found then raise exception 'Subscription unavailable';end if;
 select * into p from public.eezy_subscription_payments where reference=ref;
 if found then
  select * into r from eezy_private.subscription_renewals where payment_id=p.id;
  if not found or p.business_id<>b or p.amount_kes<>amount then raise exception 'Reference already used or requires review';end if;
  return jsonb_build_object('replayed',true,'period_end',r.period_end);
 end if;
 if amount<>s.monthly_kes or s.status='cancelled' then raise exception 'Incorrect plan amount or cancelled account';end if;
 first_day:=case when s.status='active' and s.current_period_end>=d then s.current_period_end+1 else d end;
 last_day:=(first_day+interval '1 month')::date-1;
 insert into public.eezy_subscription_payments(business_id,amount_kes,reference,received_on,recorded_by)
 values(b,amount,ref,d,auth.uid()) returning * into p;
 insert into eezy_private.subscription_renewals(payment_id,business_id,period_start,period_end) values(p.id,b,first_day,last_day);
 update public.eezy_subscriptions set status='active',current_period_end=last_day,updated_at=now() where business_id=b;
 return jsonb_build_object('replayed',false,'period_end',last_day);
end $$;
revoke all on function eezy_private.reconcile_subscription(uuid,integer,text,date) from public,anon,authenticated;
grant execute on function eezy_private.reconcile_subscription(uuid,integer,text,date) to authenticated;
create function public.eezy_reconcile_subscription(b uuid,amount integer,receipt_ref text,received date) returns jsonb language sql security invoker set search_path='' as $$select eezy_private.reconcile_subscription(b,amount,receipt_ref,received)$$;
revoke all on function public.eezy_reconcile_subscription(uuid,integer,text,date) from public,anon,authenticated;
grant execute on function public.eezy_reconcile_subscription(uuid,integer,text,date) to authenticated;
-- Provider intents are not exposed to customers. No live provider settlement is enabled.
create table eezy_private.platform_payment_intents(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.eezy_businesses(id) on delete restrict,
 provider text not null check(provider in ('daraja','paystack')), environment text not null check(environment in ('sandbox','live')),
 amount_kes integer not null check(amount_kes in (200,500)),currency text not null default 'KES' check(currency='KES'),
 provider_checkout_id text not null, provider_receipt text,
 state text not null default 'pending' check(state in ('pending','verified','failed','expired','review')),
 created_at timestamptz not null default now(),expires_at timestamptz not null,
 unique(provider,environment,provider_checkout_id),unique(provider,environment,provider_receipt),
 check(expires_at>created_at)
);
alter table eezy_private.platform_payment_intents enable row level security;
revoke all on eezy_private.platform_payment_intents from public,anon,authenticated;
-- Explicit WhatsApp opt-in per reservation. No marketing permission is inferred.
create table eezy_private.whatsapp_preferences(
 appointment_id uuid primary key references eezy_private.customer_reservations(appointment_id) on delete cascade,
 enabled boolean not null default false,updated_at timestamptz not null default now()
);
create table eezy_private.whatsapp_outbox(
 id bigint generated always as identity primary key,
 appointment_id uuid not null references eezy_private.whatsapp_preferences(appointment_id) on delete cascade,
 kind text not null check(kind in ('booking_confirmed','appointment_reminder')),
 appointment_start timestamptz not null,due_at timestamptz not null,
 state text not null default 'queued' check(state in ('queued','cancelled','sent','review')),
 created_at timestamptz not null default now(),
 unique(appointment_id,kind,appointment_start)
);
alter table eezy_private.whatsapp_preferences enable row level security;
alter table eezy_private.whatsapp_outbox enable row level security;
revoke all on eezy_private.whatsapp_preferences,eezy_private.whatsapp_outbox from public,anon,authenticated;
create function eezy_private.set_whatsapp(appointment uuid,enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or enabled is null or not exists(select 1 from eezy_private.customer_reservations c where c.appointment_id=appointment and c.customer_id=auth.uid()) then raise exception 'Access denied' using errcode='42501';end if;
 insert into eezy_private.whatsapp_preferences(appointment_id,enabled) values(appointment,enabled)
 on conflict(appointment_id) do update set enabled=excluded.enabled,updated_at=now();
 if not enabled then update eezy_private.whatsapp_outbox set state='cancelled' where appointment_id=appointment and state='queued';end if;
 return enabled;
end $$;
create function eezy_private.my_whatsapp() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(p.appointment_id),'[]'::jsonb) from eezy_private.whatsapp_preferences p join eezy_private.customer_reservations c on c.appointment_id=p.appointment_id where c.customer_id=auth.uid() and p.enabled;
$$;
revoke all on function eezy_private.set_whatsapp(uuid,boolean),eezy_private.my_whatsapp() from public,anon,authenticated;
grant execute on function eezy_private.set_whatsapp(uuid,boolean),eezy_private.my_whatsapp() to authenticated;
create function public.eezy_set_whatsapp(appointment uuid,enabled boolean) returns boolean language sql security invoker set search_path='' as $$select eezy_private.set_whatsapp(appointment,enabled)$$;
create function public.eezy_my_whatsapp() returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.my_whatsapp()$$;
revoke all on function public.eezy_set_whatsapp(uuid,boolean),public.eezy_my_whatsapp() from public,anon,authenticated;
grant execute on function public.eezy_set_whatsapp(uuid,boolean),public.eezy_my_whatsapp() to authenticated;
-- Database-only maintenance. Locks appointment before rechecking financial records.
create function eezy_private.launch_maintenance() returns jsonb language plpgsql security invoker set search_path='' as $$
declare expired integer:=0;subscriptions integer;queued integer;candidate record;
begin
 update public.eezy_subscriptions set status='past_due',updated_at=now() where status in ('trial','active') and current_period_end<(now() at time zone 'Africa/Nairobi')::date;
 get diagnostics subscriptions=row_count;
 for candidate in
 select a.id from public.eezy_appointments a join eezy_private.customer_reservations c on c.appointment_id=a.id
 where a.status='requested' and (a.starts_at<=now() or greatest(c.created_at,coalesce((select max(e.occurred_at) from public.eezy_activity e where e.business_id=a.business_id and e.object_id=a.id::text and e.event='eezy_appointments:update' and (e.before_state->>'starts_at' is distinct from e.after_state->>'starts_at' or e.before_state->>'status' is distinct from e.after_state->>'status')),c.created_at))<=now()-interval '2 hours')
 order by a.starts_at limit 250 for update of a skip locked
 loop
  if not exists(select 1 from public.eezy_receipts r where r.appointment_id=candidate.id and r.status in ('pending','approved')) then
   update public.eezy_appointments set status='cancelled' where id=candidate.id and status='requested';
   expired:=expired+1;
  end if;
 end loop;
 update eezy_private.whatsapp_outbox o set state='cancelled' where o.state='queued' and not exists(
 select 1 from public.eezy_appointments a join eezy_private.whatsapp_preferences p on p.appointment_id=a.id
 where a.id=o.appointment_id and p.enabled and a.status='confirmed' and a.starts_at=o.appointment_start and a.starts_at>now());
 insert into eezy_private.whatsapp_outbox(appointment_id,kind,appointment_start,due_at)
 select a.id,k.kind,a.starts_at,case when k.kind='booking_confirmed' then now() else greatest(now(),a.starts_at-interval '24 hours') end
 from public.eezy_appointments a join eezy_private.whatsapp_preferences p on p.appointment_id=a.id and p.enabled
 cross join (values ('booking_confirmed'),('appointment_reminder')) k(kind)
 where a.status='confirmed' and a.starts_at>now() and (k.kind='booking_confirmed' or a.starts_at>now()+interval '1 hour')
 on conflict(appointment_id,kind,appointment_start) do nothing;
 get diagnostics queued=row_count;
 return jsonb_build_object('expired_subscriptions',subscriptions,'expired_requests',expired,'queued_notifications',queued);
end $$;
revoke all on function eezy_private.launch_maintenance() from public,anon,authenticated;
-- No sending job: queue is intentionally disconnected until consent, templates, provider and sender are verified.
