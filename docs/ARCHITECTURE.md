# EEZY — Technical architecture (proposal)

## Stack
- Next.js App Router and TypeScript
- Tailwind CSS
- Supabase Auth and PostgreSQL, separate from Venn Tech's other projects
- Vercel deployment after local testing

## Data entities
- profiles: authenticated technician identity
- businesses: tenant identity, slug and time zone
- business_members: membership and owner roles
- services: price in KES, duration, availability
- availability_rules and blocked_periods
- clients: minimal contact details and optional preferences
- appointments: service, client, start/end, status, notes
- payments: deposits/settlements **recorded**, not processed by EEZY
- expenses: type, value, date
- message_actions: manual WhatsApp link intent and staff action, never assert successful delivery without provider evidence
- subscription_records: plan, payment reference and paid-through date

## Security baseline
- Enable row-level security on every tenant-owned table and storage bucket.
- Model tenant membership explicitly; do not rely on client-provided business IDs as authorization.
- Apply server-side input validation, rate limiting, and public booking anti-spam protection.
- Keep Supabase service role secrets exclusively server-side and out of Git.
- Avoid storing M-Pesa PINs, unnecessary payment data and customer photos in initial MVP.
- Consider consent, privacy notices, retention/deletion, audit logs and exports before pilot use.
- Use database constraints or transactions for concurrent booking conflict prevention; UI-only checks are insufficient.

## Data / finance rules
- Store currency in integer Kenyan cents or decimal with fixed precision, never floating-point money.
- Store timestamps in UTC and display in Africa/Nairobi.
- Differentiate recorded payment receipts, invoiced/completed service value and projected bookings.
- No automatic WhatsApp messages during initial pilots.

## Milestones
1. Research + clickable mobile booking prototype.
2. Authentication, tenant model and RLS.
3. Services, availability and public booking.
4. Client records, manual messaging and deposit status.
5. Earnings/expense reports, export and pilot QA.

## Deployment gate
Do not deploy production booking until auth, RLS, double-booking and data handling have been tested. Free-tier commercial suitability and current quotas must be verified with providers.
