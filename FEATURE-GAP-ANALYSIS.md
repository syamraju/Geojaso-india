# DPCMS — Feature Gap Analysis

**Project:** Data Privacy & Consent Management System (DPCMS) Admin Portal
**Client:** Kerala State Cooperative Bank (KSCB), with KSUM — Ref. DPCMS/088/25-26
**Benchmark:** RFP Annexure I/II (Functional + Technical requirements) + DPDP Act 2023 / DPDP Rules 2025
**Assessed build:** `dpcms-admin-portal-main` (Vite + React 19 + TS, frontend-only)
**Date:** 2026-06-16

---

## 0. Executive Summary

The current build is a **frontend-only UI prototype**. It demonstrates the *shape* of a DPCMS — polished React screens for consent, notices, cookies, rights, grievances, breach, audit, and settings — but:

- **No backend exists.** Some modules call a real API (`http://localhost:8080`) that is not part of this repo; others persist to `localStorage`. Either way, there is no server, no database, no real persistence.
- **Auth is a mock.** Login validates against a hardcoded admin (`admin@kscb.org` / `admin123`) stored in `localStorage`. Keycloak is wired but unused; no MFA, no AD/SSO.
- **Roughly 6 of ~17 functional requirement areas are even partially present.** Entire mandated modules (Data Discovery & Classification, Privacy/Data-Protection Impact Assessments, RoPA, Vendor Risk, Privacy-by-Design, Research Repository, all the system integrations) are **absent**.
- **No integrations** with Finacle CBS, NPCI, Aadhaar, DigiLocker, Account Aggregator, DMS, HRMS, SOC/SIEM.

**Verdict:** Good demo skeleton; far from the RFP scope. Treat existing screens as ~10–15% of the functional scope and ~0% of the technical/security/integration/infra scope.

Legend: ✅ Present · 🟡 Partial / UI-only / mock · ❌ Missing

---

## 1. Universal Consent Management (RFP §1)

### A. Consent Management Platform
| # | Requirement | Status | Notes |
|---|-------------|--------|-------|
| 1 | Aligned to NEGD/MeitY Consent BRD (Apr 2025) | ❌ | Not mapped/verified against the BRD |
| 2 | Connect to national consent stack when released | ❌ | No hook/abstraction |
| 3 | Granular consent at Customer ID level, purpose-specific | 🟡 | Per-purpose model exists; no real Customer ID / CBS linkage |
| 4 | Capture digital + physical (digitised) + 3rd-party modes | 🟡 | Only a digital public OTP flow; no physical/3rd-party intake |
| 5 | Explicit consent across web/app/other channels + physical forms | 🟡 | Single web flow only |
| 6 | User-set granular purpose preferences | ✅ | Purpose multi-select in public page |
| 7 | Consent templates by business need | 🟡 | Notice templates exist; not true consent templates |
| 8 | **Digitally verifiable parental/guardian consent for minors** | ❌ | No age gate, guardian flow (DPDP §9 mandate) |
| 9 | **Verifiable consent for PwD / illiterate persons** | ❌ | No assisted/accessible mode |
| 10 | Consent per DPDP + RBI/IRDAI/UIDAI rules | 🟡 | DPDP-flavoured only |
| 11 | Hierarchical consent (purpose + user attributes) | 🟡 | Flat purpose list |
| 12 | Consent record with timestamp, purpose, data shared | ✅ | Captured in logs |
| 13 | Consent revocation tracking & enforcement | 🟡 | Withdraw UI present; no downstream *enforcement* |
| 14 | Automated consent lifecycle (collect→renew→revoke→log→immutable) | 🟡 | Fields exist; no automation, no immutability |
| 15 | Centralized consent repository | 🟡 | localStorage only |
| 16 | Audit trail of consent records | 🟡 | Mutable client-side log |
| 17 | **Immutable, court-admissible artefacts (MeitY Electronic Consent Framework)** | ❌ | `artefactHash`/`signatureStatus` fields unused; no hashing/signing |
| 18 | Consent retention & expiration mechanisms | 🟡 | `expiresAt` field; no expiry job |
| 19 | Consent nominations (RBI nomination norms) | ❌ | Not implemented |
| 20 | Consent versions with date/time stamp | ✅ | Version tracking present |
| 21 | Consent revaluation after defined period | ❌ | No revaluation logic |
| 22 | Trigger comms (email/SMS/WhatsApp/in-app) for expiry | 🟡 | Templates exist; no trigger engine, no real dispatch |
| 23 | **Privacy notices in all 22 Schedule-8 languages** to legacy customers | ❌ | Only 5 languages; no bulk legacy rollout |

### B. Consent Integration
| # | Requirement | Status |
|---|-------------|--------|
| 1 | Integrate with DPDPA/UIDAI/DigiLocker/IRDAI/GoI consent platforms | ❌ |
| 2 | Central repository for 3rd-party-collected consents | ❌ |
| 3 | Sync consent records with internal & external systems | ❌ |
| 4 | Multi-device/multi-channel sync (web/app/kiosk/chatbot) | ❌ |
| 5 | Encryption, access controls, secure handling of artefacts | ❌ |
| 6 | Scalable to growing consent volumes | ❌ (no backend) |
| 7 | Intuitive preference-management UI | 🟡 |
| 8 | Clear/transparent communication of choices | 🟡 |

---

## 2. Cookie Consent (RFP §2)
| # | Requirement | Status | Notes |
|---|-------------|--------|-------|
| A1 | Auto-scan sub-folders/sub-domains; auto-classify cookies | ❌ | Manual cookie entry only |
| A2 | Auto-block cookies/3rd-party scripts/tags by consent | ❌ | Banner only sets a cookie; no blocking engine |
| B1 | Customizable banner template | ✅ | Rich style config |
| B2 | Auto-translate banner to 22 languages | ❌ | English only |
| C1 | IAB TCF-compliant banner + Google Tag Manager integration | ❌ | None |

---

## 3. Data Mapping Automation (RFP §3)
| # | Requirement | Status |
|---|-------------|--------|
| 1 | Automated mapping of processing activities → purpose, legal basis, data category, retention, system of record | ❌ Entirely missing |

---

## 4. Integration — Structured Data / EDC (RFP §4)
| # | Requirement | Status |
|---|-------------|--------|
| 1–5 | Metadata interoperability, governance/lineage alignment, operational continuity, integration docs, standards compliance | ❌ All missing |

**Broader Integration Scope (RFP §3.3) — all ❌:**
Finacle 10.2.25 CBS · Internet/Mobile Banking · UPI · Digital Lending · NPCI (UPI/AEPS/BBPS/RuPay) · Aadhaar (e-KYC/offline/XML/VID/QR) · DigiLocker · Account Aggregator (RBI AA) · DMS · HRMS · third-party processors · National/State APIs · Regulatory reporting interfaces.

---

## 5. Data Principal Rights Management (RFP §5)

### A. Rights & Request Handling
| # | Requirement | Status | Notes |
|---|-------------|--------|-------|
| 1 | User-friendly **Data Principal portal** to view/manage consent | ❌ | No self-serve principal portal (admin-side only) |
| 2 | Download consent history copy | ❌ | Not implemented |
| 3a | Right to Access consent/personal data | 🟡 | Admin workflow status only |
| 3b | Right to Revoke consent | 🟡 | In consent module, not as a rights request type |
| 3c | Right to Correction & Erasure incl. 3rd-party workflow | 🟡 | Status flow only; no processor propagation |
| 3d | Right to Grievance Redressal | ✅ | Grievance module present |
| 3e | **Right to Nominate** (nominate/modify/revoke nominee; nominee access) | ❌ | Not implemented |
| 4 | Transparent comms throughout request | 🟡 | UI states; no notifications |
| 5 | Lifecycle invitation→closure | 🟡 | Status transitions present |

### B. Workflow Automation & Compliance
| # | Requirement | Status |
|---|-------------|--------|
| 1 | Receive/verify/respond/process workflow | 🟡 (admin status flow) |
| 2 | Orchestrate SMS/email/WhatsApp/in-app/mobile/net-banking notifications | ❌ |
| 3 | Self-serve view/revoke to cut DPO tickets | ❌ |
| 4 | Configurable intake→fulfilment workflow engine | ❌ |
| 5 | Integration with systems/data sources for discovery | ❌ |

### C. Multi-level Workflow & Data Discovery
| # | Requirement | Status |
|---|-------------|--------|
| 1 | Orchestrate deletion between Fiduciary ↔ Processors; agents verify artefacts | ❌ |

### D. Tracking, Reporting & Auditability
| # | Requirement | Status |
|---|-------------|--------|
| 1 | Central register of all requests/responses/resolution times | 🟡 |
| 2 | Secure logging for verification/audit/reporting | 🟡 (mutable) |

---

## 6. Privacy Assessment (RFP §6) — ❌ MODULE ABSENT
PIAs (automated workflows, DPDPA templates, risk scoring/mitigation, data-map integration); AI/ML Data Discovery & Classification; assessment assignment & response tracking; customizable templates; consent-management integration; **Vendor Risk Management**; incident/breach linkage; roles (Privacy Curator / Data Curator / Privacy Reader); automated compliance workflows (CRM/ERP/CBS integration, continuous scoring); analytics/benchmarking. **None present.**

---

## 7. Data Protection Impact Assessments (RFP §7) — ❌ MODULE ABSENT
DPIA templates & workflows (processing description incl. 3rd parties, risk matrix + auto risk calc, regulatory-specific templates); multi-level approval workflows; auto-reminders/escalation/follow-ups; document upload; periodic & proactive assessments; vendor collaboration; **Smart/AI auto-fill assessments**; controls dashboard (real-time monitoring, SLA RAG tracking, alerts/escalations, branch/zone/dept compliance scorecards, RBAC for DPO/Privacy Stewards/Branch). **None present.**

---

## 8. Privacy Notice Management (RFP §8)
| # | Requirement | Status |
|---|-------------|--------|
| A1 | Customizable/dynamic notices per product/journey | ✅ |
| A2 | Downloadable consent receipts/artefacts | ❌ (button disabled) |
| A3 | Translate + **transliterate** into all 22 languages | ❌ (5 langs) |
| A4 | Bank branding (logos/themes) | ✅ |
| B1 | Version control for notices | ✅ |
| B2 | Store multiple consent-agreement versions for audit | 🟡 |
| C1 | Immutable audit trail of notice activity | 🟡 |
| C2 | Identify & notify principals on outdated versions | ❌ |

---

## 9. Data Breach Management (RFP §9) — Best-developed module
| # | Requirement | Status | Notes |
|---|-------------|--------|-------|
| A1 | Breach reporting mechanism | ✅ | Strongest module |
| A2 | Investigation/intimation per DPDP Rules; report to DPB & principals | 🟡 | Report templates exist (CERT-In/DPB); no real submission |
| A3 | Repository of pre-approved breach-report templates | ✅ | |
| A4 | Show containment steps | ✅ | |
| B1 | Send initial + final reports to principals & DPB | 🟡 | Generates HTML; no dispatch |
| B2 | Immutable audit trail of breach actions | 🟡 | |
| C1 | Cohorts of affected principals for targeted notice | ❌ | |
| C2 | Automated breach notices within DPDP timeframe | ❌ | |
| C6 | SOC/SIEM + regulatory agency integration | ❌ | |

---

## 10. Privacy by Design (RFP §10) — ❌
End-to-end mechanism for teams to raise/evaluate/manage/monitor PbD change requests. **Absent.**

## 11. Training & Knowledge Transfer (RFP §11) — ❌ (delivery item)
## 12. Testing & Validation (RFP §12) — ❌ (no tests in repo at all)
## 13. Reporting & Metrics (RFP §13)
| # | Requirement | Status |
|---|-------------|--------|
| 1 | KPI/security-metric reporting | 🟡 (basic dashboards) |
| 2 | Generate/distribute reports to stakeholders | ❌ |
Role-based dashboards for Board/management/IT/compliance/audit → ❌ (single shared dashboard).

---

## 14. Security Requirements (RFP §14) + Technical (Annexure II) + §3.4/3.5
| Requirement | Status |
|-------------|--------|
| AD / SOS standard authentication | ❌ (mock localStorage auth) |
| Multiple auth methods per user population | ❌ |
| Network-range access restriction | ❌ |
| Encrypted transport to on-prem apps | ❌ |
| Secrets over encrypted channel | ❌ |
| **MFA for privileged/admin access** | ❌ (UI toggle only) |
| RBAC + least privilege + segregation of duties | 🟡 (UI role matrix, not enforced server-side) |
| Encryption at rest / in use / in transit | ❌ |
| Tamper-evident/immutable audit logging | ❌ |
| SOC/SIEM integration | ❌ |
| VAPT before go-live + periodic | ❌ |
| Privileged Access Management (PAM) | ❌ |
| Env segregation (dev/test/stage/prod) | ❌ |
| **Data localisation — all data in India** | ❌ (Firebase/Google auth used client-side) |
| HA + DR, 99% uptime, RTO/RPO, DC/DR drills | ❌ |
| CMK / BYOK | ❌ |
| SBOM & CBOM | ❌ |
| Secure deletion / data masking / anonymisation | ❌ |
| Backup/recovery with localisation | ❌ |

---

## 15. Compliance & Governance (RFP §15) — 🟡 nominal only
## 16. Research Repository on Data Protection Laws (RFP §16) — ❌
Secure searchable repository of Indian laws (DPDP Act 2023, DPDP Rules 2025, IT Act 2000, IT Amendment 2008, SPDI Rules 2011) + international laws/updates. **Absent.**

---

## 17. Additional Scope (RFP §17, items 1–38) — selected gaps
Mostly ❌ / 🟡: explicit+implicit+opt-in+opt-out models (🟡 partial), CBS/Mobile/Net-banking/CRM integration (❌), 22-language consent (❌), customizable consent forms (🟡), consent-form versioning (✅), immutable audit logs (❌), real-time sync (❌), self-service revocation (🟡), real-time consent metrics incl. geo distribution (🟡), automated expiry/renewal (❌), high-volume/low-latency scale (❌ no backend), encryption at rest/in transit (❌), secure deletion on request/expiry (❌), data masking/anonymisation (❌), security patches cadence (❌), system-health dashboards (❌), failure/latency/integration-error alerts (❌), **ticketing mechanism** (❌), **source-code escrow** (❌ contractual), DC/DR + DR drills (❌), cloud migration/data residency (❌), private-connect replication (❌), future-regulatory adaptability (❌), **CERT-In-empanelled source-code review** (❌), CMK/BYOK (❌), consultant coordination (contractual).

---

## 18. DPDP Act 2023 / DPDP Rules 2025 — Legal Compliance Checklist
| Legal obligation | DPDP ref | Status |
|------------------|---------|--------|
| Notice itemising personal data + purpose, in plain language | §5 | 🟡 |
| Notice available in all 22 Eighth-Schedule languages | §5(3) | ❌ |
| Free, specific, informed, unconditional, unambiguous consent w/ clear affirmative action | §6 | 🟡 |
| Easy **withdrawal** of consent (as easy as giving) | §6(4–6) | 🟡 |
| Consent Manager pattern / interoperable consent | §6(7–9) | ❌ |
| Itemised purpose-level consent (no bundling) | §6 | 🟡 |
| Legitimate-uses handling (where consent not needed) | §7 | ❌ |
| Data Fiduciary obligations: accuracy, security safeguards, breach reporting, erasure on withdrawal/purpose-end | §8 | 🟡 |
| **Verifiable parental consent for children (<18)**; no tracking/targeted ads to children | §9 | ❌ |
| Verifiable guardian consent for persons with disability | §9 | ❌ |
| Significant Data Fiduciary extras: DPIA, periodic audit, DPO | §10 | ❌ |
| Right to access info about processing | §11 | 🟡 |
| Right to correction/completion/update/erasure | §12 | 🟡 |
| Right of grievance redressal (with defined response time) | §13 | ✅/🟡 |
| Right to nominate | §14 | ❌ |
| Breach notification to Data Protection Board & affected principals (Rules timelines) | §8(6)+Rules | 🟡 |
| Retention limitation & erasure when purpose served | §8(7)+Rules | ❌ |
| Reasonable security safeguards (encryption, access control, logs ≥1yr) | §8(5)+Rules | ❌ |
| Records of Processing Activities (RoPA) | governance | ❌ |
| Contact details of DPO / person answering rights queries | §8(9) | 🟡 |

---

## 19. Cross-cutting Technical/Architecture Gaps
- ❌ **No backend / DB / persistence** — the single biggest gap; everything is mock/localStorage.
- ❌ **No API-first microservices architecture** (RFP §3.2) — only a SPA.
- ❌ **No real authn/z** — mock login; no MFA/AD/SSO; roles not enforced.
- ❌ **No tests** (RFP wants test cases, UAT, performance testing) — zero test files.
- ❌ **No workflow/rules engine** for consent/rights/incident orchestration.
- ❌ **No notification dispatch** (SMS/email/WhatsApp providers) — templates only.
- ❌ **No offline capture / deferred sync** (RFP §3.2 branch/field ops).
- ❌ **No HA/DR/infra**, no IaC, no observability/health/alerting.
- ❌ **Data residency risk** — Firebase Auth + Google libraries (client-side) conflict with India-only localisation.
- 🟡 **Multilingual** — 5 of 22 languages; no transliteration.

---

## 20. Suggested Priority Roadmap
1. **Foundation (P0):** Real backend (microservices, India-hosted DB), real authN/Z (AD/SSO + MFA), server-enforced RBAC, encryption at rest/in transit, immutable/tamper-evident audit log, persistence to replace all localStorage.
2. **Core DPDP compliance (P0/P1):** Consent Manager pattern + immutable artefacts (MeitY ECF), 22-language notices/consent + transliteration, parental/guardian + PwD consent, right to nominate, consent receipts/download, retention + erasure automation, breach notification dispatch + cohorts within statutory timeline.
3. **Mandated modules (P1):** RoPA + Data Mapping Automation, Data Discovery & Classification (AI/ML), Privacy Assessments + DPIA + Vendor Risk, Privacy-by-Design request workflow, Research Repository.
4. **Integrations (P1/P2):** Finacle CBS, Aadhaar, DigiLocker, Account Aggregator, NPCI, DMS, HRMS, SOC/SIEM, notification gateways, national consent stack.
5. **Cookie consent engine (P2):** auto-scan/categorise/block, IAB TCF, GTM, 22-language banners.
6. **Ops & assurance (P1–P2):** role-based dashboards/reporting, ticketing, alerting/health, HA/DR, VAPT, SBOM/CBOM, source-code escrow, CMK/BYOK, automated tests + UAT.
