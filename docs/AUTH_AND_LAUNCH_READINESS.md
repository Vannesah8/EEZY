# EEZY authentication and launch gates
Updated 2026-12-22.

## Implemented in this batch
- Ordinary customer/business login has a "Keep me signed in" choice. Access tokens remain short-lived and HttpOnly. The refresh token is stored only when requested, on the /start path, for up to 30 days between uses. Refresh rotates the token through Supabase and re-checks confirmed email and platform role. Platform administrators still use the short-lived password-only session. Sign-out and password reset clear the remembered session. No service key or user-entered role is used to authorize a login.
- Normal sign-in links on the home and discovery pages open /start so remembered users return to the account without entering credentials again. Unconfirmed users still cannot sign in.
- Google OAuth routes are guarded by EEZY_GOOGLE_AUTH_ENABLED=false by default. They use a short-lived HttpOnly PKCE verifier, a fixed EEZY provider origin, a validated HTTPS callback origin, internal return-path allowlisting, a confirmed provider user and the same role-scoped session checks. Admin login remains separate.
- Regression tests cover refresh rotation, outage behavior, role boundaries, password reset cleanup, OAuth PKCE and Daraja success/cancellation/timeout classifications. The font test now verifies both Montserrat and the approved Bodoni Moda wordmark without blocking the build.
- The dedicated verified test business has been created using the normal business-registration RPC with its authenticated account identity. It has a standard 14-day trial, no real subscription payments and no live customer data.

## Enable Google safely
1. Create a Google OAuth Web application in the Venn Tech Google Cloud project. Configure its consent screen and only the required identity scopes. Google must permit the intended test users.
2. Add the Supabase callback URI shown in the EEZY project's Google provider configuration to the Google OAuth client. The current project callback is https://hbzmrnwiokuzcddcspsi.supabase.co/auth/v1/callback.
3. Add the OAuth client ID and secret directly in EEZY Supabase Auth > Sign In / Providers > Google. Do not commit them or expose them to browser JS.
4. Add the exact application callback https://eezy-venntech.vercel.app/auth/google/callback to Supabase Auth > URL Configuration. Add the custom-domain callback only once its HTTPS URL is verified. Keep the existing recovery redirect.
5. Set EEZY_GOOGLE_AUTH_ENABLED=true on the intended Vercel environment, and redeploy. Verify new and existing normal accounts, rejection of administrator OAuth sessions, recovery, sign-out, and repeat login. Do not activate the flag until the provider is ready.

## Remaining integration gates
- Resend custom SMTP is configured and domain verified. Confirmation/recovery delivery was accepted by both recipient servers; the user found the messages in Junk. Verify delivery inbox placement, password reset completion and sign-in from actual browsers. Do not disable email confirmation to simplify testing.
- Daraja: approved sandbox consumer key, secret, passkey, simulator number, tester email, exact HTTPS EEZY_SITE_URL, and EEZY_SERVER_SECRET_KEY must be present in the same Vercel deployment environment. Verify the designated account, actual accepted STK response, result query, and durable ledger state. Sandbox results never renew a real subscription. Production Till and real settlement/reversal/refund work remain blocked until merchant approval and sandbox acceptance.
- WhatsApp: the server-only worker and consent-aware durable queue are implemented but disabled. Verified sender/phone ownership, Meta approved templates, provider credentials, cost limits, webhook verification and approved scheduling are required before a consented delivery test; no historical queued messages should be sent.
- Two EEZY maintenance jobs were active when checked; no sandbox payment intents or subscription receipts existed before this batch. Do not create artificial verified receipts or switch live credentials in for sandbox.
- Custom domain HTTPS, mobile device and installed-PWA authenticated journeys, provider callback access, final privacy/retention policy and real account deletion fulfillment, production deployment status and pilot acceptance must be verified before launch. Privacy policy must define retention, identity verification, secure contact, payment-record retention and operator process. No customer records are deleted by this batch.
