-- Exact SQL recorded in the connected EEZY project migration history.
create table eezy_private.whatsapp_verified_contacts (
 user_id uuid not null references auth.users(id) on delete cascade,
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),
 verified_at timestamptz not null default now(), revoked_at timestamptz,
 primary key(user_id,phone)
);
alter table eezy_private.whatsapp_verified_contacts enable row level security;
revoke all on eezy_private.whatsapp_verified_contacts from public,anon,authenticated;
alter table eezy_private.whatsapp_outbox drop constraint whatsapp_outbox_state_check;
alter table eezy_private.whatsapp_outbox add constraint whatsapp_outbox_state_check check(state in ('queued','cancelled','sent','review','sending')),
 add column claim_token uuid, add column lease_until timestamptz, add column claimed_at timestamptz, add column provider_message_id text;
create unique index eezy_wa_provider_message on eezy_private.whatsapp_outbox(provider_message_id) where provider_message_id is not null;
create index eezy_wa_due_queue on eezy_private.whatsapp_outbox(due_at,id) where state='queued';
create index eezy_wa_claimed_at on eezy_private.whatsapp_outbox(claimed_at) where claimed_at is not null;
-- The destination is derived from the appointment's current contact, consent and independently verified ownership.
create function eezy_private.whatsapp_destination(i bigint,t uuid) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('phone',cl.phone,'business',coalesce(nullif(f.display_name,''),b.name),'startsAt',a.starts_at,'kind',o.kind)
from eezy_private.whatsapp_outbox o join public.eezy_appointments a on a.id=o.appointment_id
join eezy_private.whatsapp_preferences p on p.appointment_id=a.id and p.enabled
join eezy_private.customer_reservations c on c.appointment_id=a.id
join public.eezy_booking_details d on d.appointment_id=a.id and d.business_id=a.business_id
join public.eezy_clients cl on cl.id=d.client_id and cl.business_id=a.business_id
join eezy_private.whatsapp_verified_contacts v on v.user_id=c.customer_id and v.phone=cl.phone and v.revoked_at is null and v.verified_at>now()-interval '90 days'
join public.eezy_businesses b on b.id=a.business_id left join public.eezy_storefronts f on f.business_id=b.id
where o.id=i and o.claim_token=t and o.state='sending' and o.lease_until>now()
and a.status='confirmed' and a.starts_at=o.appointment_start and a.starts_at>now()
and o.due_at>=now()-interval '2 hours' and (o.kind='booking_confirmed' or a.starts_at>now()+interval '1 hour')
$$;
create function eezy_private.claim_whatsapp() returns jsonb language plpgsql security definer set search_path='' as $$
declare cap integer; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('eezy-whatsapp-daily-cap',0));
 select greatest(0,least(5,100-count(*)::integer)) into cap from eezy_private.whatsapp_outbox where claimed_at>=(date_trunc('day',now() at time zone 'Africa/Nairobi') at time zone 'Africa/Nairobi');
 if cap=0 then return '[]'::jsonb;end if;
 with candidates as (
 select o.id from eezy_private.whatsapp_outbox o join public.eezy_appointments a on a.id=o.appointment_id
 join eezy_private.whatsapp_preferences p on p.appointment_id=a.id and p.enabled
 join eezy_private.customer_reservations c on c.appointment_id=a.id
 join public.eezy_booking_details d on d.appointment_id=a.id and d.business_id=a.business_id
 join public.eezy_clients cl on cl.id=d.client_id and cl.business_id=a.business_id
 join eezy_private.whatsapp_verified_contacts v on v.user_id=c.customer_id and v.phone=cl.phone and v.revoked_at is null and v.verified_at>now()-interval '90 days'
 where o.state='queued' and o.due_at between now()-interval '2 hours' and now()
 and a.status='confirmed' and a.starts_at=o.appointment_start and a.starts_at>now()
 and (o.kind='booking_confirmed' or a.starts_at>now()+interval '1 hour')
 order by o.due_at,o.id limit cap for update of o skip locked
 ),claimed as (update eezy_private.whatsapp_outbox o set state='sending',claim_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',claimed_at=now() from candidates c where o.id=c.id returning o.id,o.claim_token)
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'token',claim_token)),'[]'::jsonb) into result from claimed;
 return result;
end $$;
create function eezy_private.finish_whatsapp(i bigint,t uuid,outcome text,message_id text default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if outcome is null or outcome not in ('sent','review','cancelled') or (outcome='sent' and (message_id is null or length(message_id) not between 1 and 512)) then raise exception 'Invalid dispatch outcome';end if;
 update eezy_private.whatsapp_outbox set state=outcome,provider_message_id=case when outcome='sent' then message_id else null end,lease_until=null,claim_token=null where id=i and claim_token=t and state='sending' and lease_until>now();
 return found;
end $$;
create function eezy_private.integration_maintenance() returns jsonb language plpgsql security invoker set search_path='' as $$
declare p integer;w integer;stale integer;
begin
 update eezy_private.platform_payment_intents set state=case when provider_checkout_id like 'reserved:%' or state='review' then 'review' else 'expired' end where environment='sandbox' and expires_at<=now() and state='pending';
 get diagnostics p=row_count;
 update eezy_private.whatsapp_outbox set state='review',claim_token=null,lease_until=null where state='sending' and lease_until<=now();get diagnostics w=row_count;
 update eezy_private.whatsapp_outbox set state='cancelled' where state='queued' and (due_at<now()-interval '2 hours' or appointment_start<=now() or (kind='appointment_reminder' and appointment_start<=now()+interval '1 hour'));get diagnostics stale=row_count;
 return jsonb_build_object('expired_sandbox_payments',p,'uncertain_messages',w,'stale_messages',stale);
end $$;
revoke all on function eezy_private.whatsapp_destination(bigint,uuid),eezy_private.claim_whatsapp(),eezy_private.finish_whatsapp(bigint,uuid,text,text),eezy_private.integration_maintenance() from public,anon,authenticated;
grant execute on function eezy_private.whatsapp_destination(bigint,uuid),eezy_private.claim_whatsapp(),eezy_private.finish_whatsapp(bigint,uuid,text,text) to service_role;
create function public.eezy_claim_whatsapp() returns jsonb language sql security invoker set search_path='' as $$select eezy_private.claim_whatsapp()$$;
create function public.eezy_whatsapp_destination(i bigint,t uuid) returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.whatsapp_destination(i,t)$$;
create function public.eezy_finish_whatsapp(i bigint,t uuid,outcome text,message_id text default null) returns boolean language sql security invoker set search_path='' as $$select eezy_private.finish_whatsapp(i,t,outcome,message_id)$$;
revoke all on function public.eezy_claim_whatsapp(),public.eezy_whatsapp_destination(bigint,uuid),public.eezy_finish_whatsapp(bigint,uuid,text,text) from public,anon,authenticated;
grant execute on function public.eezy_claim_whatsapp(),public.eezy_whatsapp_destination(bigint,uuid),public.eezy_finish_whatsapp(bigint,uuid,text,text) to service_role;
select cron.schedule('eezy-integration-maintenance','3,13,23,33,43,53 * * * *','select eezy_private.integration_maintenance();');
