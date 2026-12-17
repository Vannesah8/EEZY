-- Exact SQL recorded in the connected EEZY project migration history.
alter policy business_create on public.eezy_businesses with check (technician_id=(select auth.uid()) and coalesce((((select auth.jwt())->>'is_anonymous')::boolean),false)=false);
