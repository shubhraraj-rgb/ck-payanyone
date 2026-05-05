# CK Pay Anyone — App Design Spec
**Date:** 2026-05-04  
**Author:** Shubhra Raj  
**Status:** Draft v1

---

## 1. Overview

A live, shareable internal web app that implements all 75 use cases from the CK Pay Anyone spec. Built for cross-functional teams (PM, engineering, design, risk, legal, compliance, treasury) to interact with realistic P2P payment flows backed by a real shared database and simulated payment rails.

**Not a prototype** — users sign up, create accounts, send/receive simulated money, and all state is persisted in a shared PostgreSQL database. Payment processors (ACH, Plaid, Coinbase, debit card) are mocked via a `PaymentSimulator` service that simulates realistic delays, failure rates, and ACH return codes.

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| UI | React + Tailwind CSS + ShadCN UI |
| Auth | NextAuth.js (email/password, JWT sessions) |
| Data fetching | React Query (TanStack Query) |
| ORM | Prisma |
| Database | PostgreSQL via Supabase (free tier) |
| Validation | Zod |
| Deployment | Vercel (single URL shared with team) |
| Payment mocking | Internal `PaymentSimulator` service |

---

## 3. Design System

Sourced from the CK Money Wallet Figma file (`hsbPOo1Pm1rmF1x7BYMP27`, node `2525-5790`) and the Credit Karma app visual language.

### Colors
```css
--ck-green-primary: #1F7A1F   /* Primary CTA buttons (filled), wordmark */
--ck-navy:          #00254A   /* Nav headers, authenticated UI */
--ck-blue:          #236CFF   /* Links, active states in authenticated UI */
--ck-green-bright:  #7FD000   /* Success indicators, received amount text */
--ck-green-dk:      #5CA000   /* Confirmed success states */
--ck-green-lt:      #EDFAC8   /* Success backgrounds */
--ck-purple:        #6436AF   /* Invest/crypto accent */
--ck-purple-lt:     #EDE9FE   /* Invest backgrounds */
--ck-border:        #D1DEE9   /* Card borders, dividers */
--ck-bg:            #FFFFFF   /* Page background (white, per app screens) */
--ck-muted:         #6B6C72   /* Secondary text */
--ck-amber-lt:      #FEF3C7   /* Warning backgrounds */
--ck-red:           #B91C1C   /* Error states */
--ck-red-lt:        #FEE2E2   /* Error backgrounds */
```

### Typography
- **Font:** Inter (Google Fonts), fallback `system-ui, sans-serif`
- **Amount display:** 700 weight, large (28–36px), monospace-aligned
- **Body:** 14px, 1.65 line-height
- **Labels:** 11px, 700 weight, uppercase, 1px letter-spacing

### Component tokens
- Border radius: `12px` cards, `99px` pills/badges, `8px` inputs
- Shadows: `0 1px 4px rgba(0,37,74,0.08)` card shadow
- Bottom nav height: `64px`
- Page max-width: `430px` centered (mobile-first)

### Status badge colors
| Status | Background | Text |
|---|---|---|
| Completed | `#EDFAC8` | `#5CA000` |
| Pending | `#FEF3C7` | `#92400E` |
| Processing | `#E8F0FF` | `#1A4DBF` |
| Failed | `#FEE2E2` | `#B91C1C` |
| Cancelled | `#F1F5F9` | `#64748B` |
| Expired | `#F1F5F9` | `#64748B` |
| Reversed | `#EDE9FE` | `#6436AF` |

---

## 4. Database Schema

Single shared PostgreSQL database. All users share the same tables.

### `users`
```
id, email, password_hash, display_name, handle (unique),
legal_name, dob, ssn_last4, kyc_status (none|pending|verified|rejected),
kyc_tier (unverified|verified), ck_money_enrolled (bool),
ck_invest_enrolled (bool), default_receive_dest,
is_blocked (bool), is_restricted (bool),
handle_changed_at, created_at, updated_at
```

### `balances`
```
id, user_id FK, ck_balance, ck_money_balance,
ck_invest_fiat_balance, ck_invest_crypto_value,
weekly_sent, weekly_reset_at, updated_at
```

### `transactions`
```
id, idempotency_key (unique), sender_id FK, receiver_id FK,
amount, note, status (enum), funding_source, receive_destination,
fee_amount, fee_type, type (send|request|invite),
invite_phone, invite_email,
initiated_at, processed_at, settled_at,
expires_at, cancelled_at, failure_reason, ach_return_code
```

**Transaction status enum:** `created → pending → processing → completed | failed | cancelled | expired | reversed`

### `money_requests`
```
id, requester_id FK, requestee_id FK,
amount, note, status (pending|fulfilled|declined|expired|cancelled),
fulfilled_by_txn_id FK, expires_at, created_at
```

### `funding_sources`
```
id, user_id FK, type (bank|debit_card),
display_name, last4, is_default, is_verified,
ach_blocked_until, created_at
```

### `crypto_holdings`
```
id, user_id FK, asset (BTC|ETH|SOL|DOGE),
quantity, avg_cost_basis, current_value, updated_at
```

### `blocked_users`
```
id, blocker_id FK, blocked_id FK, created_at
```

### `sessions_devices`
```
id, user_id FK, device_name, platform (ios|android|web),
last_location, last_active, is_trusted, revoked_at
```

### `disputes`
```
id, reporter_id FK, txn_id FK,
type (unauthorized|refund_request|user_report),
status (open|reviewing|resolved|closed),
case_id, resolution, created_at
```

### `notifications`
```
id, user_id FK, type, title, body,
related_txn_id FK, is_read, created_at
```

---

## 5. Application Structure

### Unauthenticated routes
| Route | Description | Use Cases |
|---|---|---|
| `/` | Landing — Log In / Sign Up CTAs | UC-01 |
| `/login` | Email + password login | UC-08, UC-09 |
| `/signup` | New user registration | UC-02 |
| `/forgot-password` | Password reset | UC-67 |
| `/pay/[handle]` | Public payment link (no auth required) | UC-74, UC-75 |

### Authenticated routes (bottom tab nav)
| Route | Tab | Description | Use Cases |
|---|---|---|---|
| `/home` | Home | Balance overview, Send/Request/Scan/Link CTAs | UC-11, UC-14 |
| `/send` | Pay | Send money flow — search, amount, confirm | UC-11–19 |
| `/send/[handle]` | — | Pre-filled send (from QR/link) | UC-73, UC-74 |
| `/request` | Pay | Request money flow | UC-20–22 |
| `/activity` | Activity | Feed, filters, search | UC-41–43 |
| `/activity/[txnId]` | — | Transaction detail | UC-42 |
| `/invest` | Invest | Fiat balance, buy/sell crypto | UC-37–40 |
| `/profile` | Profile | Edit profile, settings | UC-44–51 |
| `/profile/funding-sources` | — | Manage banks & cards | UC-04, UC-05, UC-45 |
| `/profile/receive-prefs` | — | Default receive destination | UC-27, UC-36 |
| `/profile/limits` | — | KYC status, send limits | UC-06, UC-47 |
| `/profile/privacy` | — | Block/report users | UC-48, UC-49 |
| `/profile/security` | — | Devices, sessions, MFA | UC-10, UC-50 |
| `/profile/notifications` | — | Notification preferences | UC-46 |
| `/profile/close-account` | — | Account closure flow | UC-62–66 |
| `/qr` | — | My QR code full-screen | UC-71 |

---

## 6. UI Layout

### Unauthenticated pages (landing, login, signup, forgot password)
- Pure white background (`#FFFFFF`), no nav bar, no bottom tab bar
- **Header:** "Intuit creditkarma" wordmark — "INTUIT" bold black, "creditkarma" in `--ck-green-primary`, lowercase
- **Onboarding carousel:** full-screen slides with large bold black headline (~28px, 700), lighter body copy (~16px, 400) below; dot pagination indicator centered above buttons
- **Buttons:** two full-width stacked buttons at bottom — "Sign Up" filled (`--ck-green-primary` bg, white text) and "Sign In" outline (white bg, `--ck-green-primary` border + text); 8px border radius; ~52px height
- No floating cards or shadows on auth pages — clean white canvas

### Mobile shell (authenticated)
- Max-width `430px`, centered on screen with a subtle device shadow for desktop visitors
- Fixed bottom navigation bar (5 tabs: Home, Pay, Activity, Invest, Profile)
- Fixed top header per page (title + optional back/action buttons)
- Page content scrolls between header and nav

### Bottom navigation tabs
```
🏠 Home  |  ↑↓ Pay  |  📋 Activity  |  📈 Invest  |  👤 Profile
```
Active tab uses `--ck-blue`. Inactive uses `--ck-muted`.

### Home screen layout
1. **Balance card** — CK Balance large, secondary balances (CK Money, Invest) below in smaller text
2. **Action row** — Send, Request, Scan QR, My Link (4 circle buttons)
3. **Recent activity** — last 5 transactions, tap to open detail
4. **Inline banners** — maintenance warnings, KYC prompts, re-KYC alerts (UC-51, UC-58)

---

## 7. Key Flows

### Send money (UC-11–19)
1. Tap Send → search field (handle / phone / email autocomplete)
2. Select recipient → profile card confirm
3. Enter amount + optional note (280 char)
4. Select funding source (CK Balance, CK Money, Bank, Debit Card)
5. Review screen: amount, recipient, source, fee (if any), arrival estimate
6. Tap "Send $X" → idempotency key generated client-side before submit
7. Success animation → activity feed updated

**Edge cases inline:** duplicate warning (UC-17), weekly limit (UC-55), insufficient balance fallback (UC-52), self-send block (UC-54), blocked user silent decline (UC-48), step-up auth >$500 (UC-10)

### New user invite (UC-28–30)
- No CK account found → "Send anyway" confirmation
- Payment held in escrow, status = `pending/unclaimed`
- SMS/email sent with claim link
- 7-day and 14-day reminder emails
- Auto-expire at 21 days → funds returned

### Transaction state machine (UC-18)
All state transitions enforced server-side. Client polls via React Query with 5s refetch on pending/processing transactions. States surface in activity feed with correct badge and available CTAs per state.

### Payment simulator
The `PaymentSimulator` service handles all mocked payment rail calls:
- **ACH pull:** 2s simulated delay, configurable failure rate, realistic R-code returns (R01, R02, R03, R08, R10, R29)
- **Debit card:** instant (500ms), always succeeds unless card manually flagged
- **Coinbase (crypto):** T+1 settlement simulation, price mock via static seed data
- **Balance transfers:** instant, enforces optimistic locking for concurrent sends (UC-57)

---

## 8. Auth & Security

- **Registration:** email + password (bcrypt hashed), email OTP verification
- **Login:** email + password; biometric simulated via "remember this device" checkbox
- **Step-up auth (UC-10):** triggered for sends >$500, handle changes, bank changes, account closure — implemented as a modal OTP confirmation (SMS simulated via in-app notification)
- **Session management:** NextAuth JWT sessions, 30-day expiry; device list tracked in `sessions_devices`
- **Account lockout:** 5 failed attempts → 30 min lock (UC-68)
- **KYC tiers:** unverified ($299.99/week send limit), verified ($4,999/week) — enforced server-side on every send

---

## 9. Notifications

In-app notification bell (header icon) for all notification types from UC-46. Push notifications simulated as in-app toasts. Email notifications logged to console in dev, sent via Resend in production.

---

## 10. Payment Simulator Configuration

A `/admin` page (no auth gate for MVP — internal use only) allows team members to:
- Set a user's KYC tier manually
- Trigger ACH failure with a specific return code
- Force a transaction into any state
- Reset weekly send limits
- Freeze / unfreeze any account
- Advance the mock clock (for testing expiry flows)

This page is essential for legal, risk, and compliance team members to test specific edge cases without waiting for natural state transitions.

---

## 11. Deployment

- **Vercel:** push to `main` auto-deploys. Single URL shared with the team.
- **Supabase:** free tier PostgreSQL. Connection string stored in Vercel env vars.
- **Environment variables:** `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `RESEND_API_KEY` (optional for email)
- **Prisma migrations:** run via `prisma migrate deploy` on each deploy

---

## 12. Out of Scope

- Real payment rails (no actual ACH, Plaid, Coinbase, or card processing)
- Intuit SSO / OKTA integration
- Mobile native app (iOS/Android)
- Real SMS/push notifications (simulated in-app only)
- RegE dispute processing (logged but not actually filed)
- Real KYC document verification (UI flow exists, always auto-approves in simulator)
- Manual KYC approve/reject from admin page
