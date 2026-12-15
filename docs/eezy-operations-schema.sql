begin;
-- Self-reported attendance, not location verification or payroll.
create table public.eezy_attendance(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.eezy_businesses(id),worker_id uuid not null references auth.users(id),checked_in timestamptz not null default now(),checked_out timestamptz,
 check(checked_out is null or checked_out>=checked_in)
);
create unique index eezy_attendance_open on public.eezy_attendance(business_id,worker_id) where checked_out is null;
alter table public.eezy_attendance enable row level security;
revoke all on public.eezy_attendance from public,anon,authenticated;
grant select on public.eezy_attendance to authenticated;
create policy attendance_read on public.eezy_attendance for select to authenticated using(public.eezy_owns(business_id) or (worker_id=auth.uid() and public.eezy_staff_paid(business_id)));
create function eezy_private.attend(b uuid,clock_in boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not(public.eezy_can_operate(b) or public.eezy_staff_paid(b)) then raise exception 'Access denied' using errcode='42501';end if;
 if clock_in then insert into public.eezy_attendance(business_id,worker_id) values(b,auth.uid());else update public.eezy_attendance set checked_out=now() where business_id=b and worker_id=auth.uid() and checked_out is null;if not found then return false;end if;end if;
 return true;
end $$;
create function public.eezy_attend(b uuid,clock_in boolean) returns boolean language sql security invoker set search_path='' as $$select eezy_private.attend(b,clock_in)$$;
revoke all on function eezy_private.attend(uuid,boolean),public.eezy_attend(uuid,boolean) from public,anon,authenticated;
grant execute on function eezy_private.attend(uuid,boolean),public.eezy_attend(uuid,boolean) to authenticated;
-- Inventory: immutable movement records, balances calculated from all movements.
create table public.eezy_inventory(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.eezy_businesses(id),name text not null check(char_length(trim(name)) between 1 and 100),unit text not null check(char_length(trim(unit)) between 1 and 30),reorder_level numeric(12,2) not null default 0 check(reorder_level>=0),active boolean not null default true,unique(business_id,id)
);
create table public.eezy_stock_movements(
 id uuid primary key default gen_random_uuid(),business_id uuid not null,item_id uuid not null,actor_id uuid not null references auth.users(id),appointment_id uuid,quantity numeric(12,2) not null check(quantity<>0),reason text not null check(char_length(trim(reason)) between 1 and 160),created_at timestamptz not null default now(),foreign key(business_id,item_id) references public.eezy_inventory(business_id,id),foreign key(business_id,appointment_id) references public.eezy_appointments(business_id,id)
);
create index eezy_stock_item_idx on public.eezy_stock_movements(item_id);
alter table public.eezy_inventory enable row level security;
alter table public.eezy_stock_movements enable row level security;
revoke all on public.eezy_inventory,public.eezy_stock_movements from public,anon,authenticated;
grant select,insert(business_id,name,unit,reorder_level) on public.eezy_inventory to authenticated;
grant update(name,unit,reorder_level,active) on public.eezy_inventory to authenticated;
grant select on public.eezy_stock_movements to authenticated;
create policy inventory_owner_read on public.eezy_inventory for select to authenticated using(public.eezy_owns(business_id));
create policy inventory_owner_insert on public.eezy_inventory for insert to authenticated with check(public.eezy_can_operate(business_id));
create policy inventory_owner_update on public.eezy_inventory for update to authenticated using(public.eezy_owns(business_id)) with check(public.eezy_can_operate(business_id));
create policy stock_owner_read on public.eezy_stock_movements for select to authenticated using(public.eezy_owns(business_id));
create function eezy_private.move_stock(item uuid,delta numeric,note text,appointment uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.eezy_inventory%rowtype; bal numeric; rid uuid;
begin
 if auth.uid() is null then raise exception 'Access denied' using errcode='42501';end if;
 select * into i from public.eezy_inventory where id=item for update;
 if not found or not public.eezy_can_operate(i.business_id) then raise exception 'Access denied' using errcode='42501';end if;
 if not i.active or delta is null or delta=0 or abs(delta)>1000000 or delta<>round(delta,2) or note is null or char_length(trim(note)) not between 1 and 160 then raise exception 'Invalid movement';end if;
 if appointment is not null and (delta>0 or not exists(select 1 from public.eezy_appointments where id=appointment and business_id=i.business_id and status='completed')) then raise exception 'Choose completed appointment for consumption';end if;
 select coalesce(sum(quantity),0) into bal from public.eezy_stock_movements where item_id=item;
 if bal+delta<0 then raise exception 'Insufficient stock';end if;
 insert into public.eezy_stock_movements(business_id,item_id,actor_id,appointment_id,quantity,reason) values(i.business_id,item,auth.uid(),appointment,delta,trim(note)) returning id into rid;return rid;
end $$;
create function public.eezy_move_stock(item uuid,delta numeric,note text,appointment uuid) returns uuid language sql security invoker set search_path='' as $$select eezy_private.move_stock(item,delta,note,appointment)$$;
create function public.eezy_stock_summary(b uuid) returns jsonb language sql stable security invoker set search_path='' as $$select coalesce(jsonb_agg(to_jsonb(x) order by x.name),'[]'::jsonb) from (select i.id,i.name,i.unit,i.reorder_level,i.active,coalesce(sum(m.quantity),0) as balance from public.eezy_inventory i left join public.eezy_stock_movements m on m.item_id=i.id where i.business_id=b and public.eezy_owns(b) group by i.id) x$$;
revoke all on function eezy_private.move_stock(uuid,numeric,text,uuid),public.eezy_move_stock(uuid,numeric,text,uuid),public.eezy_stock_summary(uuid) from public,anon,authenticated;
grant execute on function eezy_private.move_stock(uuid,numeric,text,uuid),public.eezy_move_stock(uuid,numeric,text,uuid),public.eezy_stock_summary(uuid) to authenticated;
-- Discount requests preserve the pre-discount price; cannot change a paid appointment.
create table public.eezy_discounts(
 id uuid primary key default gen_random_uuid(),business_id uuid not null,appointment_id uuid not null,requested_by uuid not null references auth.users(id),original_price integer not null,amount_kes integer not null check(amount_kes>0 and amount_kes<=original_price),reason text not null check(char_length(trim(reason)) between 1 and 160),status text not null default 'pending' check(status in ('pending','approved','rejected')),decided_by uuid references auth.users(id),decided_at timestamptz,created_at timestamptz not null default now(),foreign key(business_id,appointment_id) references public.eezy_appointments(business_id,id)
);
create unique index eezy_discount_once on public.eezy_discounts(appointment_id) where status in ('pending','approved');
alter table public.eezy_discounts enable row level security;
revoke all on public.eezy_discounts from public,anon,authenticated;
grant select on public.eezy_discounts to authenticated;
create policy discount_read on public.eezy_discounts for select to authenticated using(public.eezy_owns(business_id) or (requested_by=auth.uid() and public.eezy_staff_paid(business_id)));
create trigger eezy_discount_audit after insert or update on public.eezy_discounts for each row execute function eezy_private.log_activity();
create function eezy_private.request_discount(appointment uuid,amount integer,note text) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.eezy_appointments%rowtype;d public.eezy_booking_details%rowtype;rid uuid;
begin
 if auth.uid() is null then raise exception 'Access denied' using errcode='42501';end if;
 select * into a from public.eezy_appointments where id=appointment for update;
 if not found or not(public.eezy_can_operate(a.business_id) or (a.assigned_to=auth.uid() and public.eezy_staff_paid(a.business_id))) then raise exception 'Access denied' using errcode='42501';end if;
 select * into d from public.eezy_booking_details where appointment_id=a.id;
 if a.status not in ('requested','confirmed') or a.ends_at<=now() or d.price_kes is null or amount is null or amount<=0 or amount>d.price_kes-greatest(d.required_deposit_kes,d.deposit_kes) or note is null or char_length(trim(note)) not between 1 and 160 or exists(select 1 from public.eezy_receipts where appointment_id=a.id and status in ('pending','approved')) then raise exception 'Discount unavailable after payment or completion';end if;
 insert into public.eezy_discounts(business_id,appointment_id,requested_by,original_price,amount_kes,reason) values(a.business_id,a.id,auth.uid(),d.price_kes,amount,trim(note)) returning id into rid;return rid;
end $$;
create function eezy_private.decide_discount(discount uuid,approve boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.eezy_discounts%rowtype;a public.eezy_appointments%rowtype;d public.eezy_booking_details%rowtype;
begin
 if auth.uid() is null or approve is null then raise exception 'Access denied' using errcode='42501';end if;
 select * into r from public.eezy_discounts where id=discount;
 if not found or not public.eezy_can_operate(r.business_id) then raise exception 'Access denied' using errcode='42501';end if;
 select * into a from public.eezy_appointments where id=r.appointment_id for update;
 select * into r from public.eezy_discounts where id=discount for update;
 if r.status<>'pending' then return false;end if;
 if approve then
 select * into d from public.eezy_booking_details where appointment_id=a.id for update;
 if a.status not in ('requested','confirmed') or a.ends_at<=now() or d.price_kes<>r.original_price or r.amount_kes>d.price_kes-greatest(d.required_deposit_kes,d.deposit_kes) or exists(select 1 from public.eezy_receipts where appointment_id=a.id and status in ('pending','approved')) then raise exception 'Appointment or payments changed; reject request';end if;
 update public.eezy_booking_details set price_kes=price_kes-r.amount_kes where appointment_id=a.id;
 end if;
 update public.eezy_discounts set status=case when approve then 'approved' else 'rejected' end,decided_by=auth.uid(),decided_at=now() where id=discount;return true;
end $$;
create function public.eezy_request_discount(appointment uuid,amount integer,note text) returns uuid language sql security invoker set search_path='' as $$select eezy_private.request_discount(appointment,amount,note)$$;
create function public.eezy_decide_discount(discount uuid,approve boolean) returns boolean language sql security invoker set search_path='' as $$select eezy_private.decide_discount(discount,approve)$$;
revoke all on function eezy_private.request_discount(uuid,integer,text),eezy_private.decide_discount(uuid,boolean),public.eezy_request_discount(uuid,integer,text),public.eezy_decide_discount(uuid,boolean) from public,anon,authenticated;
grant execute on function eezy_private.request_discount(uuid,integer,text),eezy_private.decide_discount(uuid,boolean),public.eezy_request_discount(uuid,integer,text),public.eezy_decide_discount(uuid,boolean) to authenticated;
-- Reuse published portfolio images as a cover (no duplicate uploads).
alter table public.eezy_storefronts add column cover_id uuid references public.eezy_portfolio(id) on delete set null;
grant update(cover_id) on public.eezy_storefronts to authenticated;
create function public.eezy_cover_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.cover_id is not null and not exists(select 1 from public.eezy_portfolio where id=new.cover_id and business_id=new.business_id and published) then raise exception 'Choose a published portfolio photo';end if;
 return new;
end $$;
revoke all on function public.eezy_cover_guard() from public,anon,authenticated;
create trigger eezy_cover_guard before update of cover_id on public.eezy_storefronts for each row execute function public.eezy_cover_guard();
-- Clear cover when its portfolio image is hidden.
create function eezy_private.clear_hidden_cover() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.published and not new.published then update public.eezy_storefronts set cover_id=null where business_id=new.business_id and cover_id=new.id;end if;return new;
end $$;
revoke all on function eezy_private.clear_hidden_cover() from public,anon,authenticated;
create trigger eezy_clear_hidden_cover after update of published on public.eezy_portfolio for each row execute function eezy_private.clear_hidden_cover();
commit;