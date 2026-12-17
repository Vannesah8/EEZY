-- Exact SQL recorded in the connected EEZY project migration history.
alter table eezy_private.platform_payment_intents add column initiated_by uuid references auth.users(id) on delete restrict, add column merchant_request_id text;
create index eezy_intent_initiator on eezy_private.platform_payment_intents(initiated_by);
create index eezy_intent_pending on eezy_private.platform_payment_intents(business_id,provider,environment,expires_at) where state in ('pending','review');
grant usage on schema eezy_private to service_role;
create function eezy_private.reserve_daraja_sandbox(b uuid,u uuid,amount integer) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid:=gen_random_uuid();
begin
 if not exists(select 1 from public.eezy_businesses x join public.eezy_subscriptions s on s.business_id=x.id join auth.users au on au.id=x.technician_id where x.id=b and x.technician_id=u and au.email_confirmed_at is not null and s.monthly_kes=amount and s.status<>'cancelled') then raise exception 'Invalid sandbox account';end if;
 perform pg_advisory_xact_lock(hashtextextended('eezy-daraja-sandbox:'||b::text,0));
 if exists(select 1 from eezy_private.platform_payment_intents where business_id=b and provider='daraja' and environment='sandbox' and state in ('pending','review') and expires_at>now()) then raise exception 'Existing sandbox request';end if;
 insert into eezy_private.platform_payment_intents(id,business_id,provider,environment,amount_kes,provider_checkout_id,initiated_by,expires_at) values(i,b,'daraja','sandbox',amount,'reserved:'||i::text,u,now()+interval '1 hour');
 return i;
end $$;
create function eezy_private.bind_daraja_sandbox(i uuid,b uuid,u uuid,checkout text,merchant text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if checkout is null or merchant is null or length(checkout) not between 1 and 128 or length(merchant) not between 1 and 128 or checkout like 'reserved:%' then raise exception 'Invalid provider identifiers';end if;
 update eezy_private.platform_payment_intents set provider_checkout_id=checkout,merchant_request_id=merchant where id=i and business_id=b and initiated_by=u and provider='daraja' and environment='sandbox' and state='pending' and provider_checkout_id='reserved:'||i::text and expires_at>now();
 return found;
end $$;
create function eezy_private.finish_daraja_sandbox(i uuid,b uuid,u uuid,checkout text,merchant text,outcome text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if outcome is null or outcome not in ('verified','failed','review') then raise exception 'Invalid sandbox outcome';end if;
 update eezy_private.platform_payment_intents set state=outcome where id=i and business_id=b and initiated_by=u and provider='daraja' and environment='sandbox' and state='pending' and expires_at>now() and ((outcome='review' and provider_checkout_id='reserved:'||i::text) or (provider_checkout_id=checkout and merchant_request_id=merchant));
 if found then return true;end if;
 return exists(select 1 from eezy_private.platform_payment_intents where id=i and business_id=b and initiated_by=u and provider='daraja' and environment='sandbox' and provider_checkout_id=checkout and merchant_request_id=merchant and state=outcome);
end $$;
create function eezy_private.get_daraja_sandbox(b uuid,u uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'checkoutId',provider_checkout_id,'merchantId',merchant_request_id,'amount',amount_kes,'expires',extract(epoch from expires_at)*1000,'state',state) from eezy_private.platform_payment_intents where business_id=b and initiated_by=u and provider='daraja' and environment='sandbox' and expires_at>now() order by created_at desc limit 1
$$;
revoke all on function eezy_private.reserve_daraja_sandbox(uuid,uuid,integer),eezy_private.bind_daraja_sandbox(uuid,uuid,uuid,text,text),eezy_private.finish_daraja_sandbox(uuid,uuid,uuid,text,text,text),eezy_private.get_daraja_sandbox(uuid,uuid) from public,anon,authenticated;
grant execute on function eezy_private.reserve_daraja_sandbox(uuid,uuid,integer),eezy_private.bind_daraja_sandbox(uuid,uuid,uuid,text,text),eezy_private.finish_daraja_sandbox(uuid,uuid,uuid,text,text,text),eezy_private.get_daraja_sandbox(uuid,uuid) to service_role;
create function public.eezy_reserve_daraja_sandbox(b uuid,u uuid,amount integer) returns uuid language sql security invoker set search_path='' as $$select eezy_private.reserve_daraja_sandbox(b,u,amount)$$;
create function public.eezy_bind_daraja_sandbox(i uuid,b uuid,u uuid,checkout text,merchant text) returns boolean language sql security invoker set search_path='' as $$select eezy_private.bind_daraja_sandbox(i,b,u,checkout,merchant)$$;
create function public.eezy_finish_daraja_sandbox(i uuid,b uuid,u uuid,checkout text,merchant text,outcome text) returns boolean language sql security invoker set search_path='' as $$select eezy_private.finish_daraja_sandbox(i,b,u,checkout,merchant,outcome)$$;
create function public.eezy_get_daraja_sandbox(b uuid,u uuid) returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.get_daraja_sandbox(b,u)$$;
revoke all on function public.eezy_reserve_daraja_sandbox(uuid,uuid,integer),public.eezy_bind_daraja_sandbox(uuid,uuid,uuid,text,text),public.eezy_finish_daraja_sandbox(uuid,uuid,uuid,text,text,text),public.eezy_get_daraja_sandbox(uuid,uuid) from public,anon,authenticated;
grant execute on function public.eezy_reserve_daraja_sandbox(uuid,uuid,integer),public.eezy_bind_daraja_sandbox(uuid,uuid,uuid,text,text),public.eezy_finish_daraja_sandbox(uuid,uuid,uuid,text,text,text),public.eezy_get_daraja_sandbox(uuid,uuid) to service_role;
