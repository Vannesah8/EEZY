-- Run after eezy-owner-schema.sql on the dedicated EEZY project.
begin;
create function public.eezy_register_business(business_name text,business_slug text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare bid uuid;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Sign in required' using errcode='42501'; end if;
 select id into bid from public.eezy_businesses where technician_id=auth.uid();
 if bid is null then
  insert into public.eezy_businesses(technician_id,name,slug) values(auth.uid(),trim(business_name),lower(trim(business_slug))) returning id into bid;
 end if;
 insert into public.eezy_subscriptions(business_id) values(bid) on conflict(business_id) do nothing;
 return bid;
end; $$;
revoke all on function public.eezy_register_business(text,text) from public,anon;
grant execute on function public.eezy_register_business(text,text) to authenticated;
commit;
