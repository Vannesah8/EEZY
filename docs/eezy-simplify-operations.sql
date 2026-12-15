begin;
-- Retain historical records. Disable attendance endpoints and appointment-linked consumption.
revoke execute on function public.eezy_attend(uuid,boolean),eezy_private.attend(uuid,boolean) from public,anon,authenticated;
revoke select on public.eezy_attendance from authenticated;
revoke update(reorder_level) on public.eezy_inventory from authenticated;
-- Replace stock procedure with a simple manual adjustment; no appointment consumption.
create or replace function eezy_private.move_stock(item uuid,delta numeric,note text,appointment uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare i public.eezy_inventory%rowtype; bal numeric; rid uuid;
begin
 if auth.uid() is null then raise exception 'Access denied' using errcode='42501';end if;
 select * into i from public.eezy_inventory where id=item for update;
 if not found or not public.eezy_can_operate(i.business_id) then raise exception 'Access denied' using errcode='42501';end if;
 if appointment is not null then raise exception 'Appointment-linked product consumption is disabled';end if;
 if not i.active or delta is null or delta=0 or abs(delta)>1000000 or delta<>round(delta,2) or note is null or char_length(trim(note)) not between 1 and 160 then raise exception 'Invalid stock adjustment';end if;
 select coalesce(sum(quantity),0) into bal from public.eezy_stock_movements where item_id=item;
 if bal+delta<0 then raise exception 'Insufficient stock';end if;
 insert into public.eezy_stock_movements(business_id,item_id,actor_id,appointment_id,quantity,reason) values(i.business_id,item,auth.uid(),null,delta,trim(note)) returning id into rid;return rid;
end $$;
commit;