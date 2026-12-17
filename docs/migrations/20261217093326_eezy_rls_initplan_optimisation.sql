-- Exact SQL recorded in the connected EEZY project migration history.
DO $policy$ DECLARE r record; stmt text; BEGIN
FOR r IN SELECT * FROM pg_policies WHERE schemaname='public' AND policyname IN ('appointment_read','staff_complete','attendance_read','staff_detail_read','business_staff_read','discount_read','favourite_add','favourite_read','favourite_remove','roster_owner_create','receipt_staff_read','subscription_create_trial','team_accept','team_invite','team_read','team_remove','tech_days_insert','tech_days_read','tech_hours_insert','tech_hours_read')
LOOP stmt:=format('ALTER POLICY %I ON %I.%I',r.policyname,r.schemaname,r.tablename);
IF r.qual IS NOT NULL AND r.qual LIKE '%auth.uid()%' AND r.qual NOT LIKE '%SELECT auth.uid()%' THEN stmt:=stmt||' USING ('||replace(r.qual,'auth.uid()','(select auth.uid())')||')'; END IF;
IF r.with_check IS NOT NULL AND r.with_check LIKE '%auth.uid()%' AND r.with_check NOT LIKE '%SELECT auth.uid()%' THEN stmt:=stmt||' WITH CHECK ('||replace(r.with_check,'auth.uid()','(select auth.uid())')||')'; END IF;
IF stmt<>format('ALTER POLICY %I ON %I.%I',r.policyname,r.schemaname,r.tablename) THEN EXECUTE stmt; END IF; END LOOP; END $policy$;
