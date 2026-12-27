# Local demo

This phase uses browser storage, not authentication or a live database. Only fictional data is permitted. Browser storage is not secure, shared, backed up or suitable for customer records. Booking conflicts are checked locally only, not across devices or tabs. Deposits are recorded manually and are not verified payments. Financial entries are separate from appointment values and deposits; enter each actual receipt once. No public booking or messaging delivery is enabled. Before pilot: replace storage with authenticated tenant-scoped backend, transactional booking checks, validation and access tests.

## Opt in on your computer only
Set `EEZY_LOCAL_DEMO_ENABLED=true` when starting the local Next.js server. `/book` and `/dashboard` are disabled by default and cannot be enabled in a Vercel environment; the old URLs redirect to `/discover` and `/start`. The public homepage contains no fictional names or earnings figures. The two payment sandbox panels and actions are restricted to the authenticated account whose email matches `EEZY_DARAJA_TESTER_EMAIL`. Existing local demo storage is never read by the live workspace.
