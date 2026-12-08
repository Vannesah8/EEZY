# EEZY — MVP specification

## Goal
Validate that independent Nairobi nail technicians will pay a recurring subscription to reduce booking administration and keep returning clients organized. Do not introduce paid WhatsApp API messaging or automate handling of appointment deposits before validation.

## Primary user
An independent nail technician with repeat customers, using WhatsApp and/or Instagram to manage appointments.

## MVP user journeys
1. A technician creates an account, selects Kenya / Africa/Nairobi defaults, and configures business name, booking URL, services, prices, and duration.
2. A client opens a public booking link, chooses a service and available slot, and submits a booking request.
3. The technician confirms, rejects, or reschedules the booking and may manually record a deposit sent directly to the technician.
4. The technician sees today's and upcoming appointments, customer profiles, notes, and visit history.
5. The technician generates a WhatsApp message link for confirmations, reminders or rebooking; the technician must click send.
6. The technician records money actually received and expenses, and views a straightforward daily summary.

## In scope
- Mobile-first web interface
- Technician sign-in and isolated tenant data
- Business setup and public booking page
- Service menu with duration, price and active status
- Availability, blocked times and double-booking protection
- Client cards with name, contact, preferences and visit history (photos deferred initially)
- Appointment statuses: requested, confirmed, completed, cancelled, no-show
- Manual deposit status and transaction reference (funds go directly to technician)
- Click-to-send WhatsApp links with consent-aware wording
- Basic earnings, expenses and received-vs-expected totals

## Out of scope (phase one)
- Native mobile applications
- Marketplace and customer discovery
- Automated WhatsApp Business Platform sending
- EEZY escrow, collections or payouts
- Automated M-Pesa STK push
- Inventory, payroll, complicated analytics, customer photo gallery
- Multiple employees and branch management

## Acceptance criteria
- No double-booking of a confirmed slot within one technician's calendar
- A technician cannot see or change another technician's private data
- Bookings and timestamps use Africa/Nairobi correctly
- Client-facing booking works on a low-end mobile browser without login
- Financial summary distinguishes completed service revenue, funds received, expenses and upcoming projected value
- A booking confirmation is not represented as an M-Pesa payment receipt
- Personal data is collected minimally and access is controlled
- A technician can export clients and appointments
- A technician can deactivate their public booking page

## Four-week validation
- Interview 25 technicians
- Recruit 15 trial users
- Target 5+ actual subscriptions paid at KES 500 after trial
- Observe at least 100 genuine appointments
- Track onboarding time, use, objections, cancellations and manual support time

> These validation thresholds and pricing are hypotheses, not established market results.
