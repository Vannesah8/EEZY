begin;
create table public.eezy_tech_hours(
 business_id uuid not null references public.eezy_businesses(id),
 worker_id uuid not null references auth.users(id),
 weekday smallint not null check(weekday between 0 and 6),
 is_open boolean not null default true,
 opens_at time not null,
 closes_at time not null,
 primary key(business_id,worker_id,weekday),
 check(opens_at<closes_at)
);
create table public.eezy_tech_days_off(
 business_id uuid not null references public.eezy_businesses(id),
 worker_id uuid not null references auth.users(id),
 blocked_date date not null,
 primary key(business_id,worker_id,blocked_date)
);
alter table public.eezy_tech_hours enable row level security;
alter table public.eezy_tech_days_off enable row level security;
revoke all on public.eezy_tech_hours,public.eezy_tech_days_off from public,anon,authenticated;
grant select,insert,delete on public.eezy_tech_hours,public.eezy_tech_days_off to authenticated;
grant update(is_open,opens_at,closes_at) on public.eezy_tech_hours to authenticated;
create policy tech_hours_read on public.eezy_tech_hours for select to authenticated using(public.eezy_owns(business_id) or (worker_id=auth.uid() and public.eezy_staff_paid(business_id)));
create policy tech_days_read on public.eezy_tech_days_off for select to authenticated using(public.eezy_owns(business_id) or (worker_id=auth.uid() and public.eezy_staff_paid(business_id)));
create policy tech_hours_insert on public.eezy_tech_hours for insert to authenticated with check(public.eezy_can_operate(business_id) and (worker_id=auth.uid() or exists(select 1 from public.eezy_team_members m where m.business_id=eezy_tech_hours.business_id and m.user_id=worker_id and m.status='active')));
create policy tech_hours_update on public.eezy_tech_hours for update to authenticated using(public.eezy_owns(business_id)) with check(public.eezy_can_operate(business_id));
create policy tech_hours_delete on public.eezy_tech_hours for delete to authenticated using(public.eezy_can_operate(business_id));
create policy tech_days_insert on public.eezy_tech_days_off for insert to authenticated with check(public.eezy_can_operate(business_id) and (worker_id=auth.uid() or exists(select 1 from public.eezy_team_members m where m.business_id=eezy_tech_days_off.business_id and m.user_id=worker_id and m.status='active')));
create policy tech_days_delete on public.eezy_tech_days_off for delete to authenticated using(public.eezy_can_operate(business_id));
create function eezy_private.effective_hours(b uuid,worker uuid,day date) returns table(is_open boolean,opens_at time,closes_at time)
language plpgsql stable security invoker set search_path='' as $$
declare w smallint:=extract(dow from day)::smallint; bh public.eezy_working_hours%rowtype; th public.eezy_tech_hours%rowtype;
begin
 select * into bh from public.eezy_working_hours x where x.business_id=b and x.weekday=w;
 if not found then bh.is_open:=w<>0;bh.opens_at:=time '09:00';bh.closes_at:=time '18:00';end if;
 select * into th from public.eezy_tech_hours x where x.business_id=b and x.worker_id=worker and x.weekday=w;
 if not found then th.is_open:=true;th.opens_at:=bh.opens_at;th.closes_at:=bh.closes_at;end if;
 opens_at:=greatest(bh.opens_at,th.opens_at);closes_at:=least(bh.closes_at,th.closes_at);
 is_open:=bh.is_open and th.is_open and opens_at<closes_at and not exists(select 1 from public.eezy_blocked_dates x where x.business_id=b and x.blocked_date=day) and not exists(select 1 from public.eezy_tech_days_off x where x.business_id=b and x.worker_id=worker and x.blocked_date=day);
 return next;
end $$;
revoke all on function eezy_private.effective_hours(uuid,uuid,date) from public,anon,authenticated;
grant execute on function eezy_private.effective_hours(uuid,uuid,date) to authenticated;
create or replace function public.eezy_validate_schedule() returns trigger language plpgsql security invoker set search_path='' as $$
declare ls timestamp:=new.starts_at at time zone 'Africa/Nairobi';le timestamp:=new.ends_at at time zone 'Africa/Nairobi';h record;
begin
 select * into h from eezy_private.effective_hours(new.business_id,new.assigned_to,ls::date);
 if not h.is_open or ls::date<>le::date or ls::time<h.opens_at or le::time>h.closes_at then raise exception 'Outside technician availability';end if;
 return new;
end $$;
drop trigger eezy_schedule_guard on public.eezy_appointments;
create trigger eezy_schedule_guard before insert or update of starts_at,ends_at,assigned_to on public.eezy_appointments for each row execute function public.eezy_validate_schedule();
create or replace function eezy_private.booking_slots(studio text,roster uuid,day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r record; h record; result jsonb;
begin
 if day<(now() at time zone 'Africa/Nairobi')::date or day>(now() at time zone 'Africa/Nairobi')::date+30 then return '[]';end if;
 select * into r from eezy_private.eligible_roster(studio) where roster_id=roster;
 if not found then return '[]';end if;
 select * into h from eezy_private.effective_hours(r.business_id,r.worker_id,day);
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
create function eezy_private.reschedule_reservation(appointment uuid,starts timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
declare a public.eezy_appointments%rowtype; d public.eezy_booking_details%rowtype; u uuid:=auth.uid(); customer uuid; owner_ok boolean; h record; local_start timestamp; duration interval; r record;
begin
 if u is null or starts is null then raise exception 'Login required' using errcode='42501';end if;
 select customer_id into customer from eezy_private.customer_reservations where appointment_id=appointment;
 if customer is not null then perform pg_advisory_xact_lock(hashtextextended(customer::text,0));end if;
 select * into a from public.eezy_appointments where id=appointment for update;
 if not found or a.status not in ('requested','confirmed') or a.starts_at<=now() then raise exception 'Appointment unavailable';end if;
 owner_ok:=public.eezy_can_operate(a.business_id);
 if not owner_ok and (customer is distinct from u or a.starts_at<=now()+interval '1 hour') then raise exception 'Access denied' using errcode='42501';end if;
 if starts<=now()+interval '30 minutes' or (starts at time zone 'Africa/Nairobi')::date>(now() at time zone 'Africa/Nairobi')::date+30 then raise exception 'Invalid new appointment time';end if;
 select * into d from public.eezy_booking_details where appointment_id=a.id;
 if not found then raise exception 'Appointment details missing';end if;
 if not owner_ok then
 select x.* into r from public.eezy_storefronts f cross join lateral eezy_private.eligible_roster(f.slug) x where f.business_id=a.business_id and x.worker_id=a.assigned_to and x.service_id=d.service_id limit 1;
 if not found then raise exception 'Contact the business to reschedule';end if;
 end if;
 if not exists(select 1 from public.eezy_businesses b where b.id=a.business_id and (b.technician_id=a.assigned_to or exists(select 1 from public.eezy_team_members m where m.business_id=b.id and m.user_id=a.assigned_to and m.status='active'))) then raise exception 'Technician no longer active';end if;
 duration:=a.ends_at-a.starts_at;
 local_start:=starts at time zone 'Africa/Nairobi';
 select * into h from eezy_private.effective_hours(a.business_id,a.assigned_to,local_start::date);
 if not h.is_open or mod(extract(epoch from local_start::time-h.opens_at)::numeric,900)<>0 then raise exception 'Choose a valid 15-minute start';end if;
 if customer is not null and exists(select 1 from eezy_private.customer_reservations cr join public.eezy_appointments ap on ap.id=cr.appointment_id where cr.customer_id=customer and ap.id<>a.id and ap.status in ('requested','confirmed') and ap.starts_at<starts+duration and ap.ends_at>starts) then raise exception 'Customer already has an appointment then';end if;
 update public.eezy_appointments set starts_at=starts,ends_at=starts+duration,status=case when owner_ok then a.status else 'requested' end where id=a.id;
 return true;
end $$;
revoke all on function eezy_private.reschedule_reservation(uuid,timestamptz) from public,anon,authenticated;
grant execute on function eezy_private.reschedule_reservation(uuid,timestamptz) to authenticated;
create function public.eezy_reschedule_reservation(appointment uuid,starts timestamptz) returns boolean language sql security invoker set search_path='' as $$select eezy_private.reschedule_reservation(appointment,starts)$$;
revoke all on function public.eezy_reschedule_reservation(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.eezy_reschedule_reservation(uuid,timestamptz) to authenticated;
-- Include schedule changes in the existing append-only log.
create or replace function eezy_private.log_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare j jsonb:=to_jsonb(new);o jsonb;k text;
begin
 if tg_op='UPDATE' then o:=to_jsonb(old);end if;
 k:=coalesce(j->>'id',j->>'user_id',j->>'appointment_id');
 insert into public.eezy_activity(business_id,actor_id,event,object_id,before_state,after_state)
 values((j->>'business_id')::uuid,auth.uid(),tg_table_name||':'||lower(tg_op),k,
 case when o is null then null else jsonb_strip_nulls(jsonb_build_object('status',o->'status','assigned_to',o->'assigned_to','price_kes',o->'price_kes','deposit_kes',o->'deposit_kes','amount_kes',o->'amount_kes','starts_at',o->'starts_at','ends_at',o->'ends_at')) end,
 jsonb_strip_nulls(jsonb_build_object('status',j->'status','assigned_to',j->'assigned_to','price_kes',j->'price_kes','deposit_kes',j->'deposit_kes','amount_kes',j->'amount_kes','starts_at',j->'starts_at','ends_at',j->'ends_at')));
 return new;
end $$;
commit;