# EEZY direct M-Pesa integration
## What is implemented
Subscription sandbox only, with OAuth client credentials, M-Pesa Express STK initiation, and STK Query verification. The shared Safaricom test PayBill shortcode 174379 is intentionally hardcoded for safety, not your real Till. The public callback acknowledges receipt without trusting any payload or changing payment or subscription data. The sandbox uses a signed, expiring, HttpOnly browser cookie; it is not a production ledger. Paystack remains optional.
## Setup
1. Sign in at https://developer.safaricom.co.ke/ and create an EEZY sandbox application with M-Pesa Express (sandbox). Use the simulator's provided test passkey and test phone.
2. In Vercel EEZY project settings, Environment Variables, add for Preview only:
   - EEZY_DARAJA_SANDBOX_KEY (consumer key)
   - EEZY_DARAJA_SANDBOX_SECRET (consumer secret)
   - EEZY_DARAJA_SANDBOX_PASSKEY (simulator passkey)
   - EEZY_DARAJA_TEST_PHONE (simulator number, 254 format)
   - EEZY_DARAJA_TESTER_EMAIL (verified EEZY business-owner test account)
   - EEZY_SITE_URL (exact accessible HTTPS preview origin, no trailing path)
   Keep secrets in the dashboard, not GitHub or chat. Use a stable preview domain that Safaricom can reach without login; never bypass protection by exposing sensitive data. No real number or Till should be substituted in sandbox.
3. After the next batched preview build, sign into the test account and visit /start/billing. Start a test, then check status. Test success, cancellation and timeout. The callback URL is /api/payments/daraja/test-callback on the configured origin. No real charges, revenue or renewal occur.
## Live Till approval (not implemented/enabled)
Apply for go-live in Daraja using the existing merchant account. Safaricom must confirm Lipa na M-Pesa Online / M-Pesa Express is enabled for the Till. For CustomerBuyGoodsOnline, use the assigned production BusinessShortCode, production passkey, and approved Till number as PartyB (these can differ). Do not reuse shared sandbox credentials.
Before enabling live collections, implement durable server-side payment intents with amount, currency, merchant identity, authenticated owner, provider IDs, expiry, uniqueness and idempotent state transitions. Verify provider results over authenticated API, reconcile receipt amount and merchant against independent transaction records, handle callbacks arriving early/late and retries, reversals and refunds. Only a verified success may atomically extend the subscription and post revenue exactly once. Mobile money payment requests must be customer-authorized, not silent recurring debits. Require a successful end-to-end sandbox run and merchant approval first.
Salon deposits remain separate from platform subscriptions; each salon's merchant authorization and settlement arrangement must be verified before supporting those funds.
Official portal: https://developer.safaricom.co.ke/ and https://developer.safaricom.co.ke/apis/MpesaExpressSimulate
