# DPCMS — Test Cases & Verification Report

**Project:** Data Privacy & Consent Management System (DPCMS)
**Scope of this build:** Real backend (Node/Express + SQLite) + every application-layer feature wired and functional, with realistic simulated stubs for external systems (Finacle/Aadhaar/AA/NPCI/SOC-SIEM/MFA).
**Date:** 2026-06-16

---

## How to run everything

```bash
# 1. Backend (Express + SQLite)  →  http://localhost:8080
cd server
npm install
npm start                 # seeds the DB on first run

# 2. Frontend (Vite + React)     →  http://localhost:3000
cd ..
npm install
npm run dev

# 3. Automated backend test suite (56 cases: 43 admin + 13 portal)
cd server
node --test test/api.test.js
```

### Admin portal login (`/`) — seeded, real bcrypt-hashed
| Role | Email | Password | Purpose |
|------|-------|----------|---------|
| Super Admin | `admin@kscb.org` | `admin123` | Full access |
| DPO | `dpo@kscb.org` | `dpo12345` | Privacy operations |
| Privacy Steward | `steward@kscb.org` | `steward123` | Branch/vertical ops |
| Auditor | `auditor@kscb.org` | `auditor123` | Read + export |
| Privacy Reader | `reader@kscb.org` | `reader123` | Read-only (used for RBAC negative tests) |

### Data Principal portal (`/portal`) — OTP login, separate from admin
| Field | Value |
|-------|-------|
| URL | `http://localhost:3000/portal` |
| Demo principal | phone `9876543210` (Anil Varghese — has seeded consents, a rights request, a grievance, a nominee) |
| OTP | `123456` (demo master code; in dev the generated code is also shown on screen). Disabled when `NODE_ENV=production`. |
| Any other 10-digit phone | also works — a new data principal is created on first OTP login |

---

## A. Automated backend test suite — `server/test/api.test.js`

**Result: 56 / 56 passing** (43 admin + 13 Data Principal portal — see §B2). Each test runs against the real Express app on a throwaway SQLite DB. Methodology: arrange (seed) → act (HTTP call) → assert (status + body), including negative/edge cases.

| ID | Test case | What it proves | Status |
|----|-----------|----------------|--------|
| TC-AUTH-01 | Login with valid admin credentials | Returns JWT + role + permissions (`*`) | ✅ |
| TC-AUTH-02 | Login with wrong password | Rejected `401`, no token | ✅ |
| TC-AUTH-03 | Login with unknown user | Rejected `401` | ✅ |
| TC-AUTH-04 | Login as DPO / Reader | All seeded roles authenticate | ✅ |
| TC-AUTH-05 | Call protected route with no token | `401` Authentication required | ✅ |
| TC-AUTH-06 | `GET /auth/me` | Returns current user from token | ✅ |
| TC-RBAC-01 | Reader VIEWs purposes | Allowed `200` | ✅ |
| TC-RBAC-02 | Reader tries to CREATE purpose | **Forbidden `403`** (server-enforced RBAC) | ✅ |
| TC-RBAC-03 | DPO creates a purpose | Allowed `201` | ✅ |
| TC-PURPOSE-01 | Duplicate purpose code | Rejected `409` | ✅ |
| TC-PURPOSE-02 | Purposes list envelope | Paginated shape (`totalElements`/`totalPages`) | ✅ |
| TC-CONSENT-01 | Grant consent | ACTIVE record + `sha256:` artefact hash | ✅ |
| TC-CONSENT-02 | Withdraw consent | Status→WITHDRAWN, version bumped to 2 | ✅ |
| TC-CONSENT-03 | Withdraw already-withdrawn consent | Rejected `400` (invalid transition) | ✅ |
| TC-CONSENT-04 | Consent history | Each version snapshotted | ✅ |
| TC-CONSENT-05 | Consent receipt download | Returns artefact + ECF standard label | ✅ |
| TC-CONSENT-06 | Consent metrics | Returns consent/withdrawal rates | ✅ |
| TC-NOMINEE-01 | Add nominee (DPDP §14) | Nominee created against data principal | ✅ |
| TC-RIGHTS-01 | Create→status→action trail | Lifecycle + immutable action log | ✅ |
| TC-RIGHTS-02 | Overdue rights query | Returns SLA-breached requests | ✅ |
| TC-GRIEV-01 | Create grievance + messaging | Two-way messages persisted | ✅ |
| TC-BREACH-01 | Breach dashboard | Aggregates by severity/status | ✅ |
| TC-BREACH-02 | Breach → CERT-In + DPB reports → submit → notify cohort | Full breach workflow incl. statutory deadlines + cohort notice | ✅ |
| TC-ASSESS-01 | DPIA high-risk answers | Auto-scored **CRITICAL** | ✅ |
| TC-ASSESS-02 | PIA low-risk answers | Auto-scored **LOW** | ✅ |
| TC-ROPA-01 | RoPA create with omitted columns | Schema defaults applied (no NULL error) | ✅ |
| TC-VENDOR-01 | Vendor create | Risk fields persisted | ✅ |
| TC-DISCOVERY-01 | Discovery scan | Classifies sensitive elements + auto-populates Data Map | ✅ |
| TC-COOKIE-01 | Cookie auto-scan | Classifies into analytics/marketing/etc. | ✅ |
| TC-COOKIE-02 | Banner CRUD + toggle | Create + active toggle works | ✅ |
| TC-INTEG-01 | List + test connector | Simulated handshake → CONNECTED | ✅ |
| TC-RESEARCH-01 | Research search | Finds DPDP docs by query | ✅ |
| TC-USER-01 | Create user + duplicate guard | `201` then `409` on reuse | ✅ |
| TC-USER-02 | Delete primary admin | Blocked `400` (safety) | ✅ |
| TC-ROLE-01 | Roles present + system-role protection | DPO/Steward/Curator/Reader exist; system role delete `400` | ✅ |
| TC-SETTINGS-01 | Update + read org settings | Persisted round-trip | ✅ |
| TC-NOTIF-01 | Template preview | `{vars}` rendered | ✅ |
| TC-NOTIF-02 | Event dispatch on consent grant | Notification dispatch auto-logged | ✅ |
| TC-AUDIT-01 | Audit log + chain verify | Entries recorded; chain valid | ✅ |
| TC-AUDIT-02 | **Tamper a row → chain breaks** | Detects tampering, reports `brokenAt` | ✅ |
| TC-PUBLIC-01 | Public consent grant (no token) | Self-serve grant works | ✅ |
| TC-PUBLIC-02 | Self-serve my-consents lookup | Lists consents by phone | ✅ |
| TC-404 | Unknown API route | Structured `404` envelope | ✅ |

---

## B. Manual / browser verification (Chromium via preview)

Performed against the running app at `http://localhost:3000` driving the real UI.

| ID | Scenario | Steps | Expected | Result |
|----|----------|-------|----------|--------|
| UI-01 | Login screen renders | Open `/` | "Welcome Back" form with email/password | ✅ |
| UI-02 | Real login | Enter `admin@kscb.org` / `admin123`, submit | Session stored, routed to `/dashboard` | ✅ |
| UI-03 | Dashboard live data | View dashboard cards | Rights=3, Grievances=2, Breach=3 (from backend seed) | ✅ |
| UI-04 | Purposes from backend | Open Consent → Purposes | 5 seeded purposes render (KYC, Account Mgmt, …) | ✅ |
| UI-05 | Breach list from backend | Open Breach → All Incidents | 3 seeded incidents with severity/status | ✅ |
| UI-06 | New Governance nav | Inspect sidebar | "Governance" group: RoPA, PIA/DPIA, Vendor Risk, PbD, Discovery, Data Mapping, Integrations, Research | ✅ |
| UI-07 | RoPA renders | Open Governance → RoPA | 3 seeded activities + columns | ✅ |
| UI-08 | DPIA questionnaire | Open PIA/DPIA → New Assessment | 8 weighted questions + live risk indicator | ✅ |
| UI-09 | Integrations cards | Open Integrations | 8 connectors (Finacle/Aadhaar/AA/NPCI/DigiLocker/DMS/HRMS/SOC) | ✅ |
| UI-10 | Simulated connector test | Click "Test Connection" | Status→CONNECTED + "Simulated handshake…" message | ✅ |
| UI-11 | **UI write path** | Vendor Risk → New Vendor → fill name → Save | Vendor persisted, modal closes, list refreshes | ✅ |
| UI-12 | Settings from backend | Settings → Organization / Roles tabs | Org = "Kerala State Cooperative Bank"; Roles tab lists the 6 real backend roles | ✅ |

---

## B2. Data Principal Portal (`/portal`) — OTP self-service

### Automated (part of `server/test/api.test.js`, all passing)
| ID | Test case | What it proves | Status |
|----|-----------|----------------|--------|
| TC-PORTAL-01 | Request OTP | Returns dev code + master hint | ✅ |
| TC-PORTAL-02 | Invalid phone | Rejected `400` | ✅ |
| TC-PORTAL-03 | Verify OTP (master) | Issues a DP-scoped token | ✅ |
| TC-PORTAL-04 | Wrong OTP | Rejected `401` | ✅ |
| TC-PORTAL-05 | `/portal/me` | Returns own profile + summary counts | ✅ |
| TC-PORTAL-06 | My consents scoped | Every consent belongs to the logged-in principal | ✅ |
| TC-PORTAL-07 | Withdraw + receipt | Withdraw own consent, download receipt (sha256 artefact) | ✅ |
| TC-PORTAL-08 | Raise rights request | Created with `channel=PORTAL`, scoped to me | ✅ |
| TC-PORTAL-09 | File grievance + message | Grievance + two-way message thread | ✅ |
| TC-PORTAL-10 | Manage nominees | Add + list + delete own nominee (DPDP §14) | ✅ |
| **TC-PORTAL-SEC-01** | **Cross-principal access** | DP cannot read/withdraw another principal's consent (404) | ✅ |
| **TC-PORTAL-SEC-02** | **Token wall** | Admin token rejected by portal; DP token rejected by admin API | ✅ |
| TC-PORTAL-SEC-03 | Auth required | Portal endpoints reject no-token requests `401` | ✅ |

### Browser (driven against the running UI)
| ID | Scenario | Expected | Result |
|----|----------|----------|--------|
| UI-P01 | Portal login renders | Bank-green "Privacy Self-Service Portal" with phone field | ✅ |
| UI-P02 | OTP login flow | Phone `9876543210` → OTP `123456` → routed to `/portal/dashboard` | ✅ |
| UI-P03 | Dashboard scoped data | "Hello, Anil" + 3 active consents / 1 request / 1 grievance / 1 nominee | ✅ |
| UI-P04 | My Consents | 4 consents with artefact hashes + History/Receipt/Withdraw | ✅ |
| UI-P05 | Withdraw via UI | Withdraw "Service Analytics" → status flips to WITHDRAWN, list refreshes | ✅ |

---

## C. DPDP-compliance behaviours demonstrated

| DPDP / RFP requirement | Where verified |
|------------------------|----------------|
| Consent withdrawal as easy as giving (§6) | TC-CONSENT-02 |
| Immutable, court-admissible consent artefacts (MeitY ECF) | TC-CONSENT-01, TC-CONSENT-05 (sha256 hash + version snapshots) |
| Right to Nominate (§14) | TC-NOMINEE-01 |
| Breach notice to DPB & affected principals within timelines | TC-BREACH-02 (CERT-In 6h + DPB deadlines + cohort notify) |
| DPIA for significant processing (§10) | TC-ASSESS-01/02 |
| RoPA / accountability evidence | TC-ROPA-01, UI-07 |
| Tamper-evident audit logging (§8 / RFP §14) | TC-AUDIT-01/02 (hash chain + tamper detection) |
| Server-enforced RBAC + least privilege | TC-RBAC-01/02/03 |
| Self-serve data-principal portal (OTP login) | §B2 (TC-PORTAL-01..10 + UI-P01..05) |
| Data-principal isolation / no cross-access | TC-PORTAL-SEC-01/02/03 + §F security review |
| Data discovery & classification | TC-DISCOVERY-01 |

---

## D. Known limitations (honest scope notes)

These are **intentionally simulated**, not production-real, because they require external systems / credentials / contracts that cannot exist in this environment:

- **External integrations** (Finacle, Aadhaar, DigiLocker, Account Aggregator, NPCI, SOC/SIEM) — the connector "Test Connection" performs a simulated handshake and is clearly labelled as such in the UI.
- **Notification delivery** — SMS/email/WhatsApp dispatches are rendered + logged (`notification_dispatches`), not sent through a real gateway.
- **MFA / AD-SSO** — settings + JWT auth are real; hardware MFA and AD/SSO federation are not wired.
- **AI/ML data discovery** — the classifier returns a realistic representative result set per system rather than crawling live data stores.
- **Infra (HA/DR, VAPT, data-residency hosting, SBOM/CBOM)** — out of application scope.

Everything else listed in sections A–C is genuinely functional end-to-end against the real backend and database.

---

## E. Pre-existing type warnings (not regressions)

`npm run typecheck` reports framer-motion `Variants` typing errors in `src/components/ui/onboarding-stages.tsx` and an unused-type warning in `StatusBadge.tsx`. These **pre-date this work**, live in vendored UI components not touched here, and do **not** affect the production build (`vite build` succeeds) or runtime. All newly added code is type-clean.
