begin;
create table public.eezy_favourites(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 business_id uuid not null references public.eezy_businesses(id),
 created_at timestamptz not null default now(),
 primary key(user_id,business_id)
);
alter table public.eezy_favourites enable row level security;
revoke all on public.eezy_favourites from public,anon,authenticated;
grant select,insert(business_id),delete on public.eezy_favourites to authenticated;
create policy favourite_read on public.eezy_favourites for select to authenticated using(user_id=auth.uid());
create policy favourite_add on public.eezy_favourites for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.eezy_storefronts f where f.business_id=eezy_favourites.business_id and f.published));
create policy favourite_remove on public.eezy_favourites for delete to authenticated using(user_id=auth.uid());
create table public.eezy_reviews(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.eezy_businesses(id),
 rating smallint not null check(rating between 1 and 5),
 comment text not null default '' check(char_length(comment)<=500),
 created_at timestamptz not null default now()
);
alter table public.eezy_reviews enable row level security;
revoke all on public.eezy_reviews from public,anon,authenticated;
grant select on public.eezy_reviews to anon,authenticated;
create policy review_public_read on public.eezy_reviews for select to anon,authenticated using(exists(select 1 from public.eezy_storefronts f where f.business_id=eezy_reviews.business_id and f.published));
create policy review_employer_read on public.eezy_reviews for select to authenticated using(public.eezy_owns(business_id));
create index eezy_reviews_business_idx on public.eezy_reviews(business_id,created_at desc);
create table eezy_private.review_authorship(
 appointment_id uuid primary key references eezy_private.customer_reservations(appointment_id),
 review_id uuid not null unique references public.eezy_reviews(id) on delete cascade,
 author_id uuid not null references auth.users(id)
);
alter table eezy_private.review_authorship enable row level security;
revoke all on eezy_private.review_authorship from public,anon,authenticated;
create function eezy_private.write_review(appointment uuid,rating smallint,comment text,consent boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();b uuid;rid uuid;
begin
 if u is null or consent is distinct from true or rating not between 1 and 5 or comment is null or char_length(comment)>500 then raise exception 'Invalid review';end if;
 select a.business_id into b from eezy_private.customer_reservations cr join public.eezy_appointments a on a.id=cr.appointment_id where a.id=appointment and cr.customer_id=u and a.status='completed' and a.ends_at<=now();
 if not found then raise exception 'Only a completed visit may be reviewed' using errcode='42501';end if;
 insert into public.eezy_reviews(business_id,rating,comment) values(b,rating,trim(comment)) returning id into rid;
 insert into eezy_private.review_authorship values(appointment,rid,u);
 return rid;
end $$;
create function eezy_private.remove_review(appointment uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Login required' using errcode='42501';end if;
 delete from public.eezy_reviews where id in(select review_id from eezy_private.review_authorship where appointment_id=appointment and author_id=auth.uid());
 return found;
end $$;
create function public.eezy_review_summary(b uuid) returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object('count',count(*),'average',coalesce(round(avg(rating)::numeric,1),0)) from public.eezy_reviews where business_id=b;
$$;
create or replace function eezy_private.my_reservations() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc),'[]'::jsonb) from (
 select a.id,a.starts_at,a.ends_at,a.status,b.name as business,b.slug,d.service_name,d.price_kes,d.look_title,
 coalesce((select sum(case x.kind when 'refund' then -x.amount_kes else x.amount_kes end) from public.eezy_receipts x where x.appointment_id=a.id and x.status='approved'),0) as approved_paid,
 exists(select 1 from eezy_private.review_authorship ra where ra.appointment_id=a.id and ra.author_id=auth.uid()) as reviewed
 from eezy_private.customer_reservations cr join public.eezy_appointments a on a.id=cr.appointment_id join public.eezy_businesses b on b.id=a.business_id join public.eezy_booking_details d on d.appointment_id=a.id where cr.customer_id=auth.uid() order by a.starts_at desc limit 100) r;
$$;
revoke all on function eezy_private.write_review(uuid,smallint,text,boolean),eezy_private.remove_review(uuid) from public,anon,authenticated;
grant execute on function eezy_private.write_review(uuid,smallint,text,boolean),eezy_private.remove_review(uuid) to authenticated;
create function public.eezy_write_review(appointment uuid,rating smallint,comment text,consent boolean) returns uuid language sql security invoker set search_path='' as $$select eezy_private.write_review(appointment,rating,comment,consent)$$;
create function public.eezy_remove_review(appointment uuid) returns boolean language sql security invoker set search_path='' as $$select eezy_private.remove_review(appointment)$$;
revoke all on function public.eezy_write_review(uuid,smallint,text,boolean),public.eezy_remove_review(uuid),public.eezy_review_summary(uuid) from public,anon,authenticated;
grant execute on function public.eezy_write_review(uuid,smallint,text,boolean),public.eezy_remove_review(uuid) to authenticated;
grant execute on function public.eezy_review_summary(uuid) to anon,authenticated;
commit;