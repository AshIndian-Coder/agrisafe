# AgriSafe security model

## Row-level security (RLS) — how it works here

MySQL has **no native row-level security policies** (that feature is
PostgreSQL's). AgriSafe therefore enforces row-level access at the
application layer, in three layers:

1. **Role gates (who may call what).** `SecurityConfig` maps URL spaces to
   authorities: `/farmer/**` → `ROLE_FARMER`, `/agents/**` → collecting /
   nodal / testing agents, `/manufacturers/**`, `/distributors/**`,
   `/retailers/**`, `/government/**`, `/testing/**`. Stateless JWT auth,
   Argon2id PIN hashing, PIN lockout after repeated failures.

2. **Owner-scoped queries (whose rows you can see).** List/read endpoints
   filter by the authenticated principal, e.g. farmer lots via
   `findByFarmerUuid`, complaints via the complainant, wallet via the
   signed-in user, supplier/distributor desks via current custodian.
   Mutations check ownership (e.g. lot delete requires
   `lot.farmerUuid == caller`).

3. **Least-privilege database account.** The app connects as
   `agro_trace_user@localhost` with privileges on `agrisafe.*` only — no
   global privileges, no `SUPER`, no `GRANT OPTION`, no remote login.

**Intentional transparency exception:** lot detail/trace reads
(`GET /lots/{id}`, `/lots/{id}/trace`, and the public consumer trace at
`/public/products/{qr}`) are readable by authenticated participants (the
public one by anyone with the QR). A traceability chain is worthless if
only the current owner can read it, so read access is broad while every
*write* is custodian- and role-checked. If hard multi-tenant isolation is
ever required, migrate to PostgreSQL and express layer 2 as RLS policies
on `organization_id`/owner columns.

## Authentication & OTP

- Email + 6-digit PIN (Argon2id, lockout after 5 failures for 30 minutes).
  The PIN is the login credential — deliberately. Email delivery must never
  become a single point of lockout for every user.
- **Signup requires a verified email OTP, enforced server-side**:
  `POST /auth/signup` rejects the request unless the address completed
  `/auth/otp/verify-signup` with the exact code inside its 5-minute window;
  the verified record is consumed on use.
- **Login OTP is a configurable step-up, not a hard dependency.** Verifying
  a login OTP returns a 5-minute signed `emailVerifiedToken`. Login only
  requires it when `app.security.login-require-otp=true` (default **false**).
  Enable it only behind a dedicated transactional mail provider (below).
  The login UI offers "Sign in with PIN instead" so an email outage degrades
  to PIN-only sign-in instead of a total lockout.
- **Layered OTP abuse controls** (all → HTTP 429):
  per-IP cap 30/hour (in-memory; move to Redis when multi-instance) →
  per-email+purpose resend cooldown 30s (DB-backed) → per-email+purpose cap
  10/hour (DB-backed). Codes expire in 5 minutes, lock after 5 wrong
  attempts. Tuning: `OTP_COOLDOWN_SECONDS`, `OTP_MAX_PER_HOUR`,
  `OTP_MAX_PER_IP_PER_HOUR`.
- **Delivery is asynchronous with retries** (bounded thread pool, 3 attempts
  with backoff, 10s SMTP timeouts) and happens after the OTP row commits —
  a slow or-down mail server cannot stall web requests or DB transactions.
  A daily circuit-breaker (`MAIL_DAILY_LIMIT`, default 450) stops sending
  before provider quotas are burned; failures fall back to the backend log
  (dev/un-stick-the-demo path) and log at ERROR for operators.

### Mail provider (production)

Reserved/test recipient domains (`MAIL_BLOCKED_DOMAINS`: RFC 2606 domains,
`.local`, and the local demo fixtures) are logged instead of sent. Bounces to
fake addresses are a real reputation signal and can get a shared sender
rate-limited or spam-filtered.

The sender is plain SMTP from configuration (`MAIL_HOST/PORT/USERNAME/
PASSWORD/FROM_NAME`), so swapping providers is env-only:

| Provider | MAIL_HOST | Notes |
|---|---|---|
| Gmail (current, demo) | `smtp.gmail.com:587` | Consumer accounts cap ~500 recipients/day — **demo only**. Needs an App Password. |
| Amazon SES | `email-smtp.<region>.amazonaws.com:587` | Raise `MAIL_DAILY_LIMIT` after sandbox exit (50k/day). Verify domain + DKIM. |
| Resend | `smtp.resend.com:465` (SSL) or `:587` | Username `resend`, password = API key. `MAIL_DAILY_LIMIT=2900` on free tier. |
| SendGrid | `smtp.sendgrid.net:587` | Username `apikey`, password = API key. |

Until a provider with real quotas is wired, expect consumer-Gmail
sending to throttle (Google also temporarily blocks sign-ins after bursts
of failed attempts — check <https://myaccount.google.com/security> and
confirm activity, or regenerate the App Password).

## Transport & platform

- CORS is an explicit allow-list (`CORS_ALLOWED_ORIGINS`, default
  `http://localhost:5173`) — never `*`.
- Security headers: `X-Frame-Options: DENY`, `X-Content-Type-Options`,
  `Referrer-Policy: no-referrer`.
- Actuator exposes only `health,info,metrics,prometheus` (never `env`);
  everything except health/info requires `ROLE_SYSTEM_ADMIN`.
- All secrets live in `backend/.env` (git-ignored). **Production must set a
  real `JWT_SECRET`** — the value in `application.yml` is a development
  default. Swagger UI is permit-all for the demo; restrict it before any
  public deployment.
- `.env` discovery is working-directory independent (backend/, repo root, or
  the repo's parent directory); pin an explicit file with
  `AGRISAFE_ENV_FILE` if needed. Environment variables always take precedence
  over values from `.env`.
- Blockchain anchoring is currently parked (`BLOCKCHAIN_ENABLED=false`);
  credentials stay in `.env` for reactivation.
