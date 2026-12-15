begin;
create table public.eezy_commission_rates(
 business_id uuid not null references public.eezy_businesses(id),
 worker_id uuid not null references auth.users(id),
 basis_points integer not null check(basis_points between 0 and 10000),
 primary key(business_id,worker_id)
);
alter table public.eezy_commission_rates enable row level security;
revoke all on public.eezy_commission_rates from public,anon,authenticated;
grant select,insert,update(basis_points) on public.eezy_commission_rates to authenticated;
create policy commission_owner_read on public.eezy_commission_rates for select to authenticated using(public.eezy_owns(business_id));
create policy commission_owner_insert on public.eezy_commission_rates for insert to authenticated with check(public.eezy_can_operate(business_id) and exists(select 1 from public.eezy_team_members m where m.business_id=eezy_commission_rates.business_id and m.user_id=worker_id and m.status='active'));
create policy commission_owner_update on public.eezy_commission_rates for update to authenticated using(public.eezy_owns(business_id)) with check(public.eezy_can_operate(business_id));
create table public.eezy_receipts(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 appointment_id uuid not null,
 worker_id uuid not null references auth.users(id),
 submitted_by uuid not null references auth.users(id),
 method text not null check(method in ('cash','mpesa','card','bank')),
 reference text not null check(char_length(reference) between 1 and 80),
 amount_kes integer not null check(amount_kes between 1 and 1000000),
 kind text not null default 'receipt' check(kind in ('receipt','refund')),
 original_id uuid references public.eezy_receipts(id),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 commission_bps integer check(commission_bps between 0 and 10000),
 decided_by uuid references auth.users(id),
 decided_at timestamptz,
 created_at timestamptz not null default now(),
 foreign key(business_id,appointment_id) references public.eezy_appointments(business_id,id),
 check((kind='refund')=(original_id is not null)),
 check((status='pending' and decided_by is null and decided_at is null and commission_bps is null) or (status='approved' and decided_by is not null and decided_at is not null and commission_bps is not null) or (status='rejected' and decided_by is not null and decided_at is not null and commission_bps is null))
);
create unique index eezy_receipt_ref_unique on public.eezy_receipts(business_id,method,reference) where status in ('pending','approved');
create index eezy_receipt_appointment_idx on public.eezy_receipts(appointment_id);
create index eezy_receipt_business_idx on public.eezy_receipts(business_id,created_at desc);
alter table public.eezy_receipts enable row level security;
revoke all on public.eezy_receipts from public,anon,authenticated;
grant select on public.eezy_receipts to authenticated;
create policy receipt_owner_read on public.eezy_receipts for select to authenticated using(public.eezy_owns(business_id));
create policy receipt_staff_read on public.eezy_receipts for select to authenticated using(submitted_by=auth.uid() and public.eezy_staff_paid(business_id));
create trigger eezy_receipt_audit after insert or update on public.eezy_receipts for each row execute function eezy_private.log_activity();
-- Receipts are never gateway-verified. Approval means the employer checked the external payment.
create function eezy_private.submit_receipt(appointment uuid,method text,reference text,amount integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare a public.eezy_appointments%rowtype; u uuid:=auth.uid(); p integer; rid uuid;
begin
 if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Login required' using errcode='42501';end if;
 select * into a from public.eezy_appointments where id=appointment for update;
 if not found or a.status not in ('requested','confirmed','completed') or not(public.eezy_can_operate(a.business_id) or (a.assigned_to=u and public.eezy_staff_paid(a.business_id))) then raise exception 'Access denied' using errcode='42501';end if;
 select price_kes into p from public.eezy_booking_details where appointment_id=a.id;
 if p is null or amount is null or amount<=0 or amount>p or method not in ('cash','mpesa','card','bank') or reference is null or char_length(trim(reference)) not between 1 and 80 then raise exception 'Invalid receipt';end if;
 if (select count(*) from public.eezy_receipts where appointment_id=a.id and status='pending')>=5 then raise exception 'Too many pending receipts';end if;
 insert into public.eezy_receipts(business_id,appointment_id,worker_id,submitted_by,method,reference,amount_kes) values(a.business_id,a.id,a.assigned_to,u,method,upper(trim(reference)),amount) returning id into rid;
 return rid;
end $$;
create function eezy_private.decide_receipt(receipt uuid,approve boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare r public.eezy_receipts%rowtype; a public.eezy_appointments%rowtype; p integer; received bigint; bps integer;
begin
 if auth.uid() is null or approve is null then raise exception 'Login required' using errcode='42501';end if;
 select * into r from public.eezy_receipts where id=receipt;
 if not found or not public.eezy_can_operate(r.business_id) then raise exception 'Access denied' using errcode='42501';end if;
 select * into a from public.eezy_appointments where id=r.appointment_id for update;
 select * into r from public.eezy_receipts where id=receipt for update;
 if r.status<>'pending' then return false;end if;
 if approve then
 if a.status not in ('requested','confirmed','completed') or a.assigned_to<>r.worker_id then raise exception 'Appointment changed; reject and submit a new receipt';end if;
 select price_kes into p from public.eezy_booking_details where appointment_id=a.id;
 select coalesce(sum(case kind when 'refund' then -amount_kes else amount_kes end),0) into received from public.eezy_receipts where appointment_id=a.id and status='approved';
 if p is null or received+r.amount_kes>p then raise exception 'Receipt would exceed appointment price';end if;
 select basis_points into bps from public.eezy_commission_rates where business_id=r.business_id and worker_id=r.worker_id;
 update public.eezy_receipts set status='approved',decided_by=auth.uid(),decided_at=now(),commission_bps=coalesce(bps,0) where id=r.id;
 else update public.eezy_receipts set status='rejected',decided_by=auth.uid(),decided_at=now() where id=r.id;end if;
 return true;
end $$;
create function eezy_private.record_refund(receipt uuid,reference text,amount integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare r public.eezy_receipts%rowtype; refunded bigint; rid uuid;
begin
 if auth.uid() is null then raise exception 'Login required' using errcode='42501';end if;
 select * into r from public.eezy_receipts where id=receipt and status='approved' and kind='receipt';
 if not found or not public.eezy_can_operate(r.business_id) then raise exception 'Access denied' using errcode='42501';end if;
 perform 1 from public.eezy_appointments where id=r.appointment_id for update;
 select coalesce(sum(amount_kes),0) into refunded from public.eezy_receipts where original_id=r.id and status='approved';
 if amount is null or amount<=0 or refunded+amount>r.amount_kes or reference is null or char_length(trim(reference)) not between 1 and 80 then raise exception 'Invalid refund';end if;
 insert into public.eezy_receipts(business_id,appointment_id,worker_id,submitted_by,method,reference,amount_kes,kind,original_id,status,commission_bps,decided_by,decided_at) values(r.business_id,r.appointment_id,r.worker_id,auth.uid(),r.method,upper(trim(reference)),amount,'refund',r.id,'approved',r.commission_bps,auth.uid(),now()) returning id into rid;
 return rid;
end $$;
create function public.eezy_receipt_summary(b uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'approved_today',coalesce(sum(case kind when 'refund' then -amount_kes else amount_kes end) filter(where r.status='approved' and (decided_at at time zone 'Africa/Nairobi')::date=(now() at time zone 'Africa/Nairobi')::date),0),
 'pending',count(*) filter(where r.status='pending'),
 'approved_net',coalesce(sum(case kind when 'refund' then -amount_kes else amount_kes end) filter(where r.status='approved'),0),
 'commission_earned',coalesce(sum((case kind when 'refund' then -amount_kes else amount_kes end)*commission_bps::numeric/10000) filter(where r.status='approved' and a.status='completed'),0),
 'by_worker',coalesce((select jsonb_agg(to_jsonb(w)) from (select rr.worker_id,coalesce(sum(case rr.kind when 'refund' then -rr.amount_kes else rr.amount_kes end),0) as net_received,coalesce(sum((case rr.kind when 'refund' then -rr.amount_kes else rr.amount_kes end)*rr.commission_bps::numeric/10000) filter(where ap.status='completed'),0) as earned from public.eezy_receipts rr join public.eezy_appointments ap on ap.id=rr.appointment_id where rr.business_id=b and rr.status='approved' and public.eezy_owns(b) group by rr.worker_id) w),'[]'::jsonb))
 from public.eezy_receipts r join public.eezy_appointments a on a.id=r.appointment_id where r.business_id=b and public.eezy_owns(b);
$$;
revoke all on function public.eezy_receipt_summary(uuid) from public,anon,authenticated;
grant execute on function public.eezy_receipt_summary(uuid) to authenticated;
revoke all on function eezy_private.submit_receipt(uuid,text,text,integer),eezy_private.decide_receipt(uuid,boolean),eezy_private.record_refund(uuid,text,integer) from public,anon,authenticated;
grant execute on function eezy_private.submit_receipt(uuid,text,text,integer),eezy_private.decide_receipt(uuid,boolean),eezy_private.record_refund(uuid,text,integer) to authenticated;
create function public.eezy_submit_receipt(appointment uuid,method text,reference text,amount integer) returns uuid language sql security invoker set search_path='' as $$select eezy_private.submit_receipt(appointment,method,reference,amount)$$;
create function public.eezy_decide_receipt(receipt uuid,approve boolean) returns boolean language sql security invoker set search_path='' as $$select eezy_private.decide_receipt(receipt,approve)$$;
create function public.eezy_record_refund(receipt uuid,reference text,amount integer) returns uuid language sql security invoker set search_path='' as $$select eezy_private.record_refund(receipt,reference,amount)$$;
revoke all on function public.eezy_submit_receipt(uuid,text,text,integer),public.eezy_decide_receipt(uuid,boolean),public.eezy_record_refund(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.eezy_submit_receipt(uuid,text,text,integer),public.eezy_decide_receipt(uuid,boolean),public.eezy_record_refund(uuid,text,integer) to authenticated;
commit;