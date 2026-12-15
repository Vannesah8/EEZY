# EEZY launch checklist
Working brand: EEZY by VENN TECH; https://eezy.venntech.co.ke planned. Trademark clearance pending.
## Release blockers
- Verify the exact feature branch build. Keep main unchanged until account, booking, and payment tests pass.
- Vercel custom domain and HostAfrica DNS: add the domain in Vercel first, then its exact recommended CNAME. Preserve MX/SPF/DKIM/DMARC records.
- Configure authenticated Brevo sender, SMTP credentials in Supabase, and exact production + test auth redirect URLs. Keep existing recovery email template. Test signup, verification, reset link, reset completion, login and logout with a real authorized test account.
- Configure Paystack test-only key and exact HTTPS callback origin as documented. Run successful and failed checkout tests. Sandbox does not renew subscriptions. Never enter live secrets until verified webhook, durable payment intent, idempotency, reversal handling and merchant settlement design are implemented and reviewed.
- Confirm booking request, approval, cancellation, deposit receipt, employee data isolation, published portfolio consent, and mobile layouts in a real browser.
- Before launch: pending booking expiry, privacy notice / data retention / deletion workflow, complaint/refund process, verified legal business details, commercial hosting permissions, trademark search. Review Kenya data protection obligations with a qualified professional.
## Initial four-week customer test
- Week 1: recruit 10 independent beauty professionals through personal contacts; interview them about no-shows, existing calendars and reminder habits. Offer assisted setup.
- Week 2: onboard five pilot businesses; track first published services and first genuine bookings, not downloads.
- Week 3: ask pilots to share their booking links with existing clients. Record repeat bookings and support requests. Test value before spending on ads.
- Week 4: ask activated pilots if they will pay KES 500/month (KES 200 graduate rate only for eligible users). Measure conversion, retention and support burden. Don't count free trials as revenue.
Targets are planning hypotheses, not promises. No marketing messages are sent from this checklist.
