begin;
alter table public.eezy_services add column required_deposit_kes integer not null default 0 check(required_deposit_kes between 0 and price_kes);
grant select(required_deposit_kes) on public.eezy_services to anon;
grant update(required_deposit_kes) on public.eezy_services to authenticated;
alter table public.eezy_booking_details add column required_deposit_kes integer not null default 0 check(required_deposit_kes between 0 and price_kes);
-- Snapshot the deposit requirement from the chosen service, not customer input.
create function public.eezy_deposit_snapshot() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 select s.required_deposit_kes into new.required_deposit_kes from public.eezy_services s where s.business_id=new.business_id and s.id=new.service_id;
 if not found then raise exception 'Service unavailable';end if;
 return new;
end $$;
revoke all on function public.eezy_deposit_snapshot() from public,anon,authenticated;
create trigger eezy_deposit_snapshot before insert on public.eezy_booking_details for each row execute function public.eezy_deposit_snapshot();
-- The employer may only confirm a deposit-required appointment once enough money is approved.
create function public.eezy_confirm_deposit_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare req integer;paid bigint;
begin
 if new.status='confirmed' and old.status is distinct from new.status then
 select required_deposit_kes into req from public.eezy_booking_details where appointment_id=new.id;
 if req is null then raise exception 'Appointment details required';end if;
 select coalesce(sum(case kind when 'refund' then -amount_kes else amount_kes end),0) into paid from public.eezy_receipts where appointment_id=new.id and status='approved';
 if paid<req then raise exception 'Approve the required deposit before confirming';end if;
 end if;
 return new;
end $$;
revoke all on function public.eezy_confirm_deposit_guard() from public,anon,authenticated;
create trigger eezy_confirm_deposit_guard before update of status on public.eezy_appointments for each row execute function public.eezy_confirm_deposit_guard();
create or replace function eezy_private.public_booking_roster(studio text) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',r.roster_id,'service_id',r.service_id,'name',r.public_name,'service',r.service_name,'minutes',r.minutes,'price',r.price_kes,'deposit',s.required_deposit_kes) order by r.service_name,r.public_name),'[]'::jsonb)
 from eezy_private.eligible_roster(studio) r join public.eezy_services s on s.id=r.service_id and s.business_id=r.business_id;
$$;
create function public.eezy_appointment_balances(b uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 with balances as (
 select a.id,a.assigned_to,a.status,d.price_kes,d.required_deposit_kes,coalesce(p.net,0) as approved_paid
 from public.eezy_appointments a join public.eezy_booking_details d on d.appointment_id=a.id
 left join lateral(select sum(case kind when 'refund' then -amount_kes else amount_kes end) net from public.eezy_receipts r where r.appointment_id=a.id and r.status='approved') p on true
 where a.business_id=b and public.eezy_owns(b)
 )
 select jsonb_build_object('completed_value',coalesce(sum(price_kes) filter(where status='completed'),0),
 'completed_outstanding',coalesce(sum(greatest(price_kes-approved_paid,0)) filter(where status='completed'),0),
 'deposit_shortfalls',count(*) filter(where status='requested' and approved_paid<required_deposit_kes),
 'by_worker',coalesce((select jsonb_agg(to_jsonb(x)) from (select assigned_to as worker_id,count(*) filter(where status='completed') as completed,coalesce(sum(price_kes) filter(where status='completed'),0) as completed_value,coalesce(sum(greatest(price_kes-approved_paid,0)) filter(where status='completed'),0) as outstanding from balances group by assigned_to) x),'[]'::jsonb),
 'appointments',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,price_kes,required_deposit_kes,approved_paid from balances order by id limit 1000) x),'[]'::jsonb))
 from balances;
$$;
revoke all on function public.eezy_appointment_balances(uuid) from public,anon,authenticated;
grant execute on function public.eezy_appointment_balances(uuid) to authenticated;
create or replace function eezy_private.my_reservations() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc),'[]'::jsonb) from (
 select a.id,a.starts_at,a.ends_at,a.status,b.name as business,b.slug,d.service_name,d.price_kes,d.look_title,d.required_deposit_kes,
 coalesce((select sum(case x.kind when 'refund' then -x.amount_kes else x.amount_kes end) from public.eezy_receipts x where x.appointment_id=a.id and x.status='approved'),0) as approved_paid,
 exists(select 1 from eezy_private.review_authorship ra where ra.appointment_id=a.id and ra.author_id=auth.uid()) as reviewed
 from eezy_private.customer_reservations cr join public.eezy_appointments a on a.id=cr.appointment_id join public.eezy_businesses b on b.id=a.business_id join public.eezy_booking_details d on d.appointment_id=a.id where cr.customer_id=auth.uid() order by a.starts_at desc limit 100) r;
$$;
commit;