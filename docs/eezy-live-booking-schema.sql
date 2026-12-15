begin;
-- Online bookings are opt-in per worker/service, with an opaque public roster ID.
create table public.eezy_online_roster(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.eezy_businesses(id),
 worker_id uuid not null references auth.users(id),
 service_id uuid not null,
 public_name text not null check(char_length(trim(public_name)) between 1 and 80),
 enabled boolean not null default true,
 unique(business_id,worker_id,service_id),
 foreign key(business_id,service_id) references public.eezy_services(business_id,id)
);
alter table public.eezy_online_roster enable row level security;
revoke all on public.eezy_online_roster from public,anon,authenticated;
grant select,insert(business_id,worker_id,service_id,public_name),update(public_name,enabled) on public.eezy_online_roster to authenticated;
create policy roster_owner_read on public.eezy_online_roster for select to authenticated using(public.eezy_owns(business_id));
create policy roster_owner_create on public.eezy_online_roster for insert to authenticated with check(public.eezy_can_operate(business_id) and (worker_id=auth.uid() or exists(select 1 from public.eezy_team_members m where m.business_id=eezy_online_roster.business_id and m.user_id=worker_id and m.status='active')));
create policy roster_owner_update on public.eezy_online_roster for update to authenticated using(public.eezy_owns(business_id)) with check(public.eezy_owns(business_id) and (not enabled or public.eezy_can_operate(business_id)));
alter table public.eezy_booking_details add column look_id uuid references public.eezy_portfolio(id) on delete set null, add column look_title text;
create table eezy_private.customer_reservations(
 appointment_id uuid primary key references public.eezy_appointments(id),
 customer_id uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
alter table eezy_private.customer_reservations enable row level security;
revoke all on eezy_private.customer_reservations from public,anon,authenticated;
create index customer_reservation_user_idx on eezy_private.customer_reservations(customer_id);
-- The existing trigger's authorization check is redundant with RLS for normal writes;
-- the private booking function explicitly verifies subscription/worker eligibility.
create or replace function public.eezy_validate_schedule() returns trigger language plpgsql security invoker set search_path='' as $$
declare ls timestamp:=new.starts_at at time zone 'Africa/Nairobi'; le timestamp:=new.ends_at at time zone 'Africa/Nairobi'; w smallint; h public.eezy_working_hours%rowtype;
begin
 w:=extract(dow from ls)::smallint;
 select * into h from public.eezy_working_hours where business_id=new.business_id and weekday=w;
 if not found then h.is_open:=w<>0;h.opens_at:=time '09:00';h.closes_at:=time '18:00';end if;
 if not h.is_open or ls::date<>le::date or ls::time<h.opens_at or le::time>h.closes_at or exists(select 1 from public.eezy_blocked_dates where business_id=new.business_id and blocked_date=ls::date) then raise exception 'Outside business availability';end if;
 return new;
end $$;
-- Public roster data omits auth user IDs. Private helper has a fixed search path.
create function eezy_private.eligible_roster(studio text) returns table(roster_id uuid,business_id uuid,worker_id uuid,service_id uuid,public_name text,minutes integer,price_kes integer,service_name text)
language sql stable security definer set search_path='' as $$
 select r.id,r.business_id,r.worker_id,r.service_id,r.public_name,s.minutes,s.price_kes,s.name
 from public.eezy_online_roster r join public.eezy_storefronts f on f.business_id=r.business_id
 join public.eezy_services s on s.id=r.service_id and s.business_id=r.business_id
 join public.eezy_businesses b on b.id=r.business_id join public.eezy_subscriptions sub on sub.business_id=b.id
 where f.slug=studio and f.published and r.enabled and s.active and
 (sub.status='trial' and r.worker_id=b.technician_id or sub.status='active' and sub.current_period_end >= (now() at time zone 'Africa/Nairobi')::date)
 and (r.worker_id=b.technician_id or exists(select 1 from public.eezy_team_members m where m.business_id=b.id and m.user_id=r.worker_id and m.status='active'));
$$;
revoke all on function eezy_private.eligible_roster(text) from public,anon,authenticated;
create function eezy_private.public_booking_roster(studio text) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',roster_id,'service_id',service_id,'name',public_name,'service',service_name,'minutes',minutes,'price',price_kes) order by service_name,public_name),'[]'::jsonb) from eezy_private.eligible_roster(studio);
$$;
create function eezy_private.booking_slots(studio text,roster uuid,day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r record; h public.eezy_working_hours%rowtype; w smallint; result jsonb;
begin
 if day<(now() at time zone 'Africa/Nairobi')::date or day>(now() at time zone 'Africa/Nairobi')::date+30 then return '[]';end if;
 select * into r from eezy_private.eligible_roster(studio) where roster_id=roster;
 if not found then return '[]';end if;
 if exists(select 1 from public.eezy_blocked_dates where business_id=r.business_id and blocked_date=day) then return '[]';end if;
 w:=extract(dow from day)::smallint;
 select * into h from public.eezy_working_hours where business_id=r.business_id and weekday=w;
 if not found then h.is_open:=w<>0;h.opens_at:=time '09:00';h.closes_at:=time '18:00';end if;
 if not h.is_open then return '[]';end if;
 select coalesce(jsonb_agg(jsonb_build_object('starts',t,'state',
 case when t<=now()+interval '30 minutes' or t+make_interval(mins=>r.minutes)>(day+h.closes_at) at time zone 'Africa/Nairobi' then 'unavailable'
 when exists(select 1 from public.eezy_appointments a where a.assigned_to=r.worker_id and a.status in ('requested','confirmed','completed') and a.starts_at<t+interval '15 minutes' and a.ends_at>t) then
 case when exists(select 1 from public.eezy_appointments a join public.eezy_booking_details d on d.appointment_id=a.id where a.business_id=r.business_id and a.assigned_to=r.worker_id and a.status in ('requested','confirmed','completed') and a.starts_at<t+interval '15 minutes' and a.ends_at>t and d.service_name ~* 'hair|braid|cornrow|locs|weave|wig|blow.?dry|barber') then 'hair' else 'beauty' end
 when exists(select 1 from public.eezy_appointments a where a.assigned_to=r.worker_id and a.status in ('requested','confirmed','completed') and a.starts_at<t+make_interval(mins=>r.minutes) and a.ends_at>t) then 'unavailable'
 else 'open' end) order by t),'[]'::jsonb) into result
 from generate_series((day+h.opens_at) at time zone 'Africa/Nairobi',(day+h.closes_at-interval '15 minutes') at time zone 'Africa/Nairobi',interval '15 minutes') t;
 return result;
end $$;
create function eezy_private.request_booking(studio text,roster uuid,starts timestamptz,customer_name text,phone text,look uuid,consent boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();r record;c uuid;a uuid;lt text;
begin
 if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null) then raise exception 'Verified login required' using errcode='42501';end if;
 if consent is distinct from true or customer_name is null or char_length(trim(customer_name)) not between 1 and 100 or phone is null or phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'Invalid customer details';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if (select count(*) from eezy_private.customer_reservations cr join public.eezy_appointments ap on ap.id=cr.appointment_id where cr.customer_id=u and ap.status in ('requested','confirmed') and ap.ends_at>now())>=3 then raise exception 'Maximum three upcoming appointments';end if;
 if (select count(*) from eezy_private.customer_reservations where customer_id=u and created_at>now()-interval '24 hours')>=5 then raise exception 'Daily booking limit';end if;
 select * into r from eezy_private.eligible_roster(studio) where roster_id=roster;
 if not found then raise exception 'Service unavailable';end if;
 if not exists(select 1 from jsonb_array_elements(eezy_private.booking_slots(studio,roster,(starts at time zone 'Africa/Nairobi')::date)) x where (x->>'starts')::timestamptz=starts and x->>'state'='open') then raise exception 'Time unavailable';end if;
 if look is not null then select title into lt from public.eezy_portfolio where id=look and business_id=r.business_id and published;if not found then raise exception 'Look unavailable';end if;end if;
 if exists(select 1 from eezy_private.customer_reservations cr join public.eezy_appointments ap on ap.id=cr.appointment_id where cr.customer_id=u and ap.status in ('requested','confirmed') and ap.starts_at<starts+make_interval(mins=>r.minutes) and ap.ends_at>starts) then raise exception 'You already have an appointment at this time';end if;
 insert into public.eezy_clients(business_id,name,phone) values(r.business_id,trim(customer_name),phone) returning id into c;
 insert into public.eezy_appointments(business_id,assigned_to,starts_at,ends_at) values(r.business_id,r.worker_id,starts,starts+make_interval(mins=>r.minutes)) returning id into a;
 insert into public.eezy_booking_details(appointment_id,business_id,client_id,service_id,service_name,price_kes,look_id,look_title) values(a,r.business_id,c,r.service_id,r.service_name,r.price_kes,look,lt);
 insert into eezy_private.customer_reservations values(a,u,now());
 return a;
end $$;
create function eezy_private.my_reservations() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc),'[]'::jsonb) from (select a.id,a.starts_at,a.ends_at,a.status,b.name as business,b.slug,d.service_name,d.price_kes,d.look_title from eezy_private.customer_reservations cr join public.eezy_appointments a on a.id=cr.appointment_id join public.eezy_businesses b on b.id=a.business_id join public.eezy_booking_details d on d.appointment_id=a.id where cr.customer_id=auth.uid() order by a.starts_at desc limit 100) r;
$$;
-- Customer cancellation uses a private role boundary; ordinary staff still cannot cancel.
create or replace function public.eezy_staff_update_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user not in ('anon','authenticated') then return new;end if;
 if not public.eezy_owns(old.business_id) then
 if not public.eezy_staff_paid(old.business_id) or old.assigned_to<>auth.uid() or old.status<>'confirmed' or new.status<>'completed' or (to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') then raise exception 'Only assigned appointment completion is permitted' using errcode='42501';end if;
 end if;
 return new;
end $$;
create function eezy_private.cancel_reservation(appointment uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Login required' using errcode='42501';end if;
 update public.eezy_appointments a set status='cancelled' where a.id=appointment and a.status in ('requested','confirmed') and a.starts_at>now()+interval '1 hour' and exists(select 1 from eezy_private.customer_reservations cr where cr.appointment_id=a.id and cr.customer_id=auth.uid());
 return found;
end $$;
-- Narrow API wrappers; internal helper is not exposed.
grant usage on schema eezy_private to anon,authenticated;
revoke all on function eezy_private.public_booking_roster(text),eezy_private.booking_slots(text,uuid,date),eezy_private.request_booking(text,uuid,timestamptz,text,text,uuid,boolean),eezy_private.my_reservations(),eezy_private.cancel_reservation(uuid) from public,anon,authenticated;
grant execute on function eezy_private.public_booking_roster(text),eezy_private.booking_slots(text,uuid,date) to anon,authenticated;
grant execute on function eezy_private.request_booking(text,uuid,timestamptz,text,text,uuid,boolean),eezy_private.my_reservations(),eezy_private.cancel_reservation(uuid) to authenticated;
create function public.eezy_public_booking_roster(studio text) returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.public_booking_roster(studio)$$;
create function public.eezy_booking_slots(studio text,roster uuid,day date) returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.booking_slots(studio,roster,day)$$;
create function public.eezy_request_booking(studio text,roster uuid,starts timestamptz,customer_name text,phone text,look uuid,consent boolean) returns uuid language sql security invoker set search_path='' as $$select eezy_private.request_booking(studio,roster,starts,customer_name,phone,look,consent)$$;
create function public.eezy_my_reservations() returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.my_reservations()$$;
create function public.eezy_cancel_reservation(appointment uuid) returns boolean language sql security invoker set search_path='' as $$select eezy_private.cancel_reservation(appointment)$$;
revoke all on function public.eezy_public_booking_roster(text),public.eezy_booking_slots(text,uuid,date),public.eezy_request_booking(text,uuid,timestamptz,text,text,uuid,boolean),public.eezy_my_reservations(),public.eezy_cancel_reservation(uuid) from public,anon,authenticated;
grant execute on function public.eezy_public_booking_roster(text),public.eezy_booking_slots(text,uuid,date) to anon,authenticated;
grant execute on function public.eezy_request_booking(text,uuid,timestamptz,text,text,uuid,boolean),public.eezy_my_reservations(),public.eezy_cancel_reservation(uuid) to authenticated;
commit;