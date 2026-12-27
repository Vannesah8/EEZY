-- Close the trial-date availability gap while preserving active paid accounts and existing status-only updates.
-- Existing functions retain signatures and grants; no table, privileges, data or payment changes.
CREATE OR REPLACE FUNCTION eezy_private.booking_slots(studio text, roster uuid, day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record; h record; result jsonb;
begin
 if day<(now() at time zone 'Africa/Nairobi')::date or day>(now() at time zone 'Africa/Nairobi')::date+30 then return '[]';end if;
 select * into r from eezy_private.eligible_roster(studio) where roster_id=roster;
 if not found then return '[]';end if;
 if exists(select 1 from public.eezy_subscriptions sub where sub.business_id=r.business_id and sub.status='trial' and (sub.current_period_end is null or day>sub.current_period_end)) then return '[]';end if;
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
end $function$;

CREATE OR REPLACE FUNCTION public.eezy_validate_schedule() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $function$
declare ls timestamp:=new.starts_at at time zone 'Africa/Nairobi';le timestamp:=new.ends_at at time zone 'Africa/Nairobi';h record;
begin
 if exists(select 1 from public.eezy_subscriptions sub where sub.business_id=new.business_id and sub.status='trial' and (sub.current_period_end is null or ls::date>sub.current_period_end)) then
  raise exception 'Appointment exceeds trial period';
 end if;
 select * into h from eezy_private.effective_hours(new.business_id,new.assigned_to,ls::date);
 if not h.is_open or ls::date<>le::date or ls::time<h.opens_at or le::time>h.closes_at then raise exception 'Outside technician availability';end if;
 return new;
end $function$;
