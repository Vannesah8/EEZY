-- Additive team foundation. Employees join a paid business using their verified account ID.
begin;
alter table public.eezy_businesses add constraint eezy_business_employer_key unique(id,technician_id);
create table public.eezy_team_members(
 business_id uuid not null,
 employer_id uuid not null,
 user_id uuid not null references auth.users(id),
 display_name text not null check(char_length(trim(display_name)) between 1 and 100),
 status text not null default 'invited' check(status in ('invited','active','removed')),
 created_at timestamptz not null default now(),
 primary key(business_id,user_id),
 foreign key(business_id,employer_id) references public.eezy_businesses(id,technician_id),
 check(user_id<>employer_id)
);
alter table public.eezy_team_members enable row level security;
revoke all on public.eezy_team_members from public,anon,authenticated;
grant select,insert(business_id,employer_id,user_id,display_name),update(status) on public.eezy_team_members to authenticated;
create policy team_read on public.eezy_team_members for select to authenticated using(employer_id=auth.uid() or user_id=auth.uid());
create policy team_invite on public.eezy_team_members for insert to authenticated with check(employer_id=auth.uid() and status='invited' and public.eezy_can_operate(business_id));
create policy team_accept on public.eezy_team_members for update to authenticated using(user_id=auth.uid() and status='invited') with check(user_id=auth.uid() and status='active');
create policy team_remove on public.eezy_team_members for update to authenticated using(employer_id=auth.uid()) with check(employer_id=auth.uid() and status='removed');
create index eezy_team_user_idx on public.eezy_team_members(user_id,business_id);
create policy business_staff_read on public.eezy_businesses for select to authenticated using(exists(select 1 from public.eezy_team_members m where m.business_id=id and m.user_id=auth.uid() and m.status='active'));
create function public.eezy_staff_paid(b uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.eezy_team_members m where m.business_id=b and m.user_id=auth.uid() and m.status='active')
 and exists(select 1 from public.eezy_subscriptions s where s.business_id=b and s.status='active' and s.current_period_end >= (now() at time zone 'Africa/Nairobi')::date);
$$;
revoke all on function public.eezy_staff_paid(uuid) from public,anon;
grant execute on function public.eezy_staff_paid(uuid) to authenticated;
alter table public.eezy_appointments add column assigned_to uuid references auth.users(id);
update public.eezy_appointments a set assigned_to=b.technician_id from public.eezy_businesses b where b.id=a.business_id;
alter table public.eezy_appointments alter column assigned_to set not null;
-- The owner remains the default technician for existing solo workflow.
create function public.eezy_assignment_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare employer uuid;
begin
 select technician_id into employer from public.eezy_businesses where id=new.business_id;
 if new.assigned_to is null then new.assigned_to:=employer; end if;
 if new.assigned_to is distinct from employer and not exists(select 1 from public.eezy_team_members m where m.business_id=new.business_id and m.user_id=new.assigned_to and m.status='active') then raise exception 'Technician not active in this business'; end if;
 return new;
end $$;
revoke all on function public.eezy_assignment_guard() from public,anon,authenticated;
create trigger eezy_assignment_guard before insert or update of assigned_to on public.eezy_appointments for each row execute function public.eezy_assignment_guard();
-- Replace business-wide overlap exclusion with individual worker exclusion.
set local search_path=public,extensions;
alter table public.eezy_appointments drop constraint eezy_no_overlapping_appointments;
alter table public.eezy_appointments add constraint eezy_no_overlapping_technician exclude using gist(assigned_to with =,tstzrange(starts_at,ends_at,'[)') with &&) where(status in ('requested','confirmed','completed'));
grant update(assigned_to) on public.eezy_appointments to authenticated;
drop policy appointment_read on public.eezy_appointments;
create policy appointment_read on public.eezy_appointments for select to authenticated using(public.eezy_owns(business_id) or exists(select 1 from public.eezy_owners where user_id=auth.uid()) or (assigned_to=auth.uid() and public.eezy_staff_paid(business_id)));
create policy staff_complete on public.eezy_appointments for update to authenticated using(assigned_to=auth.uid() and status='confirmed' and public.eezy_staff_paid(business_id)) with check(assigned_to=auth.uid() and status='completed' and public.eezy_staff_paid(business_id));
-- Staff may complete only their assigned confirmed appointments, not change assignment or other fields.
create function public.eezy_staff_update_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not public.eezy_owns(old.business_id) then
 if not public.eezy_staff_paid(old.business_id) or old.assigned_to<>auth.uid() or old.status<>'confirmed' or new.status<>'completed' or (to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') then raise exception 'Only assigned appointment completion is permitted' using errcode='42501';end if;
 end if;
 return new;
end $$;
revoke all on function public.eezy_staff_update_guard() from public,anon,authenticated;
create trigger eezy_staff_update_guard before update on public.eezy_appointments for each row execute function public.eezy_staff_update_guard();
create policy staff_detail_read on public.eezy_booking_details for select to authenticated using(public.eezy_staff_paid(business_id) and exists(select 1 from public.eezy_appointments a where a.id=appointment_id and a.business_id=eezy_booking_details.business_id and a.assigned_to=auth.uid()));
create policy staff_client_read on public.eezy_clients for select to authenticated using(public.eezy_staff_paid(business_id) and exists(select 1 from public.eezy_booking_details d where d.client_id=eezy_clients.id and d.business_id=eezy_clients.business_id));
-- Atomic appointment creation assigned to the selected worker. Only employer can create.
create function public.eezy_create_team_appointment(b uuid,c uuid,s uuid,starts timestamptz,worker uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare svc public.eezy_services%rowtype; aid uuid;
begin
 if not public.eezy_can_operate(b) then raise exception 'Access denied' using errcode='42501';end if;
 if starts<=now() or starts>now()+interval '365 days' then raise exception 'Invalid appointment date';end if;
 select * into svc from public.eezy_services where business_id=b and id=s and active;
 if not found then raise exception 'Service unavailable';end if;
 if not exists(select 1 from public.eezy_clients where business_id=b and id=c) then raise exception 'Client unavailable';end if;
 insert into public.eezy_appointments(business_id,starts_at,ends_at,assigned_to) values(b,starts,starts+make_interval(mins=>svc.minutes),worker) returning id into aid;
 insert into public.eezy_booking_details(appointment_id,business_id,client_id,service_id,service_name,price_kes) values(aid,b,c,s,svc.name,svc.price_kes);
 return aid;
end $$;
revoke all on function public.eezy_create_team_appointment(uuid,uuid,uuid,timestamptz,uuid) from public,anon;
grant execute on function public.eezy_create_team_appointment(uuid,uuid,uuid,timestamptz,uuid) to authenticated;
-- Append-only activity ledger, writeable only by internal triggers.
create schema if not exists eezy_private;
revoke all on schema eezy_private from public,anon,authenticated;
create table public.eezy_activity(
 id bigint generated always as identity primary key,
 business_id uuid not null references public.eezy_businesses(id),
 actor_id uuid references auth.users(id),
 event text not null,
 object_id text not null,
 before_state jsonb,
 after_state jsonb,
 occurred_at timestamptz not null default now()
);
alter table public.eezy_activity enable row level security;
revoke all on public.eezy_activity from public,anon,authenticated;
grant select on public.eezy_activity to authenticated;
create policy employer_activity_read on public.eezy_activity for select to authenticated using(public.eezy_owns(business_id));
create index eezy_activity_business_time_idx on public.eezy_activity(business_id,occurred_at desc);
create function eezy_private.log_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare j jsonb:=to_jsonb(new); o jsonb; k text;
begin
 if tg_op='UPDATE' then o:=to_jsonb(old);end if;
 k:=coalesce(j->>'id',j->>'user_id',j->>'appointment_id');
 -- Strip contact information and free text. Retain status, assignment and amounts.
 insert into public.eezy_activity(business_id,actor_id,event,object_id,before_state,after_state)
 values((j->>'business_id')::uuid,auth.uid(),tg_table_name||':'||lower(tg_op),k,
 case when o is null then null else jsonb_strip_nulls(jsonb_build_object('status',o->'status','assigned_to',o->'assigned_to','price_kes',o->'price_kes','deposit_kes',o->'deposit_kes','amount_kes',o->'amount_kes')) end,
 jsonb_strip_nulls(jsonb_build_object('status',j->'status','assigned_to',j->'assigned_to','price_kes',j->'price_kes','deposit_kes',j->'deposit_kes','amount_kes',j->'amount_kes')));
 return new;
end $$;
revoke all on function eezy_private.log_activity() from public,anon,authenticated;
create trigger eezy_log_appointment after insert or update on public.eezy_appointments for each row execute function eezy_private.log_activity();
create trigger eezy_log_member after insert or update on public.eezy_team_members for each row execute function eezy_private.log_activity();
create trigger eezy_log_deposit after insert or update on public.eezy_booking_details for each row execute function eezy_private.log_activity();
create trigger eezy_log_cash after insert on public.eezy_cash_entries for each row execute function eezy_private.log_activity();
commit;
