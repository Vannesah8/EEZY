# EEZY development batch release checks
## Database tests run in rollback transactions
- Registration generates a 14-calendar-day trial.
- Non-platform owner cannot reconcile payment.
- Exact plan amount is required; duplicate receipt does not renew twice.
- First real, owner-verified receipt starts a month; early renewals extend the existing paid period.
- Expired trial/active period changes to past due.
- Unpaid unconfirmed online booking expires; pending receipt protects booking.
- Another customer cannot opt in on behalf of the reservation owner.
- Confirmation/reminder rows are unique; opt-out cancels queued rows.
All temporary records were rolled back. Run smoke check after migration: select eezy_private.launch_maintenance(); check cron.job for eezy-launch-maintenance. Verify anon cannot execute eezy_reconcile_subscription; authenticated cannot read outbox or execute maintenance.
## Required before production
- Actual build result; browser on 320, 375, 430, 768 and desktop widths, check overflow, keyboard, focus, forms and checkout. Test with a verified account, not real customer data.
- Signup/email verification/recovery, owner login, customer and staff permissions, booking/reschedule/cancel, receipt/deposit/commission workflows.
- M-Pesa sandbox with actual approved simulator credentials, successful/failed/cancelled requests and repeated verification. Live Till approval and real provider reconciliation remain blocked. Never use a sandbox response as payment proof.
- Confirm trial length, cancellation cutoff, pricing and approved legal policies with VENN TECH.
- Verify notification templates, sender, phone ownership and consent; build controlled sender and test delivery with consenting users only.
- No main merge until preview and release review pass. Use one branch update for this batch.

## Automated regression additions
- Signup: reject invalid email and overlong password before contacting Auth; allow only recognised EEZY return paths.
- Login: unconfirmed accounts receive no session; customer and owner sessions remain role-scoped.
- Setup: missing session/invalid business slug do not call registration; successful setup opens the getting-started checklist.
- Booking availability: prevent overlapping demo appointments and respect closure, blocked dates, and cancellation.
- Subscription: an expired active period is read-only even before the maintenance job updates its status.
- These tests run in `npm test` and automatically before each Vercel build through `npm run build`. They do not require real accounts or provider secrets.

## Responsive browser smoke test
Run `npm ci`, `npm run build`, `npx playwright-core install chromium`, then `npm run test:mobile`. If using an existing Chromium installation, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable path. The test starts and stops a local production server (port 4173 by default; optionally set EEZY_TEST_PORT). It blocks third-party browser requests and uses only fictional demo data. It does not send messages or payments.
- Verified on 18 December 2026: 35 route/viewport checks (320, 375, 430, 768, 1280 CSS px; home, signup, login, recovery, booking demo, install, dashboard demo), no horizontal document overflow or browser script errors; 375 px demo booking interaction passed.
- The browser suite is a separate local command, not part of Vercel's automatic build. Actual authenticated workspace mobile journeys and real provider delivery still require authorised test accounts.
