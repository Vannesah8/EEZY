-- Tighten public storefront read policies before live integration.
-- Only a sanitised function may publish business details.
drop policy if exists "businesses visible if public or member" on public.businesses;
create policy "only members read full business records"
on public.businesses for select to authenticated
using (public.is_business_member(id));

create or replace function public.is_business_published(target_business_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.businesses
  where id=target_business_id and is_published=true)
$$;
revoke all on function public.is_business_published(uuid) from public;
grant execute on function public.is_business_published(uuid) to anon, authenticated;

drop policy if exists "public can view active services of published business" on public.services;
create policy "public can view active services of published business"
on public.services for select to anon,authenticated
using (public.is_business_member(business_id) or
  (is_active and public.is_business_published(business_id)));

-- The function exposes ONLY the non-sensitive fields intentionally listed here.
create or replace function public.get_public_storefront(storefront_slug text)
returns table (
  business_id uuid,
  slug text,
  display_name text,
  description text,
  timezone text,
  currency text
)
language sql stable security definer set search_path = ''
as $$
  select b.id,b.slug,b.display_name,b.description,b.timezone,b.currency
  from public.businesses b
  where b.slug=storefront_slug and b.is_published=true
$$;
revoke all on function public.get_public_storefront(text) from public;
grant execute on function public.get_public_storefront(text) to anon,authenticated;

-- Keep an application/API rate limit on anonymous storefront access.
