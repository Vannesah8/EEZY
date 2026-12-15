begin;
create table public.eezy_storefronts(
 business_id uuid primary key references public.eezy_businesses(id),
 slug text not null unique,
 display_name text not null,
 description text not null default '' check(char_length(description)<=600),
 city text not null check(char_length(trim(city)) between 1 and 80),
 area text not null check(char_length(trim(area)) between 1 and 100),
 mode text not null check(mode in ('studio','mobile')),
 categories text[] not null check(cardinality(categories) between 1 and 5 and categories <@ array['hair','nails','lashes','makeup','other']::text[]),
 address text not null default '' check(char_length(address)<=240),
 latitude double precision check(latitude between -90 and 90),
 longitude double precision check(longitude between -180 and 180),
 whatsapp text not null default '' check(whatsapp='' or whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
 published boolean not null default false,
 check((latitude is null)=(longitude is null)),
 check(mode='studio' or (address='' and latitude is null and longitude is null)),
 check(not published or mode='mobile' or address<>'' or latitude is not null)
);
alter table public.eezy_storefronts enable row level security;
revoke all on public.eezy_storefronts from public,anon,authenticated;
grant select on public.eezy_storefronts to anon,authenticated;
grant insert(business_id,description,city,area,mode,categories,address,latitude,longitude,whatsapp,published),update(description,city,area,mode,categories,address,latitude,longitude,whatsapp,published) on public.eezy_storefronts to authenticated;
create policy storefront_public_read on public.eezy_storefronts for select to anon,authenticated using(published);
create policy storefront_owner_read on public.eezy_storefronts for select to authenticated using(public.eezy_owns(business_id));
create policy storefront_owner_insert on public.eezy_storefronts for insert to authenticated with check(public.eezy_can_operate(business_id));
create policy storefront_owner_update on public.eezy_storefronts for update to authenticated using(public.eezy_owns(business_id)) with check(public.eezy_owns(business_id) and (not published or public.eezy_can_operate(business_id)));
create function public.eezy_storefront_prepare() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 select slug,name into new.slug,new.display_name from public.eezy_businesses where id=new.business_id;
 return new;
end $$;
revoke all on function public.eezy_storefront_prepare() from public,anon,authenticated;
create trigger eezy_storefront_prepare before insert or update on public.eezy_storefronts for each row execute function public.eezy_storefront_prepare();
create index eezy_storefront_public_idx on public.eezy_storefronts(city,area) where published;
create index eezy_storefront_categories_idx on public.eezy_storefronts using gin(categories) where published;
-- Only active menu entries for businesses that opted into the public directory.
grant select(id,business_id,name,minutes,price_kes,active) on public.eezy_services to anon;
create policy storefront_service_read on public.eezy_services for select to anon,authenticated using(active and exists(select 1 from public.eezy_storefronts f where f.business_id=eezy_services.business_id and f.published));
commit;