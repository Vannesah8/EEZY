-- Run only after eezy-launch-readiness-schema.sql, on the dedicated EEZY database.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('eezy-launch-maintenance','*/10 * * * *','select eezy_private.launch_maintenance()');
-- This schedule performs database maintenance only, not external notification delivery.
-- To pause: select cron.unschedule('eezy-launch-maintenance');
