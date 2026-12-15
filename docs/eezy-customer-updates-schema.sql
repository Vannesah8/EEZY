begin;
create function eezy_private.customer_updates() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.occurred_at desc),'[]'::jsonb) from (
 select e.id,e.occurred_at,a.id as appointment_id,b.name as business,d.service_name,
 case when e.event='eezy_appointments:insert' then 'Appointment requested'
 when e.event='eezy_appointments:update' and e.before_state->>'status' is distinct from e.after_state->>'status' then 'Appointment status: '||replace(e.after_state->>'status','_',' ')
 when e.event='eezy_appointments:update' then 'Appointment time changed'
 when e.event='eezy_booking_details:update' then 'Appointment price updated'
 when e.event='eezy_receipts:update' and e.after_state->>'status'='approved' then 'Payment approved by business'
 when e.event='eezy_receipts:insert' and e.after_state->>'status'='approved' then 'Refund recorded by business'
 end as message
 from eezy_private.customer_reservations cr join public.eezy_appointments a on a.id=cr.appointment_id
 join public.eezy_businesses b on b.id=a.business_id join public.eezy_booking_details d on d.appointment_id=a.id
 join public.eezy_activity e on e.business_id=a.business_id and (
 (e.event in ('eezy_appointments:insert','eezy_appointments:update','eezy_booking_details:update') and e.object_id=a.id::text)
 or (e.event in ('eezy_receipts:update','eezy_receipts:insert') and exists(select 1 from public.eezy_receipts r where r.appointment_id=a.id and r.id::text=e.object_id)))
 where cr.customer_id=auth.uid() and (
 e.event='eezy_appointments:insert'
 or (e.event='eezy_appointments:update' and (e.before_state->>'status' is distinct from e.after_state->>'status' or e.before_state->>'starts_at' is distinct from e.after_state->>'starts_at'))
 or (e.event='eezy_booking_details:update' and e.before_state->>'price_kes' is distinct from e.after_state->>'price_kes')
 or (e.event='eezy_receipts:update' and e.after_state->>'status'='approved' and e.before_state->>'status' is distinct from e.after_state->>'status')
 or (e.event='eezy_receipts:insert' and e.after_state->>'status'='approved'))
 order by e.occurred_at desc,e.id desc limit 50
 ) x;
$$;
revoke all on function eezy_private.customer_updates() from public,anon,authenticated;
grant execute on function eezy_private.customer_updates() to authenticated;
create function public.eezy_customer_updates() returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.customer_updates()$$;
revoke all on function public.eezy_customer_updates() from public,anon,authenticated;
grant execute on function public.eezy_customer_updates() to authenticated;
commit;