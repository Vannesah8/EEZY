# EEZY payments and recovery
## Scope
Paystack is a provisional test provider for EEZY subscription payments only. Do not use live credentials here. Customer funds must not be routed into EEZY's account without a merchant settlement arrangement approved by each salon and the payment provider.
## Sandbox
Set EEZY_PAYSTACK_TEST_SECRET_KEY to the Kenya Paystack account test secret in Vercel preview environment variables. Set EEZY_SITE_URL to the exact HTTPS preview origin for the callback. Keep secrets out of GitHub and chat. Navigate to /start/billing. Test payment and verify on return. Server validates reference, amount (KES minor units), currency and test domain. No real subscription/ledger mutation. The signed, expiring cookie is for testing only. Production requires durable intents, idempotent settlement, signed webhooks, server verification and refund/reversal reconciliation, plus a verified merchant configuration. Mobile money renewals require customer authorization, not silent monthly debits.
## Recovery
Set Supabase Authentication > Email Templates > Reset password to include {{ .Token }}. Set Site URL and allowed redirects to the actual deployed EEZY origin. Configure custom SMTP for delivery to public users. Verify signup, email confirmation, recovery and login with a real test account before launch. No recovery code or password belongs in GitHub or chat.
## Simplified operations
Attendance/check-in and appointment-linked product consumption are disabled. Low-stock indicators removed. Basic stock counts and manual corrections remain, without reorder alerts. Historical records are not deleted. Discount approval, staff schedules and payment review remain.
