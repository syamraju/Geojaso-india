import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

/**
 * End-to-end backend test suite. Runs the real Express app against a throwaway
 * SQLite DB and exercises auth, RBAC, the audit hash-chain, and every module's
 * CRUD + DPDP-specific behaviour (consent lifecycle, breach reporting, risk
 * scoring, discovery, integrations, nominees, receipts).
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DB = path.join(__dirname, "test-dpcms.db");
process.env.DPCMS_DB_PATH = TEST_DB;
for (const f of [TEST_DB, `${TEST_DB}-wal`, `${TEST_DB}-shm`]) { try { fs.unlinkSync(f); } catch {} }

const { createApp } = await import("../src/app.js");
const app = createApp();

let server, base;
before(async () => {
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://localhost:${server.address().port}`;
});
after(() => { server?.close(); for (const f of [TEST_DB, `${TEST_DB}-wal`, `${TEST_DB}-shm`]) { try { fs.unlinkSync(f); } catch {} } });

async function api(method, path, { token, body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

async function login(email, password) {
  const { json } = await api("POST", "/api/auth/login", { body: { email, password } });
  return json?.data?.token;
}

let adminToken, readerToken, dpoToken;

test("TC-AUTH-01 login with valid admin credentials returns token + permissions", async () => {
  const { status, json } = await api("POST", "/api/auth/login", { body: { email: "admin@kscb.org", password: "admin123" } });
  assert.equal(status, 200);
  assert.ok(json.data.token);
  assert.equal(json.data.user.role, "SUPER_ADMIN");
  assert.ok(json.data.permissions.includes("*"));
  adminToken = json.data.token;
});

test("TC-AUTH-02 login with wrong password is rejected 401", async () => {
  const { status, json } = await api("POST", "/api/auth/login", { body: { email: "admin@kscb.org", password: "nope" } });
  assert.equal(status, 401);
  assert.equal(json.success, false);
});

test("TC-AUTH-03 login with unknown user is rejected 401", async () => {
  const { status } = await api("POST", "/api/auth/login", { body: { email: "ghost@kscb.org", password: "x" } });
  assert.equal(status, 401);
});

test("TC-AUTH-04 other seeded roles can log in", async () => {
  readerToken = await login("reader@kscb.org", "reader123");
  dpoToken = await login("dpo@kscb.org", "dpo12345");
  assert.ok(readerToken);
  assert.ok(dpoToken);
});

test("TC-AUTH-05 protected route without token returns 401", async () => {
  const { status } = await api("GET", "/api/consent");
  assert.equal(status, 401);
});

test("TC-AUTH-06 /auth/me returns current user", async () => {
  const { status, json } = await api("GET", "/api/auth/me", { token: adminToken });
  assert.equal(status, 200);
  assert.equal(json.data.user.username, "admin");
});

test("TC-RBAC-01 reader can VIEW purposes", async () => {
  const { status } = await api("GET", "/api/purposes", { token: readerToken });
  assert.equal(status, 200);
});

test("TC-RBAC-02 reader CANNOT create purpose (403)", async () => {
  const { status, json } = await api("POST", "/api/purposes", { token: readerToken, body: { code: "X", name: "X" } });
  assert.equal(status, 403);
  assert.match(json.error, /permission/i);
});

test("TC-RBAC-03 DPO can create a purpose", async () => {
  const { status, json } = await api("POST", "/api/purposes", { token: dpoToken, body: { code: "TEST_PURPOSE", name: "Test", legalBasis: "CONSENT", dataCategories: ["Email"] } });
  assert.equal(status, 201);
  assert.equal(json.data.code, "TEST_PURPOSE");
});

test("TC-PURPOSE-01 duplicate purpose code rejected 409", async () => {
  const { status } = await api("POST", "/api/purposes", { token: adminToken, body: { code: "TEST_PURPOSE", name: "dup" } });
  assert.equal(status, 409);
});

test("TC-PURPOSE-02 purposes list uses paginated envelope", async () => {
  const { json } = await api("GET", "/api/purposes?page=0&size=2", { token: adminToken });
  assert.ok(Array.isArray(json.data));
  assert.equal(typeof json.totalElements, "number");
  assert.equal(typeof json.totalPages, "number");
});

let consentId;
test("TC-CONSENT-01 grant consent creates ACTIVE record with artefact hash", async () => {
  const purposes = (await api("GET", "/api/purposes?size=1", { token: adminToken })).json.data;
  const p = purposes[0];
  const { status, json } = await api("POST", "/api/consent/grant", {
    token: adminToken,
    body: { phone: "9000000001", purposes: [{ id: p.id, code: p.code, name: p.name }], selectedPurposeIds: [p.id], collectionMode: "DIGITAL", channel: "WEB" },
  });
  assert.equal(status, 201);
  assert.equal(json.data[0].status, "ACTIVE");
  assert.match(json.data[0].artefactHash, /^sha256:/);
  consentId = json.data[0].id;
});

test("TC-CONSENT-02 withdraw consent flips status + bumps version", async () => {
  const { status, json } = await api("POST", `/api/consent/${consentId}/withdraw`, { token: adminToken, body: { reason: "no longer needed" } });
  assert.equal(status, 200);
  assert.equal(json.data.status, "WITHDRAWN");
  assert.equal(json.data.version, 2);
});

test("TC-CONSENT-03 withdrawing an already-withdrawn consent is rejected", async () => {
  const { status } = await api("POST", `/api/consent/${consentId}/withdraw`, { token: adminToken, body: { reason: "again" } });
  assert.equal(status, 400);
});

test("TC-CONSENT-04 consent history records each version", async () => {
  const { json } = await api("GET", `/api/consent/${consentId}/history`, { token: adminToken });
  assert.ok(json.data.length >= 2);
});

test("TC-CONSENT-05 consent receipt is downloadable and includes hash", async () => {
  const { status, json } = await api("GET", `/api/consent/${consentId}/receipt`, { token: adminToken });
  assert.equal(status, 200);
  assert.match(json.data.artefactHash, /^sha256:/);
  assert.ok(json.data.standard.includes("Electronic Consent"));
});

test("TC-CONSENT-06 metrics endpoint returns rates", async () => {
  const { json } = await api("GET", "/api/consent/metrics", { token: adminToken });
  assert.equal(typeof json.data.consentRate, "number");
  assert.ok(json.data.total >= 1);
});

test("TC-NOMINEE-01 add a nominee for a data principal (DPDP §14)", async () => {
  const dp = (await api("GET", "/api/dp/ucic/9000000001", { token: adminToken })).json.data;
  const { status, json } = await api("POST", `/api/dp/${dp.id}/nominees`, { token: adminToken, body: { nomineeName: "Spouse", nomineeRelation: "Wife", canWithdraw: true } });
  assert.equal(status, 201);
  assert.equal(json.data.nomineeName, "Spouse");
});

test("TC-RIGHTS-01 create + list + status transition with action trail", async () => {
  const create = await api("POST", "/api/rights", { token: adminToken, body: { type: "ACCESS", dpName: "Test DP", description: "give me my data" } });
  assert.equal(create.status, 201);
  const id = create.json.data.id;
  assert.match(create.json.data.referenceId, /^RR-/);
  const upd = await api("PUT", `/api/rights/${id}/status`, { token: adminToken, body: { status: "COMPLETED", notes: "done" } });
  assert.equal(upd.json.data.status, "COMPLETED");
  const actions = await api("GET", `/api/rights/${id}/actions`, { token: adminToken });
  assert.ok(actions.json.data.length >= 2);
});

test("TC-RIGHTS-02 overdue endpoint returns escalated/overdue seed", async () => {
  const { json } = await api("GET", "/api/rights/overdue", { token: adminToken });
  assert.ok(Array.isArray(json.data));
});

test("TC-GRIEV-01 create grievance + two-way messaging", async () => {
  const create = await api("POST", "/api/grievances", { token: adminToken, body: { dpName: "Test DP", description: "spam", category: "Marketing", priority: "HIGH" } });
  assert.equal(create.status, 201);
  const id = create.json.data.id;
  const msg = await api("POST", `/api/grievances/${id}/messages`, { token: adminToken, body: { content: "We are looking into it." } });
  assert.equal(msg.status, 201);
  const msgs = await api("GET", `/api/grievances/${id}/messages`, { token: adminToken });
  assert.ok(msgs.json.data.length >= 1);
});

test("TC-BREACH-01 dashboard aggregates seeded incidents", async () => {
  const { json } = await api("GET", "/api/breaches/dashboard", { token: adminToken });
  assert.ok(json.data.totalIncidents >= 3);
  assert.equal(typeof json.data.bySeverity.CRITICAL, "number");
});

test("TC-BREACH-02 report a breach, generate CERT-In + DPB reports, submit, notify cohort", async () => {
  const create = await api("POST", "/api/breaches", { token: adminToken, body: { title: "Test breach", severity: "HIGH", estimatedAffectedCount: 100, dataCategoriesAffected: ["Email"] } });
  assert.equal(create.status, 201);
  const id = create.json.data.id;
  assert.ok(create.json.data.certInDeadline);

  const certin = await api("POST", `/api/breaches/${id}/reports/cert-in`, { token: adminToken });
  assert.equal(certin.status, 201);
  assert.ok(certin.json.data.content.includes("CERT-In"));

  const dpb = await api("POST", `/api/breaches/${id}/reports/dpb`, { token: adminToken });
  assert.equal(dpb.status, 201);

  const submit = await api("POST", `/api/breaches/${id}/reports/${certin.json.data.id}/submit`, { token: adminToken });
  assert.equal(submit.json.data.status, "SUBMITTED");

  const cohort = await api("POST", `/api/breaches/${id}/notify-cohort`, { token: adminToken, body: { channel: "SMS", cohortName: "Affected" } });
  assert.equal(cohort.status, 201);
  assert.equal(cohort.json.data.recipientCount, 100);
});

test("TC-ASSESS-01 DPIA risk scoring (high answers → CRITICAL)", async () => {
  const { json } = await api("POST", "/api/assessments", { token: adminToken, body: { kind: "DPIA", title: "Risky", answers: [{ weight: 5, value: 5 }, { weight: 5, value: 5 }] } });
  assert.equal(json.data.riskLevel, "CRITICAL");
  assert.ok(json.data.riskScore >= 70);
});

test("TC-ASSESS-02 PIA risk scoring (low answers → LOW)", async () => {
  const { json } = await api("POST", "/api/assessments", { token: adminToken, body: { kind: "PIA", title: "Safe", answers: [{ weight: 5, value: 0 }, { weight: 2, value: 0 }] } });
  assert.equal(json.data.riskLevel, "LOW");
});

test("TC-ROPA-01 RoPA create falls back to schema defaults for omitted columns", async () => {
  const { status, json } = await api("POST", "/api/ropa", { token: adminToken, body: { name: "Payroll", department: "HR", purpose: "salary", legalBasis: "CONTRACT", dataCategories: ["Salary"] } });
  assert.equal(status, 201);
  assert.equal(json.data.name, "Payroll");
  assert.equal(json.data.systemOfRecord, "");
});

test("TC-VENDOR-01 vendor CRUD + risk fields", async () => {
  const { status, json } = await api("POST", "/api/vendors", { token: adminToken, body: { name: "TestVendor", category: "SaaS", dataShared: ["Email"], riskLevel: "HIGH", riskScore: 75 } });
  assert.equal(status, 201);
  assert.equal(json.data.riskLevel, "HIGH");
});

test("TC-DISCOVERY-01 scan finds & classifies sensitive elements and populates data map", async () => {
  const { status, json } = await api("POST", "/api/discovery/scan", { token: adminToken, body: { systemName: "Finacle CBS" } });
  assert.equal(status, 201);
  assert.ok(json.data.elementsFound >= 4);
  assert.ok(json.data.sensitiveFound >= 1);
  const map = await api("GET", "/api/data-map?size=100", { token: adminToken });
  assert.ok(map.json.data.some((m) => m.systemName === "Finacle CBS"));
});

test("TC-COOKIE-01 auto-scan classifies cookies into categories", async () => {
  const { status, json } = await api("POST", "/api/cookies/scan", { token: adminToken, body: { domain: "keralabank.com" } });
  assert.equal(status, 200);
  assert.ok(json.data.total >= 5);
  assert.ok(json.data.summary.analytics >= 1);
  assert.ok(json.data.summary.marketing >= 1);
});

test("TC-COOKIE-02 banner CRUD + toggle", async () => {
  const create = await api("POST", "/api/cookies/banners", { token: adminToken, body: { name: "Main", domain: "keralabank.com", categories: [], style: {} } });
  assert.equal(create.status, 201);
  const toggle = await api("POST", `/api/cookies/banners/${create.json.data.id}/toggle`, { token: adminToken });
  assert.equal(toggle.json.data.active, false);
});

test("TC-INTEG-01 list connectors and test (simulated) connection", async () => {
  const list = await api("GET", "/api/integrations", { token: adminToken });
  assert.ok(list.json.data.some((c) => c.key === "finacle_cbs"));
  const test = await api("POST", "/api/integrations/finacle_cbs/test", { token: adminToken });
  assert.equal(test.json.data.status, "CONNECTED");
  assert.equal(test.json.data.simulated, true);
});

test("TC-RESEARCH-01 research repository search by jurisdiction", async () => {
  const { json } = await api("GET", "/api/research?query=DPDP", { token: adminToken });
  assert.ok(json.data.length >= 1);
});

test("TC-USER-01 admin creates a user; cannot reuse username", async () => {
  const create = await api("POST", "/api/users", { token: adminToken, body: { username: "tester1", email: "tester1@kscb.org", firstName: "T", lastName: "One", password: "Test1234!", role: "PRIVACY_READER" } });
  assert.equal(create.status, 201);
  const dup = await api("POST", "/api/users", { token: adminToken, body: { username: "tester1", email: "tester1b@kscb.org", firstName: "T", lastName: "One", password: "Test1234!", role: "PRIVACY_READER" } });
  assert.equal(dup.status, 409);
});

test("TC-USER-02 cannot delete the primary admin account", async () => {
  const users = (await api("GET", "/api/users/search?query=admin", { token: adminToken })).json.data;
  const adminUser = users.find((u) => u.username === "admin");
  const del = await api("DELETE", `/api/users/${adminUser.id}`, { token: adminToken });
  assert.equal(del.status, 400);
});

test("TC-ROLE-01 roles include DPO/Privacy Steward/Curator/Reader and system roles are protected", async () => {
  const { json } = await api("GET", "/api/roles", { token: adminToken });
  const names = json.data.map((r) => r.name);
  for (const n of ["DPO", "PRIVACY_STEWARD", "PRIVACY_CURATOR", "DATA_CURATOR", "PRIVACY_READER"]) assert.ok(names.includes(n), `missing role ${n}`);
  const dpo = json.data.find((r) => r.name === "DPO");
  const del = await api("DELETE", `/api/roles/${dpo.id}`, { token: adminToken });
  assert.equal(del.status, 400);
});

test("TC-SETTINGS-01 update + read back organization settings", async () => {
  const upd = await api("PUT", "/api/settings/organization", { token: adminToken, body: { dataRetentionDays: 999 } });
  assert.equal(upd.json.data.dataRetentionDays, 999);
  const get = await api("GET", "/api/settings/organization", { token: adminToken });
  assert.equal(get.json.data.dataRetentionDays, 999);
});

test("TC-NOTIF-01 templates exist and preview renders variables", async () => {
  const list = await api("GET", "/api/notifications/templates", { token: adminToken });
  assert.ok(list.json.data.length >= 1);
  const t = list.json.data[0];
  const preview = await api("POST", `/api/notifications/templates/${t.id}/preview`, { token: adminToken, body: { dpName: "Anil", purposeName: "Marketing", bankName: "KSCB", date: "2026-06-16" } });
  assert.equal(preview.status, 200);
  assert.ok(!preview.json.data.includes("{dpName}"));
});

test("TC-NOTIF-02 event dispatch is logged when consent is granted", async () => {
  const before = (await api("GET", "/api/notifications/dispatches?size=500", { token: adminToken })).json.totalElements;
  const p = (await api("GET", "/api/purposes?size=1", { token: adminToken })).json.data[0];
  await api("POST", "/api/consent/grant", { token: adminToken, body: { phone: "9000000099", purposes: [{ id: p.id, code: p.code, name: p.name }], selectedPurposeIds: [p.id] } });
  const after = (await api("GET", "/api/notifications/dispatches?size=500", { token: adminToken })).json.totalElements;
  assert.ok(after > before, "a dispatch should be recorded for CONSENT_GRANTED");
});

test("TC-AUDIT-01 audit log records actions and chain verifies as valid", async () => {
  const search = await api("GET", "/api/audit/search?size=5", { token: adminToken });
  assert.ok(search.json.totalElements > 0);
  const verify = await api("GET", "/api/audit/verify", { token: adminToken });
  assert.equal(verify.json.data.valid, true);
});

test("TC-AUDIT-02 tampering with an audit row breaks the hash chain", async () => {
  // Directly mutate a historical row in the DB and confirm verification fails.
  const { db } = await import("../src/db.js");
  const row = db.prepare("SELECT * FROM audit_log ORDER BY seq ASC LIMIT 1").get();
  db.prepare("UPDATE audit_log SET action = 'TAMPERED' WHERE id = ?").run(row.id);
  const verify = await api("GET", "/api/audit/verify", { token: adminToken });
  assert.equal(verify.json.data.valid, false);
  assert.equal(verify.json.data.brokenAt, row.id);
  // restore so later assertions (if any) aren't affected
  db.prepare("UPDATE audit_log SET action = ? WHERE id = ?").run(row.action, row.id);
});

test("TC-PUBLIC-01 public consent grant works without a token", async () => {
  const p = (await api("GET", "/api/purposes?size=1", { token: adminToken })).json.data[0];
  const { status, json } = await api("POST", "/api/public/consent/grant", { body: { phone: "9111100000", purposes: [{ id: p.id, code: p.code, name: p.name }], selectedPurposeIds: [p.id] } });
  assert.equal(status, 201);
  assert.equal(json.data[0].status, "ACTIVE");
});

test("TC-PUBLIC-02 self-serve my-consents lookup by phone", async () => {
  const { status, json } = await api("GET", "/api/public/my-consents/9111100000");
  assert.equal(status, 200);
  assert.ok(json.data.length >= 1);
});

test("TC-404 unknown api route returns structured 404", async () => {
  const { status, json } = await api("GET", "/api/does-not-exist", { token: adminToken });
  assert.equal(status, 404);
  assert.equal(json.success, false);
});

/* ===================== Data Principal Portal ===================== */
let anilToken, anilDp;

test("TC-PORTAL-01 request OTP returns a dev code + master hint", async () => {
  const { status, json } = await api("POST", "/api/portal/auth/request-otp", { body: { phone: "9876543210" } });
  assert.equal(status, 200);
  assert.equal(json.data.sent, true);
  assert.equal(json.data.masterHint, "123456");
});

test("TC-PORTAL-02 invalid phone rejected", async () => {
  const { status } = await api("POST", "/api/portal/auth/request-otp", { body: { phone: "123" } });
  assert.equal(status, 400);
});

test("TC-PORTAL-03 verify OTP (master code) issues a DP token", async () => {
  const { status, json } = await api("POST", "/api/portal/auth/verify-otp", { body: { phone: "9876543210", otp: "123456" } });
  assert.equal(status, 200);
  assert.ok(json.data.token);
  assert.equal(json.data.dp.ucicId, "9876543210");
  anilToken = json.data.token;
  anilDp = json.data.dp;
});

test("TC-PORTAL-04 wrong OTP rejected 401", async () => {
  const { status } = await api("POST", "/api/portal/auth/verify-otp", { body: { phone: "9876543210", otp: "000000" } });
  assert.equal(status, 401);
});

test("TC-PORTAL-05 /me returns my profile + summary counts", async () => {
  const { json } = await api("GET", "/api/portal/me", { token: anilToken });
  assert.equal(json.data.profile.name, "Anil Varghese");
  assert.ok(json.data.summary.activeConsents >= 1);
  assert.ok(json.data.summary.nominees >= 1);
});

test("TC-PORTAL-06 my consents are scoped to me", async () => {
  const { json } = await api("GET", "/api/portal/consents", { token: anilToken });
  assert.ok(json.data.length >= 3);
  assert.ok(json.data.every((c) => c.dpUcicId === "9876543210"), "every consent belongs to the logged-in principal");
});

test("TC-PORTAL-07 I can withdraw my own active consent + download receipt", async () => {
  const consents = (await api("GET", "/api/portal/consents", { token: anilToken })).json.data;
  const active = consents.find((c) => c.status === "ACTIVE");
  const w = await api("POST", `/api/portal/consents/${active.id}/withdraw`, { token: anilToken, body: { reason: "test" } });
  assert.equal(w.json.data.status, "WITHDRAWN");
  const receipt = await api("GET", `/api/portal/consents/${active.id}/receipt`, { token: anilToken });
  assert.match(receipt.json.data.artefactHash, /^sha256:/);
});

test("TC-PORTAL-08 I can raise a rights request from the portal", async () => {
  const { status, json } = await api("POST", "/api/portal/rights", { token: anilToken, body: { type: "ACCESS", description: "Send me my data" } });
  assert.equal(status, 201);
  assert.equal(json.data.channel, "PORTAL");
  assert.equal(json.data.dpId, "9876543210");
});

test("TC-PORTAL-09 I can file a grievance + message thread", async () => {
  const g = await api("POST", "/api/portal/grievances", { token: anilToken, body: { description: "Issue", category: "Marketing" } });
  assert.equal(g.status, 201);
  const m = await api("POST", `/api/portal/grievances/${g.json.data.id}/messages`, { token: anilToken, body: { content: "Any update?" } });
  assert.equal(m.json.data.senderRole, "DATA_PRINCIPAL");
});

test("TC-PORTAL-10 I can manage my nominees", async () => {
  const created = await api("POST", "/api/portal/nominees", { token: anilToken, body: { nomineeName: "Test Nominee", nomineeRelation: "Sibling", canWithdraw: true } });
  assert.equal(created.status, 201);
  const list = await api("GET", "/api/portal/nominees", { token: anilToken });
  assert.ok(list.json.data.some((n) => n.nomineeName === "Test Nominee"));
  const del = await api("DELETE", `/api/portal/nominees/${created.json.data.id}`, { token: anilToken });
  assert.equal(del.status, 204);
});

test("TC-PORTAL-SEC-01 a DP cannot access another principal's consent", async () => {
  // Admin grants a consent to a DIFFERENT principal.
  const p = (await api("GET", "/api/purposes?size=1", { token: adminToken })).json.data[0];
  const other = await api("POST", "/api/consent/grant", { token: adminToken, body: { phone: "9555500000", purposes: [{ id: p.id, code: p.code, name: p.name }], selectedPurposeIds: [p.id] } });
  const otherId = other.json.data[0].id;
  assert.equal((await api("GET", `/api/portal/consents/${otherId}/receipt`, { token: anilToken })).status, 404);
  assert.equal((await api("POST", `/api/portal/consents/${otherId}/withdraw`, { token: anilToken })).status, 404);
  assert.equal((await api("GET", `/api/portal/consents/${otherId}/history`, { token: anilToken })).status, 404);
});

test("TC-PORTAL-SEC-02 admin token is rejected by the portal; DP token rejected by admin API", async () => {
  assert.equal((await api("GET", "/api/portal/me", { token: adminToken })).status, 401);
  assert.equal((await api("GET", "/api/consent", { token: anilToken })).status, 401);
  assert.equal((await api("GET", "/api/users/search", { token: anilToken })).status, 401);
});

test("TC-PORTAL-SEC-03 portal endpoints require a token", async () => {
  assert.equal((await api("GET", "/api/portal/consents")).status, 401);
  assert.equal((await api("GET", "/api/portal/nominees")).status, 401);
});
