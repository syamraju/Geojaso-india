# DPCMS — Missing Features & Flow Designs

**Companion to:** `FEATURE-GAP-ANALYSIS.md`
**Purpose:** For every module the gap analysis marks ❌ (missing) or 🟡 (UI-only / mock), this document defines the **flow** to be built — actors, step sequence, the **screens to design**, key components, and the DPDP / RFP obligation each flow satisfies.
**Client:** Kerala State Cooperative Bank (KSCB) — Ref. DPCMS/088/25-26
**Date:** 2026-06-16

---

## How to read this doc

Each flow is written as:

- **Gap** — what exists today vs. what's missing (cross-ref the gap analysis section).
- **Actors** — who drives the flow.
- **Flow** — numbered step sequence (the happy path + key branches).
- **Screens to design** — new pages/modals to add to the portal (and the principal-facing app).
- **Key components & data** — the notable UI widgets and the data each step writes.
- **Satisfies** — the RFP clause / DPDP section it closes.

Legend for screen ownership: **[Admin]** = admin portal · **[DP]** = Data Principal self-service · **[Public]** = unauthenticated · **[System]** = backend/automation, no UI or background-only.

---

# PART A — Existing pages (current-state inventory)

These already exist and were screenshotted. They form the baseline the new flows extend.

| Module | Pages present | State |
|--------|---------------|-------|
| Auth | Login | Mock localStorage auth |
| Dashboard | Home / KPI cards | Single shared dashboard |
| Consent | Overview, Records, Purposes, Collect (onboarding) | UI shell, no persistence |
| Notices | List, Editor (live mobile preview), Templates, Consent logs | UI + version control |
| Notifications | Templates | Templates only, no dispatch |
| Rights | List, Detail | Admin status flow only |
| Grievances | List, Detail | Present |
| Breach | Dashboard, List, Detail, Report builder (CERT-In/DPB) | Best-developed module |
| Cookies | Banner list, Banner builder (live preview), Consent logs | Manual entry, no scan/block |
| System | Audit log, Settings (Org / Security / Notifications / Users / Roles) | RBAC matrix UI, MFA toggle only |

Everything below is **net-new** design work.

---

# PART B — Missing flows to design

## P0 — Foundation (security & platform)

### B1. Real authentication — AD / SSO + MFA + server-enforced RBAC
**Gap:** §14, §19 — login is a hardcoded admin in `localStorage`; Keycloak wired but unused; MFA is a UI toggle; roles are a UI matrix, not enforced. (Gap analysis §14, §19.)

**Actors:** Admin / DPO / Branch user · Identity Provider (AD / Keycloak / SSO) · Authorizer (server).

**Flow:**
1. User opens portal → redirected to IdP (OIDC/SAML) login, not a local form.
2. Primary auth against Active Directory / SOS standard.
3. **Step-up MFA** challenge for privileged roles (TOTP / push / WebAuthn).
4. IdP returns signed token with role + branch/zone claims.
5. Portal exchanges token; **server** resolves effective permissions (RBAC + least privilege + segregation of duties).
6. Every API call re-checks authorization server-side; UI only hides what the server already forbids.
7. Network-range / IP allow-list check; session timeout + max-attempt lockout enforced server-side.

**Screens to design:**
- **[Public]** SSO redirect / IdP chooser (if multiple populations).
- **[Public]** MFA challenge screen (enroll + verify).
- **[Admin]** Settings → Security: bind real IdP config, MFA policy per role, IP ranges, PAM hooks (replaces today's toggle-only tab).
- **[Admin]** Role editor that writes **enforced** permission sets (extends today's Roles tab).
- **[Admin]** Active sessions / device list with forced logout.

**Satisfies:** RFP §14 (AD/SOS auth, MFA, RBAC, network restriction, PAM), §19 real authn/z.

---

### B2. Backend, persistence & immutable/tamper-evident audit log
**Gap:** §19 — no backend, no DB; data is `localStorage`/mock; audit log is mutable & client-side.

**Actors:** All modules · Audit service · DPO/Auditor.

**Flow:**
1. Every module writes through API → India-hosted DB (data localisation).
2. Each state-changing action emits an audit event: `{actor, action, entity, before, after, ip, ts}`.
3. Audit events are **append-only**, hash-chained (each row stores `prevHash`), optionally anchored/signed → tamper-evident.
4. Audit log retained ≥ 1 year (DPDP Rules), exportable, filterable.
5. SOC/SIEM forwarder streams security events out.

**Screens to design:**
- **[Admin]** Audit log (already exists as UI) upgraded with: hash-chain integrity badge ("verified / broken"), per-row `prevHash`→`hash`, export with signature, retention indicator.
- **[Admin]** Audit integrity verifier (re-compute chain, show first broken link).
- **[System]** SIEM/SOC connector config under Integrations.

**Satisfies:** §14 (encryption, immutable logs, SOC/SIEM, localisation), §19, DPDP §8(5)+Rules.

---

## P0 / P1 — Core DPDP compliance flows

### B3. Data Principal self-service portal *(entirely missing — highest user-facing gap)*
**Gap:** §5A.1–2, §5B.3 — there is no principal-facing portal; everything is admin-side.

**Actors:** **Data Principal** (bank customer).

**Flow:**
1. **[Public/DP]** Principal signs in (mobile OTP / Aadhaar / DigiLocker / net-banking SSO).
2. Lands on a **My Privacy** dashboard: active consents, pending requests, nominees, notices received.
3. **View consent** → per-purpose, with timestamp, data shared, processor list, expiry.
4. **Withdraw consent** — one tap, "as easy as giving" (DPDP §6(4)); triggers downstream enforcement (B5).
5. **Download consent history** — signed receipt / artefact (B4).
6. **Raise a rights request** (access / correction / erasure / nominate) → feeds the DSAR workflow (B6).
7. **Track request** status with transparent comms timeline.
8. **Manage nominee** (B8).

**Screens to design:**
- **[DP]** Sign-in (multi-method).
- **[DP]** My Privacy dashboard.
- **[DP]** Consent detail + withdraw modal.
- **[DP]** Consent history / download receipts.
- **[DP]** "Raise a request" wizard (type → details → identity verify → submit).
- **[DP]** Request tracker (timeline + messages).
- **[DP]** Nominee management.

**Satisfies:** §5A.1, §5A.2, §5B.3, §17 self-service revocation; DPDP §6(4–6), §11, §12, §13.

---

### B4. Consent Manager pattern + immutable, court-admissible artefacts (MeitY ECF)
**Gap:** §1A.17 — `artefactHash`/`signatureStatus` fields exist but are unused; no hashing/signing; consent not interoperable.

**Actors:** Principal · Consent service · Signing/timestamp service · (national consent stack, when live).

**Flow:**
1. Principal is shown the **notice** + **itemised, non-bundled** purposes (DPDP §6 — no pre-ticked boxes).
2. Principal makes a **clear affirmative action** per purpose.
3. System assembles a **consent artefact** (MeitY Electronic Consent Framework schema: principal id, fiduciary, purposes, data categories, validity, revocation method).
4. Artefact is **canonicalised → hashed (SHA-256) → digitally signed → timestamped**.
5. Stored immutably in the central consent repository with version + signature status = `signed`.
6. **Receipt** delivered to principal (download + B14 notification).
7. Exposed via a Consent-Manager-compatible API so other fiduciaries / the national stack can verify.

**Screens to design:**
- **[Public/DP]** Granular purpose grant screen (extends today's public page) — explicit affirmative toggles, plain-language purpose cards.
- **[DP/Admin]** Consent receipt view: artefact JSON, hash, signature badge, "verify" action.
- **[Admin]** Consent record detail upgraded: artefact hash, signature status, version chain, immutability lock.
- **[System]** Consent Manager API surface (config screen under Integrations).

**Satisfies:** §1A.4–17, §1A.20, §17 immutable audit; DPDP §6, §6(7–9) consent manager.

---

### B5. Consent revocation → downstream enforcement & lifecycle automation
**Gap:** §1A.13–14, §1A.18, §1A.21 — withdraw UI exists but no enforcement, no automation, no expiry/revaluation jobs.

**Actors:** Principal/Admin · Consent lifecycle engine · Processors / internal systems.

**Flow:**
1. Trigger: principal withdraws, OR purpose ends, OR `expiresAt` reached, OR revaluation period elapses.
2. Lifecycle engine sets consent → `withdrawn/expired` (immutable event).
3. Engine **propagates** the change to every downstream processor & internal system (CBS, CRM, marketing) via the integration bus.
4. Each processor returns an enforcement acknowledgement → recorded.
5. Triggers erasure/stop-processing where required (DPDP §8(7)); triggers renewal comms (B14) before expiry.
6. Dashboard shows enforcement status per consent (pending / confirmed by all processors).

**Screens to design:**
- **[Admin]** Consent lifecycle board (Kanban: active → expiring → withdrawn → enforced).
- **[Admin]** Enforcement tracker per consent (processor acknowledgement matrix).
- **[Admin]** Lifecycle rules config (expiry windows, revaluation cadence, renewal triggers).

**Satisfies:** §1A.13–14, §1A.18, §1A.21–22, §17 automated expiry/renewal; DPDP §8(7).

---

### B6. Rights request (DSAR) workflow engine + processor propagation
**Gap:** §5A.3, §5B.1–5, §5C.1 — only an admin status flow; no configurable engine, no discovery, no processor propagation.

**Actors:** Principal · DPO/handler · Verification service · Source systems · Processors · Approver.

**Flow:**
1. **Intake** — request arrives (from B3 portal, email, branch, net-banking) → unified register.
2. **Identity verification** — verify the requester is the principal (OTP / Aadhaar / KYC match).
3. **Triage & assign** — route by type (access/correction/erasure/nominate) + SLA clock starts.
4. **Discovery** — fan-out queries to integrated systems to locate the principal's data.
5. **Fulfil** — compile access package / apply correction / orchestrate **erasure across fiduciary + processors**; agents verify deletion artefacts.
6. **Approve** — multi-level approval for destructive actions.
7. **Respond** — deliver outcome to principal; transparent comms at each step.
8. **Close & log** — resolution time recorded; immutable audit.

**Screens to design:**
- **[Admin]** Request intake queue (all channels).
- **[Admin]** Identity-verification panel.
- **[Admin]** Configurable workflow builder (stages, SLAs, approvers).
- **[Admin]** Discovery results (data found per system).
- **[Admin]** Erasure orchestration board with processor acknowledgement.
- **[Admin]** SLA / RAG tracking dashboard.
- **[DP]** Request tracker (shared with B3).

**Satisfies:** §5A.3–5, §5B.1–5, §5C.1, §5D.1–2; DPDP §11, §12.

---

### B7. Verifiable parental / guardian consent for minors & PwD
**Gap:** §1A.8–9, §18 (DPDP §9) — no age gate, no guardian flow, no assisted mode for PwD/illiterate.

**Actors:** Child/PwD principal · Parent/Guardian · Verification service (DigiLocker / Aadhaar).

**Flow:**
1. **Age / capacity detection** at consent time (DOB from KYC, or self-declared with check).
2. If `< 18` or guardianship flag → **block self-consent**, branch to guardian flow.
3. **Guardian invite** — capture guardian contact; send verifiable link.
4. **Guardian identity + relationship verification** (DigiLocker document / Aadhaar e-KYC).
5. Guardian reviews notice and **grants on the child's behalf**; record links child ↔ guardian.
6. Enforce **no tracking / no targeted ads** flag on the child's record (DPDP §9(3)).
7. **PwD / illiterate assisted mode** — accessible, narrated, branch-assisted capture with witness/guardian.

**Screens to design:**
- **[Public]** Age-gate / capacity check screen.
- **[Public]** Guardian invite + verification screen.
- **[Public]** Guardian consent grant (with relationship proof).
- **[Public]** Accessible/assisted consent mode (large text, audio, regional language, witness capture).
- **[Admin]** Minor/guardian records view with no-track enforcement badge.

**Satisfies:** §1A.8–9; DPDP §9 (verifiable parental + guardian-of-PwD consent).

---

### B8. Right to nominate
**Gap:** §5A.3e, §18 (DPDP §14) — not implemented.

**Actors:** Principal · Nominee · Verification service.

**Flow:**
1. Principal opens **Nominate** in self-service portal.
2. Adds nominee (name, relationship, contact); can **modify or revoke** anytime.
3. Nominee identity verified.
4. Principal sets **activation condition** (death / incapacity) and scope of nominee access.
5. On a verified triggering event, nominee gains the defined access to exercise the principal's rights.
6. All nominate/modify/revoke actions logged immutably.

**Screens to design:**
- **[DP]** Nominee list + add/modify/revoke.
- **[DP]** Nominee verification + scope/activation settings.
- **[Admin]** Nominee register + activation review.

**Satisfies:** §5A.3e; DPDP §14.

---

### B9. 22-language notices & consent + transliteration; legacy bulk rollout
**Gap:** §1A.23, §8A.3, §18 — only 5 languages; no transliteration; no bulk rollout to legacy customers.

**Actors:** Content/DPO · Translation+transliteration service · Legacy customer base.

**Flow:**
1. Author notice/consent in source language.
2. **Auto-translate + transliterate** into all 22 Eighth-Schedule languages (review/override per language).
3. Principal is served the notice in their **preferred language** (web/app/branch/kiosk).
4. **Legacy rollout** — campaign to push refreshed multilingual notices to existing customers; track delivery & re-consent.

**Screens to design:**
- **[Admin]** Notice editor language matrix (22 langs, status: machine / reviewed / published) — extends today's editor.
- **[Admin]** Transliteration review panel.
- **[Admin]** Legacy rollout campaign builder + progress dashboard.
- **[Public/DP]** Language switcher on notice/consent pages.

**Satisfies:** §1A.23, §2B2, §8A.3; DPDP §5(3).

---

## P1 — Mandated modules (currently absent)

### B10. RoPA + Data Mapping Automation
**Gap:** §3, §18 RoPA — entirely missing.

**Actors:** Privacy steward · Data-map engine · Source systems.

**Flow:**
1. Register **processing activities** (purpose, legal basis, data categories, retention, system of record).
2. **Auto-map** activities to systems/data via discovery (B11) — reduce manual entry.
3. Maintain the **Records of Processing Activities** register; version + owner per entry.
4. Feed RoPA into DPIA (B12) and consent purposes.

**Screens to design:**
- **[Admin]** RoPA register (list + detail per activity).
- **[Admin]** Processing-activity editor (purpose → legal basis → data category → retention → SoR).
- **[Admin]** Data-flow map (visual lineage: source → purpose → processor).

**Satisfies:** §3, §4 (lineage/metadata), §18 RoPA.

---

### B11. Data discovery & classification (AI/ML)
**Gap:** §5B.5, §6, §7 — no discovery/classification anywhere.

**Actors:** Data engineer · Discovery/ML service · Data sources.

**Flow:**
1. **Connect data sources** (CBS, DMS, HRMS, databases, file stores) via read connectors.
2. **Scan** schemas/content on a schedule.
3. **AI/ML classify** columns/fields → PII / SPDI / sensitivity tier + confidence.
4. Steward **reviews & confirms** classifications.
5. Classified inventory feeds RoPA (B10), DPIA (B12), discovery for DSAR (B6).

**Screens to design:**
- **[Admin]** Source connector setup.
- **[Admin]** Scan scheduler + run history.
- **[Admin]** Classification results grid (field → category → confidence → confirm/override).
- **[Admin]** Sensitivity heatmap by system/branch.

**Satisfies:** §5B.5, §6 (AI/ML discovery), §7 data-map integration.

---

### B12. Privacy / Data Protection Impact Assessment (PIA / DPIA)
**Gap:** §6, §7 — both modules absent.

**Actors:** DPO · Privacy steward / branch · Approvers · Vendors.

**Flow:**
1. **Trigger** assessment (new processing, high-risk change, periodic, or proactive).
2. Pick a **template** (DPDPA / regulator-specific).
3. Describe processing incl. 3rd parties; pull from RoPA (B10).
4. **Auto risk scoring** (risk matrix) + **AI smart auto-fill** suggestions.
5. Define mitigations/controls.
6. **Multi-level approval** with auto-reminders, escalation, follow-ups.
7. Document upload + vendor collaboration.
8. **Monitoring dashboard** — real-time status, SLA RAG, branch/zone/dept scorecards, alerts.

**Screens to design:**
- **[Admin]** Assessment list + assign + due dates.
- **[Admin]** Template-driven questionnaire (with auto-fill).
- **[Admin]** Risk matrix / auto-score panel.
- **[Admin]** Approval workflow + reminders.
- **[Admin]** Controls/monitoring dashboard (RAG, scorecards) with RBAC for DPO / steward / branch.
- **[Vendor]** External collaboration portal.

**Satisfies:** §6 (PIA, Vendor Risk, roles), §7 (DPIA, approvals, monitoring).

---

### B13. Vendor / third-party risk management
**Gap:** §6 (Vendor Risk Management) — absent.

**Actors:** Procurement/DPO · Vendor · Risk engine.

**Flow:**
1. Onboard vendor / processor; capture DPA, sub-processors, data shared.
2. Send **risk questionnaire**; vendor responds via portal.
3. **Score** risk; require remediation for gaps.
4. **Continuous monitoring** + periodic reassessment; link to incidents/breach (B15).
5. Vendor register with risk tier; feeds DPIA (B12) and consent processor list.

**Screens to design:**
- **[Admin]** Vendor register + risk tier.
- **[Admin]** Questionnaire builder + responses.
- **[Admin]** Risk scorecard + remediation tracker.
- **[Vendor]** Vendor response portal.

**Satisfies:** §6 Vendor Risk Management; §3.3 third-party processors.

---

### B14. Notification dispatch engine (SMS / email / WhatsApp / in-app)
**Gap:** §1A.22, §5B.2, §9B/C, §19 — templates exist but no trigger engine, no real dispatch.

**Actors:** Any module (event source) · Rules/trigger engine · Channel gateways · Principal.

**Flow:**
1. A module emits an **event** (consent expiring, request update, breach notice, grievance SLA).
2. **Rules engine** matches event → template (B existing templates) → channel(s) + language.
3. Dispatch via **gateways** (SMS / email / WhatsApp / in-app / net-banking).
4. Track delivery / read / failure; retry; surface in dashboards.
5. Failures/latency raise alerts (B17).

**Screens to design:**
- **[Admin]** Trigger/rules builder (event → template → channel → audience).
- **[Admin]** Channel gateway config (providers, credentials, India-hosted).
- **[Admin]** Dispatch log + delivery analytics.

**Satisfies:** §1A.22, §5B.2, §9B1, §17 real-time sync/comms.

---

### B15. Breach notification dispatch + affected-principal cohorts
**Gap:** §9B1, §9C1–2, §9C6 — breach module strong but reports aren't dispatched; no cohorts; no SOC/SIEM.

**Actors:** Security/DPO · Cohort engine · DPB · Affected principals · SOC/SIEM.

**Flow:** *(extends existing breach module)*
1. Incident detected (SOC/SIEM feed or manual) → existing breach record.
2. Assess scope → **build cohort** of affected principals (query classified data + consent records).
3. Generate **initial report** → **dispatch to DPB** (CERT-In/DPB) and to each principal **within the statutory timeline** (B14 channels).
4. Track acknowledgements; send **final report** on closure.
5. Immutable audit of every breach action; SOC/SIEM + regulator integration.

**Screens to design:**
- **[Admin]** Cohort builder (filters → affected list → export).
- **[Admin]** Notification scheduler with statutory countdown timer.
- **[Admin]** Dispatch tracker (DPB + principals, acknowledged/failed).
- **[System]** SOC/SIEM ingest config.

**Satisfies:** §9A2, §9B1–2, §9C1–2, §9C6; DPDP §8(6)+Rules timelines.

---

### B16. Privacy by Design (PbD) change-request workflow
**Gap:** §10 — absent.

**Actors:** Product/eng teams · Privacy reviewers.

**Flow:**
1. Team **raises a PbD request** for a new/changed feature or process.
2. **Evaluate** privacy impact (link to DPIA B12 if high-risk).
3. **Review & approve** with conditions/controls.
4. **Monitor** implementation of agreed controls to closure.

**Screens to design:**
- **[Admin]** PbD request board (raise → evaluate → review → monitor).
- **[Admin]** PbD request detail + linked DPIA + controls checklist.

**Satisfies:** §10 (raise/evaluate/manage/monitor PbD change requests).

---

### B17. Research repository (data-protection law library)
**Gap:** §16 — absent.

**Actors:** DPO / legal · All staff (read).

**Flow:**
1. Curated, **searchable repository** of Indian laws — DPDP Act 2023, DPDP Rules 2025, IT Act 2000, IT Amendment 2008, SPDI Rules 2011 — plus international laws.
2. Full-text search, tagging, bookmarks, version/update tracking.
3. Update feed when laws/rules change.

**Screens to design:**
- **[Admin]** Repository search + document reader.
- **[Admin]** Document/version manager + update feed.

**Satisfies:** §16 secure searchable legal repository.

---

## P2 — Cookie consent engine

### B18. Cookie auto-scan, auto-classify & consent-gated auto-block (IAB TCF + GTM)
**Gap:** §2A1–2, §2B2, §2C1 — only manual cookie entry; banner sets a cookie but blocks nothing; English only; no TCF/GTM.

**Actors:** Web admin · Crawler/scan engine · End-user browser.

**Flow:**
1. Enter site domain → **crawler scans** sub-folders/sub-domains.
2. **Auto-classify** discovered cookies/tags/3rd-party scripts (essential / functional / analytics / marketing).
3. Generate banner; **auto-translate to 22 languages**; IAB **TCF**-compliant + **GTM** integration.
4. On a visitor's site, the **consent script blocks** non-essential cookies/scripts **until consent**, per category.
5. Consent decisions logged (extends today's cookie logs).

**Screens to design:**
- **[Admin]** Domain scan setup + crawl results (auto-discovered cookies).
- **[Admin]** Auto-classification review.
- **[Admin]** Banner builder upgraded: 22-lang, TCF/GTM toggles, blocking rules (extends today's builder).
- **[Public]** Consent-gated banner with real script blocking.

**Satisfies:** §2A1–2, §2B1–2, §2C1.

---

## P1 / P2 — Integrations & operations

### B19. Integrations hub (CBS, Aadhaar, DigiLocker, AA, NPCI, DMS, HRMS, SOC/SIEM)
**Gap:** §3.3, §4, §1B, §19 — no integrations at all; today only a placeholder "Integrations" page.

**Actors:** Integration admin · External systems.

**Flow:**
1. **Connector catalogue** — Finacle 10.2.25 CBS, Internet/Mobile banking, UPI/NPCI, Aadhaar e-KYC, DigiLocker, Account Aggregator, DMS, HRMS, SOC/SIEM, notification gateways, national consent stack.
2. Configure + **test** each connector (creds over encrypted channel, India-hosted).
3. Map external identities to **Customer ID (UCIC)**.
4. Health/status per connector; error alerts.

**Screens to design:**
- **[Admin]** Integrations catalogue (replaces placeholder page).
- **[Admin]** Connector config + test + health.
- **[Admin]** Identity-mapping (UCIC ↔ external).

**Satisfies:** §3.3, §4, §1B integration; §17 CBS/Mobile/Net-banking/CRM.

---

### B20. Role-based dashboards & reporting
**Gap:** §13, §19 — single shared dashboard; no role dashboards, no report generation/distribution.

**Actors:** Board / management / IT / compliance / audit.

**Flow:**
1. Each role sees a **tailored dashboard** (KPIs relevant to that audience).
2. **Report builder** — compose KPI/security-metric reports.
3. **Schedule & distribute** reports to stakeholders (via B14).
4. Geo distribution, consent metrics, SLA RAG, breach/grievance trends.

**Screens to design:**
- **[Admin]** Role dashboard variants (Board / DPO / IT / Audit).
- **[Admin]** Report builder + schedule + distribution list.

**Satisfies:** §13 reporting, §17 real-time metrics incl. geo, §19 role dashboards.

---

### B21. Ops & assurance — ticketing, health/alerting, HA/DR
**Gap:** §17, §19 — no ticketing, no health/alerting, no HA/DR/observability.

**Actors:** IT ops · DPO · Support.

**Flow:**
1. **Ticketing** mechanism for support/issues with SLA.
2. **System-health dashboards** — uptime, latency, integration-error alerts.
3. HA + DR posture surfaced; DR-drill log; backup/recovery status.

**Screens to design:**
- **[Admin]** Ticket list + detail + SLA.
- **[Admin]** System health / alerts dashboard.
- **[Admin]** DR / backup status panel.

**Satisfies:** §17 ticketing/health/alerts/DR, §19 observability.

---

# PART C — Priority build order (maps to gap analysis §20)

| Wave | Flows | Theme |
|------|-------|-------|
| **P0** | B1, B2 | Real auth + backend + immutable audit (unblocks everything) |
| **P0/P1** | B3, B4, B5, B6, B7, B8, B9, B15 | Core DPDP compliance (consent manager, self-service, DSAR, minors/guardian, nominate, multilingual, breach dispatch) |
| **P1** | B10, B11, B12, B13, B14, B16, B17, B20 | Mandated modules + dispatch + reporting |
| **P1/P2** | B19, B21 | Integrations + ops/assurance |
| **P2** | B18 | Cookie auto-scan/block engine |

---

*Visual flow diagrams for the highest-priority flows (B3, B4, B6, B7, B12, B15, B18) accompany this document in the chat session.*
