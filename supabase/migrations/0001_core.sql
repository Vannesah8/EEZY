-- Eezy initial schema: REVIEW BEFORE RUNNING IN A NEW SUPABASE PROJECT.
-- Do not expose service-role credentials to the browser.
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name text not null,
  description text,
  timezone text not null default 'Africa/Nairobi',
  currency text not null default 'KES' check (currency = 'KES'),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.business_memberships (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','staff')),
  created_at timestamptz not null default now(),
  primary key (business_id,user_id)
);

create or replace function public.is_business_member(target_business_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.business_memberships
    where business_id = target_business_id and user_id = (select auth.uid())
  )
$$;

create or replace function public.is_business_owner(target_business_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.businesses
    where id = target_business_id and owner_id = (select auth.uid())
  )
$$;

create or replace function public.create_owner_membership()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.business_memberships(business_id,user_id,role)
  values(new.id,new.owner_id,'owner');
  return new;
end
$$;
create trigger trg_create_owner_membership
after insert on public.businesses for each row
execute function public.create_owner_membership();

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  price_cents bigint not null check (price_cents >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id,id)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  full_name text not null,
  phone text,
  notes text,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id,id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid not null,
  client_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled','no_show')),
  agreed_price_cents bigint not null check (agreed_price_cents >= 0),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (business_id,service_id) references public.services(business_id,id),
  foreign key (business_id,client_id) references public.clients(business_id,id),
  constraint no_overlapping_active_bookings exclude using gist
   (business_id with =, tstzrange(starts_at,ends_at,'[)') with &&)
   where (status in ('pending','confirmed'))
);
create index appointments_business_starts on public.appointments(business_id,starts_at);

create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  appointment_id uuid,
  entry_type text not null check (entry_type in ('income','expense')),
  amount_cents bigint not null check (amount_cents > 0),
  payment_method text not null default 'other' check (payment_method in ('mpesa','cash','bank','other')),
  description text not null,
  external_reference text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (business_id,appointment_id) references public.appointments(business_id,id)
);
create index finance_business_occurred on public.finance_entries(business_id,occurred_at);
create unique index finance_business_external_reference_uniq
 on public.finance_entries(business_id,external_reference)
 where external_reference is not null;

create table public.graduate_verifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired')),
  academy_name text,
  graduated_on date,
  reviewed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- RLS is mandatory; no public anonymous writes.
alter table public.businesses enable row level security;
alter table public.business_memberships enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.appointments enable row level security;
alter table public.finance_entries enable row level security;
alter table public.graduate_verifications enable row level security;

create policy "businesses visible if public or member"
on public.businesses for select to anon,authenticated
using (is_published or public.is_business_member(id));
create policy "owners create own business"
on public.businesses for insert to authenticated
with check (owner_id = (select auth.uid()));
create policy "owners update own business"
on public.businesses for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));
create policy "owners delete own business"
on public.businesses for delete to authenticated
using (owner_id = (select auth.uid()));

create policy "members view memberships"
on public.business_memberships for select to authenticated
using (public.is_business_member(business_id));
create policy "owners add staff"
on public.business_memberships for insert to authenticated
with check (public.is_business_owner(business_id) and role='staff');
create policy "owners remove staff"
on public.business_memberships for delete to authenticated
using (public.is_business_owner(business_id) and role='staff');

create policy "public can view active services of published business"
on public.services for select to anon,authenticated
using (
  public.is_business_member(business_id)
  or (is_active and exists (
    select 1 from public.businesses b where b.id=business_id and b.is_published
  ))
);
create policy "members manage services" on public.services
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "members manage own clients" on public.clients
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "members manage own appointments" on public.appointments
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "members manage own finances" on public.finance_entries
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

-- Verification is owner-readable but only backend admin/service-role can approve.
create policy "owners view graduate verification" on public.graduate_verifications
for select to authenticated using (public.is_business_owner(business_id));

revoke all on function public.create_owner_membership() from public;
revoke all on function public.is_business_member(uuid) from public;
revoke all on function public.is_business_owner(uuid) from public;
grant execute on function public.is_business_member(uuid) to anon, authenticated;
grant execute on function public.is_business_owner(uuid) to anon, authenticated;

-- NOTE: public.businesses currently exposes the owner_id on published storefront rows.
-- Before launch, serve the public storefront through a dedicated safe-column API/view.
-- Staff scope is intentionally simple; strengthen financial permissions for studios.
-- Add admin review functions, subscription enforcement, retention and audit trails later.
