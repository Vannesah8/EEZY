# Eezy MVP — pilot scope

## Goal
Validate whether independent beauty professionals in Nairobi will pay to manage bookings, clients and earnings with Eezy. No broad marketplace or native app in the pilot.

## Initial plans (unverified commercial hypotheses)
- Starter — free, maximum 20 bookings/month
- Graduate — KES 200/month, introductory offer for verified beauty graduates; propose first 12 months
- Pro — KES 599/month
- Studio — KES 1,999/month for up to 5 technicians
- Paid WhatsApp API messages are **not** included in subscription prices. Pilot uses manual click-to-send WhatsApp links.

These amounts are UI proposals, not active subscriptions. Enforce feature limits on the server before billing.

## Product roles
1. Venn Tech administrator: basic operational view, no unnecessary client PII.
2. Business owner/technician: manage own businesses, services, appointments, clients, ledger.
3. Customer: view a published business and request an appointment. **Never permit anonymous direct writes to the database**; use server-side validation, throttling and spam controls.
4. Academy partner (later): verify eligible graduates through a controlled administrative workflow.

## Financial definitions
- **Money received:** sum of separately recorded income ledger entries (cash, M-Pesa, bank). A deposit is one income entry when received. The remaining balance is a second entry only when actually received.
- **Expenses:** sum of paid business-expense entries.
- **Net operating earnings:** money received minus paid business expenses. Do not label this accounting net profit.
- **Expected revenue:** booked service prices for future appointments. Display separately from money received.
- All money is stored as integer **cents** and displayed in KES.
- Store timestamps in UTC / timestamptz. Report calendar periods in Africa/Nairobi.

## Milestones
- [x] Repo created
- [x] Next.js source scaffold and responsive branding
- [x] Fictional interactive financial demo
- [x] Public appointment-booking preview (demo only)
- [x] Initial Supabase SQL schema and tenant policies (NOT applied yet)
- [ ] Install dependencies, test typecheck/lint/build
- [ ] Create separate Eezy Supabase project and apply reviewed migration
- [ ] Implement real auth, onboarding and tenant-scoped CRUD
- [ ] Implement server-validated customer booking
- [ ] Implement real financial ledger and export
- [ ] Implement graduate verification and subscription collection
- [ ] Pilot with 15 businesses, seek at least 5 paying users

## Security and launch conditions
- Never commit live credentials. Use `.env.local` and deployment secrets.
- Supabase service-role keys must only exist server-side.
- Review all row-level security policies and test negative cross-tenant access.
- Deploy only after database isolation, booking concurrency, backups and privacy notices are validated.
- No customer funds are held by Eezy; individual businesses receive M-Pesa deposits directly.
- Graduate certificates may contain sensitive personal data; request the minimum necessary and set a retention period.

## Local commands
```bash
git clone https://github.com/Vannesah8/EEZY.git
cd EEZY
npm install
npm run dev
npm run typecheck
npm run lint
npm run build
```

The preview is at `/`, the fictional dashboard at `/dashboard`, and the booking preview at `/book/demo`.
