# WhatsApp reminder integration
The database stores per-appointment explicit consent, an outbox with confirmation and appointment reminders, due times and deduplication. Maintenance runs every ten minutes. The outbox contains appointment IDs, not copied phone numbers; it is inaccessible to client roles. Turning off consent cancels queued messages. The customer interface states delivery is not active.
## Proposed approved template copy (submit to Meta; no messages sent)
- eezy_booking_confirmed (utility): Your appointment at {{1}} is confirmed for {{2}}. View or manage your booking in EEZY.
- eezy_appointment_reminder (utility): Reminder: your appointment at {{1}} is scheduled for {{2}}. View your booking in EEZY.
- eezy_subscription_expiry (utility; separate business-owner phone verification and consent needed): Your EEZY subscription ends on {{1}}. Sign in to review your subscription.
- eezy_rebook (marketing; separate opt-in needed): Ready to book again? Visit EEZY to choose your next appointment.
## Production prerequisites
Obtain verified WhatsApp Business account, approved sender/phone number and template approvals. Verify API version and provider fees before enabling. Never use an unverified customer-entered number for automated outbound messages without validating ownership/permission. Do not send messages from old queues at launch; expire stale confirmation and reminder jobs. Build an authenticated private worker with atomic claim/lease, retries, provider message IDs, rate limits, spending limits, send-time consent and appointment validation, opt-out handling, delivery webhook verification and reconciliation. No worker sends anything yet. Use separate marketing opt-in for rebooking and business-owner consent for subscription expiry. No messages should be sent to customers until these controls and legal terms are reviewed.
Reference: https://developers.facebook.com/docs/whatsapp/
