# EEZY — Owner console and onboarding

Routes: /owner (private platform administration); /start (technician registration and business setup). /start/workspace is the authenticated technician workspace. Existing /dashboard and /book require explicit local opt-in (see LOCAL_DEMO.md), redirect to the live entry points by default, and must not be used with actual customer records.

## Activate
1. Create or select a dedicated personal EEZY Supabase project. Apply these scripts only to EEZY's dedicated database.
2. Review and execute docs/eezy-owner-schema.sql, followed by docs/eezy-onboarding-schema.sql, docs/eezy-workspace-schema.sql and docs/eezy-availability-schema.sql, once on the empty project. For production migration history, import reviewed SQL into CLI-generated migrations.
3. Configure email/password auth, enable email confirmation, disable anonymous sign-ins, set the approved site URL and configure SMTP before public registration. Configure CAPTCHA/rate limits and owner MFA before a public launch.
4. Create and verify the owner's account in Authentication > Users. In the SQL editor insert its actual UUID into public.eezy_owners(user_id). Never allow owner self-registration or grant owner membership from client metadata.
5. Set Vercel server environment variables EEZY_SUPABASE_URL (https://PROJECT_REF.supabase.co) and EEZY_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...). Do not use a secret/service-role key. Redeploy the reviewed branch.
6. Sign in at /owner. Sign up a separate test technician at /start, confirm their email, sign in and create a business; owner should see a new trial. No trial duration or auto-expiry has been selected yet.
7. Test owner isolation with two technicians. Confirm that each can only read their own business and subscription, neither can read owner aggregates or payment records or change their plan/status, and neither can grant owner access. Run Supabase security advisors.
8. Test active status and paid-through dates, both plans (500/200 KES), expired subscriptions, recorded payments, duplicate references and the month boundary in Nairobi. Check mobile layout, typecheck and production build.
9. Keep public booking disabled until public availability and customer booking submission have been implemented and tested. Technician-only scheduling, private clients and cash tracking are now implemented in source. Test working hours (default Mon–Sat 09:00–18:00 Nairobi), blocked dates, conflicting concurrent bookings, expired subscriptions, owner inability to read private clients or cash entries, and exact Nairobi daily totals.

## Definitions
- MRR: sum of plan monthly amounts for active subscriptions with a paid-through date on or after today's Nairobi date. Not cash.
- Received this month: manually recorded actual subscription receipts; separate from technicians' customer deposits.
- Overdue: past_due subscriptions or active subscriptions whose paid-through date has passed.
- Trial: manually managed status, no implied charge or end date.
- Appointment count: synced operational appointment records only. Demo bookings are excluded.
- Payment records are manually entered, unique-reference, insert-only for the owner role. No M-Pesa gateway or automatic renewal.
- The owner session uses a short-lived HttpOnly access-token cookie and requires fresh sign-in after expiry. No service key, browser token storage or public owner signup. MFA and full security verification are launch gates.

## Verification
The dedicated Supabase project has the four core migrations applied. Environment variables have been configured by the project owner; verify deployment before opening registration. SQL and end-to-end tests must be executed against the dedicated project before production use. The repository currently has no package-lock.json. Generate and review the lockfile with npm install, commit it, then run npm ci, npm run typecheck and npm run build on the branch.
