# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

All supply-chain roles are first-class; design and scope trade-offs must not privilege one role over another.

- **Farmers** register harvest lots and follow them downstream.
- **Collection agents, nodal-centre agents, testing agents, and suppliers** receive, split, test, and route goods in the field.
- **Manufacturer, distributor, and retailer employees** merge, bundle, dispatch, and receive goods at each industrial and commercial stage.
- **Government employees and investigators** review fraud flags, complaints, and complete custody histories.
- **Consumers** verify a product from its QR code without an account.

## Product Purpose

AgriSafe makes every custody handoff in the agricultural supply chain verifiable, so each participant — and the person buying the food — can trust where it came from and how it was handled. Success is a production launch with real participants across the chain, where every role sees exactly the trail it is entitled to and a buyer can scan one QR code to see the complete history.

## Positioning

One custodian trail, one consumer QR, tiered truth. Operational participants see the custody history of what they handled, with coordinates and handoff events, up to the point they transfer ownership control — and nothing after it. The end buyer sees the whole journey from origin, but without personal names or exact coordinates: city-level locations, testing-centre names, and test outcomes such as “14 quality tests passed.” The defensible claim is this visibility model and the proof attached to each handover, not a blockchain badge.

## Operating Context

- Physical, multi-stage supply chain: farmer → collection agent → nodal centre → supplier → manufacturer → distributor → retailer → consumer.
- Field and counter work on web-connected phones: camera QR scans, GPS fixes, and 6-digit PIN confirmation at handoffs.
- Lots split into packages at nodal centres; manufacturer lots merge parents with lineage preserved; bundles aggregate packages for distribution and retail.
- Quality testing runs against FSSAI test profiles; failed tests quarantine goods and raise flags.
- A government investigation desk reviews flags, complaints, and complete lot histories.
- Consumers scan the QR on a pack after purchase, or open the public verification page directly.
- Built as a Smart India Hackathon prototype; the current target is production launch.
- Existing repository stack: React 19 + TypeScript + Vite frontend, Spring Boot 3.4 / JDK 21 backend, MySQL 8 with Flyway migrations.

## Capabilities and Constraints

- Eleven roles across the chain, each with its own workspace and tools.
- Authentication is email plus a 6-digit PIN (Argon2id), with email OTP for signup and an optional login step-up; JWT access and refresh tokens; PIN lockout and OTP rate limits.
- Operational handoffs require a QR scan, a GPS fix, and a PIN confirmation; QR tokens are single-use, and replay attempts are rejected and flagged.
- Lineage preserved across lot creation, package splitting, manufacturer lot merging, bundle creation, and retail receipt.
- FSSAI standards engine and product-specific test profiles; seeded catalog of 15 products, 21 test definitions, and 13 product-specific profiles.
- Fraud/anomaly flags, complaints, government investigation workflows, audit logging, and a per-user wallet page.
- Blockchain (Polygon Amoy) exists only as an integration boundary and is currently switched off (`BLOCKCHAIN_ENABLED=false`). Future work must never claim an on-chain anchor unless a real transaction exists.
- AI/ML exists only as an integration boundary with a mock implementation; no production model is confirmed.
- Government identity registries (Aadhaar, PF, employee, GST) are mocked in the prototype. Production launch requires real registry integrations; the provider and rollout are undecided.
- Production hardening still required: a real transactional mail provider, production secrets, restricted Swagger access, and real identity verification.
- Terminology: the user-facing product name is **AgriSafe**; backend artifacts still carry the legacy name **Agro Trace**.
- All data is fictional except FSSAI reference standards.

## Brand Commitments

- User-facing name: **AgriSafe**.
- Existing public voice: plain-spoken and record-keeping in tone; “Every handover, on the record.”
- The Smart India Hackathon prototype origin is part of the product story.

## Evidence on Hand

- Working React frontend and Spring Boot backend in this repository, with role-based routing, public consumer verification, QR scanning, GPS capture, and PIN confirmation.
- Seeded demo data: 20 fictional Aadhaar identities, 11 mock PF records, 15 agricultural products with varieties, 21 test definitions, 13 product-specific test profiles, and FSSAI reference standards sourced from official regulations.
- Pre-verified prototype logins documented in `backend/FRONTEND_INTEGRATION.md`.
- No real customer data, partner agreements, testimonials, press coverage, production traffic, or certifications. Future work must not fabricate them.

## Product Principles

1. **One trail, tiered visibility.** Each participant sees the history of what they handled through the point they transfer control; later custody events stay out of view.
2. **Consumer truth without exposure.** Buyers get the whole journey from origin, with city-level locations, testing-centre names, and test outcomes — never personal names or exact coordinates.
3. **Every handover must be proven.** A custody claim needs a QR scan, a GPS fix, and a PIN confirmation; no exceptions for convenience.
4. **Claims must match reality.** Quality claims trace to recorded tests; integration states are labeled honestly; nothing is presented as on-chain or AI-powered when it is not operating.
5. **Every role is first-class.** Farmers, agents, labs, industry, retailers, government, and consumers all deserve a considered workspace, because the chain is only as trustworthy as its least-served link.
