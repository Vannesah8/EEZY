-- Exact SQL recorded in the connected EEZY project migration history.
create table eezy_private.whatsapp_delivery_events(
 provider_message_id text not null check(length(provider_message_id) between 1 and 512),
 status text not null check(status in ('sent','delivered','read','failed')),
 observed_at timestamptz not null default now(),
 primary key(provider_message_id,status)
);
alter table eezy_private.whatsapp_delivery_events enable row level security;
revoke all on eezy_private.whatsapp_delivery_events from public,anon,authenticated;
create function eezy_private.record_whatsapp_status(message_id text,outcome text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if message_id is null or length(message_id) not between 1 and 512 or outcome is null or outcome not in ('sent','delivered','read','failed') then return false;end if;
 -- Only authenticated provider webhooks from the configured server can write.
 -- Keep early callbacks even if the dispatch acknowledgement has not been recorded.
 insert into eezy_private.whatsapp_delivery_events(provider_message_id,status) values(message_id,outcome) on conflict do nothing;
 return true;
end $$;
revoke all on function eezy_private.record_whatsapp_status(text,text) from public,anon,authenticated;
grant execute on function eezy_private.record_whatsapp_status(text,text) to service_role;
create function public.eezy_record_whatsapp_status(message_id text,outcome text) returns boolean language sql security invoker set search_path='' as $$select eezy_private.record_whatsapp_status(message_id,outcome)$$;
revoke all on function public.eezy_record_whatsapp_status(text,text) from public,anon,authenticated;
grant execute on function public.eezy_record_whatsapp_status(text,text) to service_role;
create function eezy_private.close_privacy(i uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.eezy_owners where user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
 update eezy_private.privacy_requests set state='closed',updated_at=now() where id=i and state='review';return found;
end $$;
revoke all on function eezy_private.close_privacy(uuid) from public,anon,authenticated;
grant execute on function eezy_private.close_privacy(uuid) to authenticated;
create function public.eezy_close_privacy(i uuid) returns boolean language sql security invoker set search_path='' as $$select eezy_private.close_privacy(i)$$;
revoke all on function public.eezy_close_privacy(uuid) from public,anon,authenticated;
grant execute on function public.eezy_close_privacy(uuid) to authenticated;
create index eezy_privacy_open_created on eezy_private.privacy_requests(created_at) where state in ('pending','review');
