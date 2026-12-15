-- Dedicated EEZY only; run after eezy-workspace-schema.sql.
begin;
create table public.eezy_working_hours(
 business_id uuid not null references public.eezy_businesses(id),
 weekday smallint not null check(weekday between 0 and 6),
 is_open boolean not null default true,
 opens_at time not null,
 closes_at time not null,
 primary key(business_id,weekday),
 check(opens_at<closes_at)
);
create table public.eezy_blocked_dates(
 business_id uuid not null references public.eezy_businesses(id),
 blocked_date date not null,
 primary key(business_id,blocked_date)
);
alter table public.eezy_working_hours enable row level security;
alter table public.eezy_blocked_dates enable row level security;
revoke all on public.eezy_working_hours,public.eezy_blocked_dates from anon,authenticated;
grant select,insert on public.eezy_working_hours,public.eezy_blocked_dates to authenticated;
grant update(is_open,opens_at,closes_at) on public.eezy_working_hours to authenticated;
grant delete on public.eezy_blocked_dates to authenticated;
create policy hours_read on public.eezy_working_hours for select to authenticated using(public.eezy_owns(business_id));
create policy hours_insert on public.eezy_working_hours for insert to authenticated with check(public.eezy_can_operate(business_id));
create policy hours_update on public.eezy_working_hours for update to authenticated using(public.eezy_can_operate(business_id)) with check(public.eezy_can_operate(business_id));
create policy dates_read on public.eezy_blocked_dates for select to authenticated using(public.eezy_owns(business_id));
create policy dates_insert on public.eezy_blocked_dates for insert to authenticated with check(public.eezy_can_operate(business_id));
create policy dates_delete on public.eezy_blocked_dates for delete to authenticated using(public.eezy_can_operate(business_id));
create function public.eezy_save_hours(b uuid,w smallint,o boolean,opening time,closing time) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if not public.eezy_can_operate(b) then raise exception 'Access denied' using errcode='42501'; end if;
 insert into public.eezy_working_hours(business_id,weekday,is_open,opens_at,closes_at) values(b,w,o,opening,closing)
 on conflict(business_id,weekday) do update set is_open=excluded.is_open,opens_at=excluded.opens_at,closes_at=excluded.closes_at;
end $$;
revoke all on function public.eezy_save_hours(uuid,smallint,boolean,time,time) from public,anon;
grant execute on function public.eezy_save_hours(uuid,smallint,boolean,time,time) to authenticated;
-- Default hours are Mon-Sat 09:00–18:00; technicians may override each day.
create function public.eezy_validate_schedule() returns trigger
language plpgsql security invoker set search_path='' as $$
declare local_start timestamp:=new.starts_at at time zone 'Africa/Nairobi'; local_end timestamp:=new.ends_at at time zone 'Africa/Nairobi'; w smallint; h public.eezy_working_hours%rowtype; opened boolean; opening time; closing time;
begin
 if not public.eezy_can_operate(new.business_id) then raise exception 'Access denied' using errcode='42501'; end if;
 w:=extract(dow from local_start)::smallint;
 select * into h from public.eezy_working_hours where business_id=new.business_id and weekday=w;
 if found then opened:=h.is_open;opening:=h.opens_at;closing:=h.closes_at;
 else opened:=w<>0;opening:=time '09:00';closing:=time '18:00'; end if;
 if not opened or local_start::date<>local_end::date or local_start::time<opening or local_end::time>closing or exists(select 1 from public.eezy_blocked_dates where business_id=new.business_id and blocked_date=local_start::date) then
 raise exception 'Outside business availability';
 end if;
 return new;
end $$;
revoke all on function public.eezy_validate_schedule() from public,anon,authenticated;
create trigger eezy_schedule_guard before insert or update of starts_at,ends_at on public.eezy_appointments for each row execute function public.eezy_validate_schedule();
-- Exact daily appointment count and cash totals.
create or replace function public.eezy_daily_totals(b uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'income',coalesce(sum(amount_kes) filter(where kind='income'),0),
 'expenses',coalesce(sum(amount_kes) filter(where kind='expense'),0),
 'appointments',(select count(*) from public.eezy_appointments where business_id=b and public.eezy_owns(b) and status not in ('cancelled','no_show') and (starts_at at time zone 'Africa/Nairobi')::date=(now() at time zone 'Africa/Nairobi')::date))
 from public.eezy_cash_entries where business_id=b and public.eezy_owns(b) and entry_date=(now() at time zone 'Africa/Nairobi')::date;
$$;
commit;
