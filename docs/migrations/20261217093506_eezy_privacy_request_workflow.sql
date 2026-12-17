-- Exact SQL recorded in the connected EEZY project migration history.
create table eezy_private.privacy_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 kind text not null check(kind in ('access','deletion','correction')),
 state text not null default 'pending' check(state in ('pending','review','closed','withdrawn')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table eezy_private.privacy_requests enable row level security;
revoke all on eezy_private.privacy_requests from public,anon,authenticated;
create index eezy_privacy_user_created on eezy_private.privacy_requests(user_id,created_at desc);
create unique index eezy_privacy_one_open on eezy_private.privacy_requests(user_id,kind) where state in ('pending','review');
create function eezy_private.request_privacy(k text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); i uuid;
begin
 if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or k not in ('access','deletion','correction') or k is null then raise exception 'Access denied' using errcode='42501'; end if;
 insert into eezy_private.privacy_requests(user_id,kind) values(u,k)
 on conflict(user_id,kind) where state in ('pending','review') do nothing returning id into i;
 if i is null then select id into i from eezy_private.privacy_requests where user_id=u and kind=k and state in ('pending','review'); end if;
 return i;
end $$;
create function eezy_private.my_privacy_requests() returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'state',state,'created_at',created_at,'updated_at',updated_at) order by created_at desc),'[]'::jsonb) from (select * from eezy_private.privacy_requests where user_id=auth.uid() order by created_at desc limit 100) r $$;
create function eezy_private.withdraw_privacy(i uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin update eezy_private.privacy_requests set state='withdrawn',updated_at=now() where id=i and user_id=auth.uid() and state='pending'; return found; end $$;
create function eezy_private.owner_privacy_requests() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.eezy_owners where user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'state',r.state,'created_at',r.created_at,'email',u.email) order by r.created_at),'[]'::jsonb) from (select * from eezy_private.privacy_requests where state in ('pending','review') order by created_at limit 100) r join auth.users u on u.id=r.user_id);
end $$;
create function eezy_private.review_privacy(i uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.eezy_owners where user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
 update eezy_private.privacy_requests set state='review',updated_at=now() where id=i and state='pending'; return found;
end $$;
revoke all on function eezy_private.request_privacy(text),eezy_private.my_privacy_requests(),eezy_private.withdraw_privacy(uuid),eezy_private.owner_privacy_requests(),eezy_private.review_privacy(uuid) from public,anon,authenticated;
grant execute on function eezy_private.request_privacy(text),eezy_private.my_privacy_requests(),eezy_private.withdraw_privacy(uuid),eezy_private.owner_privacy_requests(),eezy_private.review_privacy(uuid) to authenticated;
create function public.eezy_request_privacy(k text) returns uuid language sql security invoker set search_path='' as $$select eezy_private.request_privacy(k)$$;
create function public.eezy_my_privacy_requests() returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.my_privacy_requests()$$;
create function public.eezy_withdraw_privacy(i uuid) returns boolean language sql security invoker set search_path='' as $$select eezy_private.withdraw_privacy(i)$$;
create function public.eezy_owner_privacy_requests() returns jsonb language sql stable security invoker set search_path='' as $$select eezy_private.owner_privacy_requests()$$;
create function public.eezy_review_privacy(i uuid) returns boolean language sql security invoker set search_path='' as $$select eezy_private.review_privacy(i)$$;
revoke all on function public.eezy_request_privacy(text),public.eezy_my_privacy_requests(),public.eezy_withdraw_privacy(uuid),public.eezy_owner_privacy_requests(),public.eezy_review_privacy(uuid) from public,anon,authenticated;
grant execute on function public.eezy_request_privacy(text),public.eezy_my_privacy_requests(),public.eezy_withdraw_privacy(uuid),public.eezy_owner_privacy_requests(),public.eezy_review_privacy(uuid) to authenticated;

