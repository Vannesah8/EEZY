begin;
create table public.eezy_portfolio(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.eezy_businesses(id),
 studio_slug text not null,
 studio_name text not null,
 title text not null check(char_length(trim(title)) between 1 and 100),
 category text not null check(category in ('hair','nails','lashes','makeup','other')),
 caption text not null default '' check(char_length(caption)<=300),
 published boolean not null default false,
 consent boolean not null check(consent),
 created_at timestamptz not null default now()
);
create index eezy_portfolio_public_idx on public.eezy_portfolio(studio_slug,created_at desc) where published;
create index eezy_portfolio_business_idx on public.eezy_portfolio(business_id);
alter table public.eezy_portfolio enable row level security;
revoke all on public.eezy_portfolio from public,anon,authenticated;
grant select on public.eezy_portfolio to anon,authenticated;
grant insert(id,business_id,title,category,caption,consent),update(title,category,caption,published),delete on public.eezy_portfolio to authenticated;
create policy portfolio_public_read on public.eezy_portfolio for select to anon,authenticated using(published and consent);
create policy portfolio_owner_read on public.eezy_portfolio for select to authenticated using(public.eezy_owns(business_id));
create policy portfolio_owner_insert on public.eezy_portfolio for insert to authenticated with check(public.eezy_can_operate(business_id) and not published and consent);
create policy portfolio_owner_update on public.eezy_portfolio for update to authenticated using(public.eezy_owns(business_id)) with check(public.eezy_owns(business_id) and (not published or public.eezy_can_operate(business_id)));
create function public.eezy_portfolio_prepare() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not public.eezy_can_operate(new.business_id) then raise exception 'Access denied' using errcode='42501';end if;
 select slug,name into new.studio_slug,new.studio_name from public.eezy_businesses where id=new.business_id for update;
 if (select count(*) from public.eezy_portfolio where business_id=new.business_id)>=30 then raise exception 'Portfolio limit of 30 photos reached';end if;
 return new;
end $$;
revoke all on function public.eezy_portfolio_prepare() from public,anon,authenticated;
create trigger eezy_portfolio_prepare before insert on public.eezy_portfolio for each row execute function public.eezy_portfolio_prepare();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('eezy-portfolio','eezy-portfolio',false,750000,array['image/jpeg']);
create policy eezy_portfolio_object_public_read on storage.objects for select to anon,authenticated using(bucket_id='eezy-portfolio' and exists(select 1 from public.eezy_portfolio p where name=p.business_id::text||'/'||p.id::text||'.jpg' and p.published));
create policy eezy_portfolio_object_owner_read on storage.objects for select to authenticated using(bucket_id='eezy-portfolio' and exists(select 1 from public.eezy_portfolio p where name=p.business_id::text||'/'||p.id::text||'.jpg' and public.eezy_owns(p.business_id)));
create policy eezy_portfolio_object_insert on storage.objects for insert to authenticated with check(bucket_id='eezy-portfolio' and exists(select 1 from public.eezy_portfolio p where name=p.business_id::text||'/'||p.id::text||'.jpg' and not p.published and public.eezy_can_operate(p.business_id)));
create policy eezy_portfolio_object_delete on storage.objects for delete to authenticated using(bucket_id='eezy-portfolio' and exists(select 1 from public.eezy_portfolio p where name=p.business_id::text||'/'||p.id::text||'.jpg' and not p.published and public.eezy_owns(p.business_id)));
create policy portfolio_owner_delete on public.eezy_portfolio for delete to authenticated using(public.eezy_owns(business_id) and not published and not exists(select 1 from storage.objects o where o.bucket_id='eezy-portfolio' and o.name=eezy_portfolio.business_id::text||'/'||eezy_portfolio.id::text||'.jpg'));
commit;