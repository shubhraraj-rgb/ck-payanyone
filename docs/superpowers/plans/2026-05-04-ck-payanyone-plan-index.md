# CK Pay Anyone — Implementation Plan Index

> **For agentic workers:** Execute each sub-plan in order. Each produces working, deployable software. Do not start a sub-plan until the previous one passes all tests.

## Sub-Plans (execute in order)

| # | Plan | What it builds |
|---|---|---|
| 1 | [Foundation & Auth](2026-05-04-p1-foundation-auth.md) | Project scaffold, DB schema, Prisma, NextAuth, signup/login/forgot-password, unauthenticated UI |
| 2 | [Home & Balances](2026-05-04-p2-home-balances.md) | Authenticated shell, bottom nav, home screen, balance display, CK Money + Invest enrollment |
| 3 | [Send & Receive](2026-05-04-p3-send-receive.md) | Full send flow (UC-11–19), PaymentSimulator, transaction state machine, activity feed, receive + transfer out |
| 4 | [Requests, Invites & QR](2026-05-04-p4-requests-invites-qr.md) | Money requests (UC-20–22), new user invite/escrow/expiry (UC-28–30), QR codes, payment links (UC-71–75) |
| 5 | [Invest & Profile](2026-05-04-p5-invest-profile.md) | CK Invest tab (UC-37–40), profile/settings, KYC, funding sources, blocks, security, account closure (UC-62–66), account recovery (UC-67–70) |
| 6 | [Admin & Edge Cases](2026-05-04-p6-admin-edge-cases.md) | /admin panel, dispute flows, notifications, all remaining edge cases (UC-52–58), re-KYC (UC-51) |

## Shared conventions (read before starting)
- All API routes live under `app/api/`
- All Zod schemas live in `lib/schemas/`
- All Prisma queries live in `lib/db/` (never query Prisma directly from route handlers)
- PaymentSimulator lives in `lib/payment-simulator.ts`
- Design tokens in `app/globals.css` (CSS variables)
- Component library: ShadCN (`components/ui/`), domain components in `components/`
