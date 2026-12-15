# Operations batch
- Owner: /start/operations for basic stock records and discount review.
- Staff: /start/team for pre-payment discount requests.
- Published photos can become storefront covers from /start/portfolio.
- Customer dashboard shows recent booking activity; this is not push or WhatsApp delivery.
- Password reset: /recover sends the existing Supabase recovery email link. PKCE callback at /recover/callback exchanges the code and opens the new-password form in the requesting browser. See PAYMENTS_AND_RECOVERY.md for exact redirect configuration and SMTP testing.
- Payment preparation: existing receipt and deposit tables are manual reconciliation, not automated M-Pesa. Before implementing live collections, choose a merchant provider and confirm the settlement recipient for every business. See PAYMENTS_AND_RECOVERY.md for the test-only Paystack checkout. Use sandbox credentials in server-only environment variables, authenticated request initiation, provider transaction verification, amount/currency/merchant matching, unique idempotency keys, a durable pending/succeeded/failed state, and separate test/live environments. Never approve a receipt from an unverified callback or screenshot. No payment gateway or WhatsApp credentials are stored or requested here.
- Keep branch changes batched; build and verify in preview before merging to main.