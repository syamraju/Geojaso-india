// Builds a single self-contained presentation/index.html — DPCMS sales deck:
//  - product screens (base64-embedded screenshots)
//  - 21 platform capabilities as step-chain flows across five product pillars
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const IMG = join(__dirname, "..", "presentation", "img");
const img = (name) =>
  "data:image/jpeg;base64," + readFileSync(join(IMG, name + ".jpg")).toString("base64");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------- tone palette (light fills, dark-text) ----------
const TONES = {
  core:    ["#EEEDFE", "#7F77DD", "#3C3489", "#26215C"],
  input:   ["#E6F1FB", "#378ADD", "#0C447C", "#042C53"],
  process: ["#E1F5EE", "#1D9E75", "#085041", "#04342C"],
  danger:  ["#FCEBEB", "#E24B4A", "#A32D2D", "#501313"],
  trigger: ["#FAEEDA", "#EF9F27", "#633806", "#412402"],
};

// ---------- product screens ----------
const SCREENS = [
  ["00-login", "Authentication", "Secure sign-in", ["Branded admin portal login", "Role-based access control", "Enterprise SSO & MFA ready"]],
  ["01-dashboard", "Dashboard", "Compliance command centre", ["At-a-glance compliance KPIs", "Consents · rights · grievances · breaches · notices", "Real-time operational overview"]],
  ["02-consent-overview", "Consent", "Consent analytics", ["Consent KPIs & trend charts", "By-purpose & withdrawal-rate insights", "Live consent health at a glance"]],
  ["03-consent-records", "Consent", "Consent register", ["Searchable consent records", "Filter by status, model & date", "One-click CSV export"]],
  ["04-consent-purposes", "Consent", "Purpose management", ["Granular per-purpose configuration", "Card & tree views", "Purpose-specific consent model"]],
  ["05-consent-collect", "Consent", "Guided consent capture", ["Step-by-step collection flow", "Notice → purposes → consent", "Built for branch & digital channels"]],
  ["06-notices-list", "Notices", "Privacy notices", ["Notice library with versioning", "Built-in approval workflow", "Bank-branded templates"]],
  ["07-notice-editor", "Notices", "Notice designer", ["Rich editor with live mobile preview", "Version control built in", "Multilingual-ready"]],
  ["08-notice-templates", "Notices", "Reusable templates", ["Standardise notices across products", "Create from any existing notice", "Faster, consistent rollout"]],
  ["09-notification-templates", "Notifications", "Templated messaging", ["Per-event message templates", "SMS · email · WhatsApp · in-app", "Consistent customer communication"]],
  ["10-rights", "Rights", "Data principal rights", ["Access, correction, erasure & grievance", "SLA tracking & status flow", "DPDP rights handling end-to-end"]],
  ["11-grievances", "Grievances", "Grievance redressal", ["Structured ticket intake", "Category & priority routing", "SLA-tracked resolution · DPDP §13"]],
  ["12-breach-dashboard", "Breach", "Breach command centre", ["Severity & status breakdown", "Average resolution time", "Live incident posture"]],
  ["13-breach-list", "Breach", "Incident register", ["Full incident inventory", "Severity & affected-count view", "Fast filter & triage"]],
  ["14-breach-detail", "Breach", "Incident workspace", ["Investigation timeline", "Status updates & containment", "Generate CERT-In / DPB reports"]],
  ["15-breach-report", "Breach", "Regulatory reporting", ["CERT-In, DPB & internal report types", "Auto-filled report content", "Audit-ready submissions"]],
  ["16-cookies-list", "Cookies", "Cookie banners", ["Manage banners per domain", "Centralised configuration", "Brand-consistent consent"]],
  ["17-cookie-builder", "Cookies", "Banner builder", ["Live desktop & mobile preview", "Category & purpose configuration", "Fully brandable"]],
  ["18-cookie-logs", "Cookies", "Cookie consent trail", ["Per-visitor accept / reject log", "By-category decisions", "Demonstrable cookie compliance"]],
  ["19-audit-log", "System", "Audit trail", ["Track every action across the platform", "Filter by user, action & module", "Exportable for audit"]],
  ["20-settings-org", "Settings", "Organisation profile", ["Org identity & DPO details", "Logo & theme branding", "Default language"]],
  ["21-settings-security", "Settings", "Security controls", ["Session & login policy", "MFA configuration", "Password policy enforcement"]],
  ["22-settings-roles", "Settings", "Role-based access", ["Super Admin · DPO · Manager · Analyst · Viewer", "Granular permission sets", "Least-privilege by design"]],
  ["23-public-consent", "Customer", "Customer consent page", ["Public OTP-verified consent", "Notice-driven capture", "Mobile-first experience"]],
];

// ---------- 21 platform capabilities ----------
const S = (t, s, tone = "core") => ({ t, s, tone });
const PILLARS = {
  found:  "Security & trust foundation",
  rights: "Consent & data-principal rights",
  gov:    "Privacy governance & risk",
  intops: "Integrations & operations",
  cookie: "Cookie compliance",
};
const CAPS = [
  { pillar: "found", title: "Enterprise authentication — SSO + MFA + RBAC",
    ref: "RFP §14 · §19", actors: "Admins · DPO · branch staff · identity provider",
    delivers: "Active Directory / SSO sign-on · step-up MFA · server-enforced role access · network controls",
    steps: [S("Single sign-on","AD / SSO via OIDC / SAML","input"),S("Primary auth","Validated against directory"),S("Step-up MFA","TOTP, push or WebAuthn","trigger"),S("Trusted token","Role + branch / zone claims"),S("Server-enforced access","Least privilege & segregation of duties","process"),S("Continuous authorisation","Every request re-checked","danger")],
    screens: ["SSO sign-in","MFA enrol & verify","Security policy","Role editor","Active sessions"] },

  { pillar: "found", title: "Cloud platform & tamper-evident audit",
    ref: "RFP §14 · §19 · DPDP §8(5)", actors: "Every module · audit service · DPO / auditor",
    delivers: "India-hosted data · encryption · hash-chained immutable logs · SOC / SIEM streaming",
    steps: [S("India-hosted data","Full data localisation","input"),S("Action capture","Who · what · when · where"),S("Hash-chained log","Append-only & tamper-evident","process"),S("1-year retention","Filterable, exportable, signed"),S("SOC / SIEM stream","Security events forwarded","danger")],
    screens: ["Audit log + integrity check","Chain verifier","SIEM connector"] },

  { pillar: "rights", title: "Data Principal self-service portal",
    ref: "RFP §5A · DPDP §6(4–6), §11–13", actors: "Bank customers (data principals)",
    delivers: "Self-serve consent view & withdrawal · history download · raise & track requests · nominee management",
    steps: [S("Customer sign-in","OTP · Aadhaar · DigiLocker · net-banking","input"),S("My privacy hub","Consents, requests, nominees, notices"),S("View consent","Per purpose: data, processors, expiry"),S("Withdraw instantly","One-tap, instantly enforced","danger"),S("Download history","Signed consent receipt","process"),S("Raise a request","Access, correct, erase or nominate"),S("Track in real time","Transparent status timeline"),S("Manage nominee","Add, modify or revoke")],
    screens: ["Customer sign-in","My privacy dashboard","Consent detail & withdraw","History & receipts","Request wizard","Request tracker","Nominee management"] },

  { pillar: "rights", title: "Consent Manager with court-admissible artefacts",
    ref: "RFP §1A.4–17, 20 · DPDP §6 · MeitY ECF", actors: "Customers · consent service · signing & timestamp service",
    delivers: "Itemised purpose-level consent · digitally signed immutable artefacts · interoperable verification API",
    steps: [S("Notice & purposes","Itemised, plain language"),S("Affirmative action","Explicit per-purpose choice"),S("Consent artefact","MeitY ECF schema","process"),S("Cryptographic hash","Canonicalise → SHA-256","process"),S("Sign & timestamp","Digitally signed receipt","process"),S("Immutable store","Versioned & locked","danger"),S("Deliver receipt","Downloadable proof"),S("Verification API","Interoperable consent exchange","input")],
    screens: ["Granular grant screen","Consent receipt","Record with signature","Consent-manager API"] },

  { pillar: "rights", title: "Consent lifecycle automation & enforcement",
    ref: "RFP §1A.13–14, 18, 21–22 · DPDP §8(7)", actors: "Customers · lifecycle engine · downstream processors",
    delivers: "Automatic expiry & renewal · downstream enforcement · erasure on withdrawal",
    steps: [S("Lifecycle trigger","Withdraw · purpose end · expiry","trigger"),S("State updated","Immutable lifecycle event"),S("Propagated downstream","To CBS, CRM & processors","process"),S("Enforcement confirmed","Each processor acknowledges"),S("Erase & renew","Stop processing, renewal comms","danger"),S("Enforcement board","Status across all systems","input")],
    screens: ["Lifecycle board","Enforcement tracker","Lifecycle rules"] },

  { pillar: "rights", title: "Rights request (DSAR) automation engine",
    ref: "RFP §5A.3 · §5B–D · DPDP §11–12", actors: "Customers · DPO / handlers · source systems · approvers",
    delivers: "Omnichannel intake · identity verification · cross-system discovery · processor-wide fulfilment",
    steps: [S("Omnichannel intake","Portal · email · branch · net-banking","input"),S("Identity verified","OTP · Aadhaar · KYC match"),S("Triage & SLA","Routed with SLA clock","trigger"),S("Automated discovery","Locate data across systems","input"),S("Fulfil","Access · correct · erase everywhere","danger"),S("Approvals","Multi-level sign-off","trigger"),S("Respond","Outcome + transparent comms"),S("Close & log","Resolution time recorded","process")],
    screens: ["Intake queue","Identity verification","Workflow builder","Discovery results","Erasure orchestration","SLA / RAG dashboard"] },

  { pillar: "rights", title: "Verifiable parental & guardian consent",
    ref: "RFP §1A.8–9 · DPDP §9", actors: "Children & persons with disability · guardians · DigiLocker / Aadhaar",
    delivers: "Age gating · verifiable guardian consent · no tracking of children · accessible assisted mode",
    steps: [S("Age & capacity check","From KYC or verified declaration","trigger"),S("Guardian routing","Under-18 routed to guardian","danger"),S("Guardian invite","Verifiable secure link"),S("Guardian verified","DigiLocker / Aadhaar + relationship","input"),S("Guardian consents","On the child's behalf"),S("Child protections","No tracking or targeted ads","danger")],
    screens: ["Age-gate","Guardian invite & verify","Guardian consent","Assisted accessible mode","Guardian records"] },

  { pillar: "rights", title: "Right to nominate",
    ref: "RFP §5A.3e · DPDP §14", actors: "Customers · nominees · verification service",
    delivers: "Nominate, modify & revoke a nominee · activation conditions · controlled nominee access",
    steps: [S("Open nominate","From the self-service portal"),S("Add nominee","Name, relationship, contact"),S("Verify nominee","Identity confirmed","input"),S("Set activation","Condition & access scope","trigger"),S("Activate","Access granted on event","process"),S("Fully logged","Every action recorded")],
    screens: ["Nominee management","Verification & scope","Nominee register"] },

  { pillar: "rights", title: "22-language notices & consent",
    ref: "RFP §1A.23 · §8A.3 · DPDP §5(3)", actors: "Content & DPO teams · translation service · all customers",
    delivers: "All 22 official languages · transliteration · bulk rollout to existing customers",
    steps: [S("Author once","Source language notice"),S("Auto-translate","22 languages + transliteration","process"),S("Serve preferred","Web · app · branch · kiosk","input"),S("Bulk rollout","Refresh existing customers","trigger")],
    screens: ["Language matrix (22)","Transliteration review","Rollout campaign","Language switcher"] },

  { pillar: "gov", title: "RoPA & automated data mapping",
    ref: "RFP §3 · §4", actors: "Privacy stewards · data-map engine · source systems",
    delivers: "Records of Processing Activities · automated activity-to-system mapping · data lineage",
    steps: [S("Register activities","Purpose · basis · category · retention"),S("Auto-map","Mapped via data discovery","input"),S("Maintain register","Versioned, owned, audited","process"),S("Feeds governance","Powers DPIA & consent purposes")],
    screens: ["RoPA register","Activity editor","Data-flow map"] },

  { pillar: "gov", title: "AI data discovery & classification",
    ref: "RFP §5B.5 · §6 · §7", actors: "Data teams · ML classification service · data sources",
    delivers: "Connect sources · scan · AI-classify PII / SPDI · feed governance & rights",
    steps: [S("Connect sources","CBS · DMS · HRMS · databases","input"),S("Scheduled scan","Schemas & content"),S("AI classification","PII / SPDI + confidence","process"),S("Steward review","Confirm or refine","trigger"),S("Powers everything","RoPA, DPIA & rights discovery")],
    screens: ["Connector setup","Scan scheduler","Classification grid","Sensitivity heatmap"] },

  { pillar: "gov", title: "Privacy & data-protection impact assessments",
    ref: "RFP §6 · §7", actors: "DPO · privacy stewards · approvers · vendors",
    delivers: "DPDPA templates · automated risk scoring · multi-level approvals · live monitoring scorecards",
    steps: [S("Trigger","New, high-risk, periodic or proactive","trigger"),S("Template","DPDPA / regulator-specific"),S("Describe","Processing + third parties"),S("Auto risk score","Risk matrix + AI auto-fill","input"),S("Mitigations","Controls & vendor collaboration"),S("Approvals","Multi-level + escalation","trigger"),S("Live monitoring","RAG scorecards & alerts","process")],
    screens: ["Assessment list","Template questionnaire","Risk matrix","Approval workflow","Monitoring dashboard","Vendor portal"] },

  { pillar: "gov", title: "Vendor & third-party risk management",
    ref: "RFP §6 · §3.3", actors: "Procurement · DPO · vendors · risk engine",
    delivers: "Vendor onboarding · risk questionnaires · scoring · continuous monitoring",
    steps: [S("Onboard vendor","DPA & sub-processors"),S("Questionnaire","Vendor responds online","input"),S("Score & remediate","Close the gaps","trigger"),S("Continuous monitoring","Reassess & link to incidents","process"),S("Risk register","Tiered, feeds DPIA")],
    screens: ["Vendor register","Questionnaire builder","Risk scorecard","Vendor portal"] },

  { pillar: "gov", title: "Notification dispatch engine",
    ref: "RFP §1A.22 · §5B.2 · §9B1", actors: "Every module · rules engine · channel gateways · customers",
    delivers: "Real-time SMS · email · WhatsApp · in-app dispatch with delivery tracking & retries",
    steps: [S("Event raised","Expiry · request · breach · SLA","trigger"),S("Rules match","Template + channel + language"),S("Multi-channel send","SMS · email · WhatsApp · in-app","process"),S("Delivery tracking","Delivered · read · retried"),S("Ops alerting","Failures surfaced instantly","danger")],
    screens: ["Rules builder","Gateway config","Dispatch analytics"] },

  { pillar: "rights", title: "Breach notification & affected-customer cohorts",
    ref: "RFP §9B1 · §9C1–2, 6 · DPDP §8(6)+Rules", actors: "Security · DPO · cohort engine · DPB · customers · SOC",
    delivers: "Auto-built affected cohorts · regulator & customer notice within statutory timelines",
    steps: [S("Detect","SOC / SIEM feed or manual","trigger"),S("Build cohort","Affected customers identified","input"),S("Notify in time","DPB + customers within the clock","danger"),S("Track acknowledgements","Delivered & confirmed"),S("Final report","On closure to DPB & customers","danger"),S("Immutable trail","Every action tamper-evident","process")],
    screens: ["Cohort builder","Statutory-clock scheduler","Dispatch tracker","SOC / SIEM ingest"] },

  { pillar: "gov", title: "Privacy by Design workflow",
    ref: "RFP §10", actors: "Product & engineering teams · privacy reviewers",
    delivers: "Raise, evaluate, approve & monitor privacy-by-design change requests",
    steps: [S("Raise request","New or changed process"),S("Evaluate impact","Links to DPIA when high-risk","input"),S("Review & approve","With controls & conditions","trigger"),S("Monitor to closure","Controls verified","process")],
    screens: ["PbD request board","PbD detail & controls"] },

  { pillar: "gov", title: "Research repository — data-protection law library",
    ref: "RFP §16", actors: "DPO & legal · all staff",
    delivers: "Searchable library of Indian & international data-protection law with update tracking",
    steps: [S("Curated library","DPDP Act & Rules · IT Act · SPDI"),S("Full-text search","Tags & bookmarks","input"),S("Version tracking","Documents kept current","process"),S("Update feed","Alerts on legal change","trigger")],
    screens: ["Search & reader","Document manager"] },

  { pillar: "cookie", title: "Cookie auto-scan, classify & consent-gated blocking",
    ref: "RFP §2A1–2 · §2B2 · §2C1", actors: "Web admins · scan engine · website visitors",
    delivers: "Automatic cookie discovery & classification · 22-language IAB TCF / GTM banner · real script blocking",
    steps: [S("Scan domain","Crawl folders & sub-domains","trigger"),S("Auto-classify","Essential to marketing","input"),S("Generate banner","22-language · IAB TCF · GTM"),S("Consent-gated block","Non-essential blocked till consent","danger"),S("Log decisions","Per-visitor consent record","process")],
    screens: ["Domain scan","Classification review","Banner builder (TCF / GTM)","Public banner"] },

  { pillar: "intops", title: "Integrations hub",
    ref: "RFP §3.3 · §4 · §1B", actors: "Integration admins · core banking & national systems",
    delivers: "Finacle CBS · Aadhaar · DigiLocker · Account Aggregator · NPCI · DMS · HRMS · SOC / SIEM",
    steps: [S("Connector catalogue","CBS · Aadhaar · DigiLocker · AA · NPCI","input"),S("Configure & test","Encrypted, India-hosted","process"),S("Map to Customer ID","External identity ↔ UCIC"),S("Health & alerts","Per-connector status","trigger")],
    screens: ["Integrations catalogue","Connector config & health","Identity mapping"] },

  { pillar: "gov", title: "Role-based dashboards & reporting",
    ref: "RFP §13 · §17", actors: "Board · management · IT · compliance · audit",
    delivers: "Tailored role dashboards · report builder · scheduled distribution · geo & SLA metrics",
    steps: [S("Role dashboards","Board · DPO · IT · audit","input"),S("Report builder","KPI & security metrics"),S("Scheduled delivery","Distributed to stakeholders","process"),S("Rich metrics","Geo · consent · SLA RAG","trigger")],
    screens: ["Role dashboards","Report builder & scheduler"] },

  { pillar: "intops", title: "Operations & assurance — ticketing, health, DR",
    ref: "RFP §17 · §19", actors: "IT operations · DPO · support",
    delivers: "SLA ticketing · health & latency alerting · high availability, DR & backup assurance",
    steps: [S("Ticketing","SLA-tracked support","input"),S("Health monitoring","Uptime · latency · errors","trigger"),S("HA / DR assurance","Drills & backup status","process")],
    screens: ["Ticketing","Health & alerts","DR & backup status"] },
];

// ---------- renderers ----------
function screenSlide([file, mod, title, bullets], i, total) {
  return `<section class="slide ex">
    <div class="ex-head">
      <div><span class="kicker">${esc(mod)}</span><h2>${esc(title)}</h2></div>
    </div>
    <div class="ex-body">
      <div class="shot"><img loading="lazy" src="${img(file)}" alt="${esc(title)} screen"></div>
      <ul class="notes">${bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
    </div>
    <div class="ex-foot">DPCMS platform · ${esc(mod)}</div>
  </section>`;
}

function stepCard(st) {
  const [bg, br, ti, su] = TONES[st.tone] || TONES.core;
  return `<div class="step" style="background:${bg};border-color:${br}">
    <div class="st-t" style="color:${ti}">${esc(st.t)}</div>
    <div class="st-s" style="color:${su}">${esc(st.s)}</div>
  </div>`;
}

function capSlide(f, n) {
  const steps = f.steps
    .map((s, i) => stepCard(s) + (i < f.steps.length - 1 ? `<div class="arr">&#8594;</div>` : ""))
    .join("");
  const screens = f.screens.map((s) => `<span class="screen">${esc(s)}</span>`).join("");
  const num = String(n).padStart(2, "0");
  return `<section class="slide flow">
    <div class="flow-head">
      <span class="fid">${num}</span>
      <div class="flow-titles"><span class="kicker">${esc(PILLARS[f.pillar])}</span><h2>${esc(f.title)}</h2></div>
    </div>
    <div class="meta">
      <div><b>For</b> ${esc(f.actors)}</div>
      <div><b>Delivers</b> ${esc(f.delivers)} <span class="ref">${esc(f.ref)}</span></div>
    </div>
    <div class="steps">${steps}</div>
    <div class="screens-row"><b>Key screens</b> ${screens}</div>
  </section>`;
}

// ---------- static slides ----------
const slides = [];

slides.push(`<section class="slide title">
  <div class="brand"><span class="logo">1K</span> DPCMS</div>
  <h1>Data Privacy &amp; Consent Management System</h1>
  <p class="sub">A single platform for end-to-end DPDP Act compliance — consent, rights, notices, breach &amp; cookies</p>
  <div class="title-meta">
    <span>Kerala State Cooperative Bank · KSUM</span>
    <span>DPDP Act 2023 / Rules 2025</span>
    <span>RBI · IRDAI · UIDAI aligned</span>
  </div>
  <p class="hint">Use &#8592; &#8594; arrow keys to navigate · press F for fullscreen</p>
</section>`);

slides.push(`<section class="slide agenda">
  <h2>What we'll cover</h2>
  <div class="ag-grid">
    <div class="ag-card"><span class="ag-n">01</span><h3>Why DPCMS</h3><p>One platform for the full DPDP Act mandate.</p></div>
    <div class="ag-card"><span class="ag-n">02</span><h3>The platform in action</h3><p>Live product screens across every module.</p></div>
    <div class="ag-card"><span class="ag-n">03</span><h3>One platform, five pillars</h3><p>21 capabilities spanning the complete mandate.</p></div>
    <div class="ag-card"><span class="ag-n">04</span><h3>Capabilities in depth</h3><p>Each capability: who it serves &amp; what it delivers.</p></div>
    <div class="ag-card"><span class="ag-n">05</span><h3>Delivery roadmap</h3><p>A phased rollout from foundation to full coverage.</p></div>
  </div>
</section>`);

slides.push(`<section class="slide summary">
  <h2>Why DPCMS</h2>
  <p class="lead">DPCMS gives the bank a <b>single, integrated platform</b> to manage consent, data-principal rights, privacy notices, breach response and cookie compliance — purpose-built for the <b>DPDP Act 2023</b> and Rules 2025.</p>
  <div class="sum-stats">
    <div class="stat"><span class="num">1</span><span class="lbl">platform for the entire DPDP mandate</span></div>
    <div class="stat"><span class="num">22</span><span class="lbl">official languages, with transliteration</span></div>
    <div class="stat"><span class="num">21</span><span class="lbl">capabilities across five product pillars</span></div>
    <div class="stat"><span class="num">100%</span><span class="lbl">India-hosted, encrypted &amp; audit-ready</span></div>
  </div>
  <ul class="sum-list">
    <li><b>Universal, purpose-level consent</b> with immutable, court-admissible artefacts (MeitY ECF).</li>
    <li><b>Customer self-service portal</b> that cuts DPO workload and builds trust.</li>
    <li><b>Automated breach notification</b> to the Data Protection Board and customers within statutory timelines.</li>
    <li><b>Deep integration</b> with Finacle CBS, Aadhaar, DigiLocker, Account Aggregator &amp; NPCI.</li>
  </ul>
</section>`);

slides.push(`<section class="slide divider">
  <span class="div-n">Part 1</span>
  <h2>The platform in action</h2>
  <p>Live product screens across every module of DPCMS.</p>
</section>`);

SCREENS.forEach((p, i) => slides.push(screenSlide(p, i, SCREENS.length)));

slides.push(`<section class="slide divider alt">
  <span class="div-n">Part 2</span>
  <h2>One platform, five pillars</h2>
  <p>21 capabilities spanning the complete DPDP Act mandate.</p>
</section>`);

// pillar map
const WAVES = [
  ["Security & trust foundation", "#FCEBEB", "#E24B4A", "#791F1F", "#501313", ["Enterprise authentication (SSO · MFA · RBAC)", "Cloud platform & tamper-evident audit"]],
  ["Consent & data-principal rights", "#EEEDFE", "#7F77DD", "#3C3489", "#26215C", ["Self-service portal", "Consent Manager + court-admissible artefacts", "Consent lifecycle automation", "DSAR rights engine", "Parental / guardian consent", "Right to nominate", "22-language notices", "Breach notification + cohorts"]],
  ["Privacy governance & risk", "#E1F5EE", "#1D9E75", "#085041", "#04342C", ["RoPA & data mapping", "AI data discovery & classification", "PIA / DPIA", "Vendor risk management", "Notification dispatch engine", "Privacy by Design", "Research repository", "Role dashboards & reporting"]],
  ["Integrations & operations", "#E6F1FB", "#378ADD", "#0C447C", "#042C53", ["Integrations hub (CBS · Aadhaar · DigiLocker · AA · NPCI)", "Operations: ticketing, health & DR"]],
  ["Cookie compliance", "#FAEEDA", "#EF9F27", "#633806", "#412402", ["Auto-scan, classify & consent-gated blocking (IAB TCF · GTM · 22 languages)"]],
];
slides.push(`<section class="slide map">
  <h2>One platform, five pillars</h2>
  <div class="map-grid">
    ${WAVES.map(([name, bg, br, t, s, items]) => `<div class="map-col" style="background:${bg};border-color:${br}">
      <div class="map-h" style="color:${t}">${esc(name)}</div>
      ${items.map((it) => `<div class="map-it" style="color:${s}">${esc(it)}</div>`).join("")}
    </div>`).join("")}
  </div>
</section>`);

CAPS.forEach((f, idx) => slides.push(capSlide(f, idx + 1)));

// roadmap
slides.push(`<section class="slide roadmap">
  <h2>Delivery roadmap</h2>
  <table class="rm">
    <thead><tr><th>Phase</th><th>Pillar</th><th>What goes live</th></tr></thead>
    <tbody>
      <tr><td><span class="w w0">1</span></td><td>Security &amp; trust foundation</td><td>Enterprise SSO + MFA, cloud platform, tamper-evident audit</td></tr>
      <tr><td><span class="w w1">2</span></td><td>Consent &amp; rights</td><td>Consent Manager, self-service portal, DSAR engine, guardian consent, nominee, 22-language notices, breach notification</td></tr>
      <tr><td><span class="w w2">3</span></td><td>Governance &amp; risk</td><td>RoPA, AI discovery, PIA / DPIA, vendor risk, notifications, privacy-by-design, research repository, reporting</td></tr>
      <tr><td><span class="w w3">4</span></td><td>Integrations &amp; operations</td><td>Finacle CBS, Aadhaar, DigiLocker, Account Aggregator, NPCI + ticketing, health &amp; DR</td></tr>
      <tr><td><span class="w w4">5</span></td><td>Cookie compliance</td><td>Auto-scan, classification &amp; consent-gated blocking</td></tr>
    </tbody>
  </table>
  <p class="rm-foot">A phased path to complete DPDP Act 2023 &amp; Rules 2025 coverage.</p>
</section>`);

slides.push(`<section class="slide closing">
  <h2>One platform. Full DPDP compliance.</h2>
  <p>Consent, rights, notices, breach and cookies — unified, India-hosted, and ready to scale with the bank.</p>
  <div class="brand"><span class="logo">1K</span> DPCMS · KSCB</div>
</section>`);

// ---------- shell ----------
const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DPCMS — Data Privacy &amp; Consent Management platform</title>
<style>
:root{--ink:#23201c;--mut:#6b655c;--pap:#faf8f3;--card:#fff;--acc:#e8730c;--line:#e7e1d6}
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#2a2723;color:var(--ink);overflow:hidden}
.deck{position:relative;width:100vw;height:100vh}
.slide{position:absolute;inset:0;display:none;flex-direction:column;padding:4.2vh 5vw 8vh;background:var(--pap);overflow:hidden}
.slide.active{display:flex}
h1{font-family:Georgia,"Times New Roman",serif;font-size:3.4vw;line-height:1.1;font-weight:600;letter-spacing:-.5px}
h2{font-family:Georgia,serif;font-size:2.3vw;font-weight:600;letter-spacing:-.3px}
h3{font-size:1.05vw;font-weight:600}
.kicker{display:block;font-size:.82vw;letter-spacing:.16em;text-transform:uppercase;color:var(--acc);font-weight:600;margin-bottom:.3vh}
/* title */
.title{justify-content:center;align-items:flex-start;background:radial-gradient(120% 120% at 0% 0%,#1b1814 0%,#2a2723 55%,#3a342b 100%);color:#f4efe6}
.title h1{color:#fff;max-width:74%;margin:1.5vh 0}
.title .sub{font-size:1.4vw;color:#d8cfbf;max-width:64%}
.title .brand{font-size:1.3vw;letter-spacing:.05em;color:#fff;font-weight:600;display:flex;align-items:center;gap:.6vw}
.logo{display:inline-grid;place-items:center;width:2.3vw;height:2.3vw;background:var(--acc);color:#fff;border-radius:6px;font-family:Georgia,serif;font-size:1vw}
.title-meta{display:flex;gap:2vw;margin-top:4vh;font-size:.95vw;color:#bcae9a}
.title-meta span{padding-right:2vw;border-right:1px solid #4a443a}
.title-meta span:last-child{border:none}
.hint{margin-top:5vh;font-size:.85vw;color:#9b8f7c}
/* agenda */
.agenda h2{margin-bottom:3vh}
.ag-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:1.2vw;flex:1;align-content:start}
.ag-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:1.6vw 1.2vw}
.ag-n{font-family:Georgia,serif;font-size:1.6vw;color:var(--acc)}
.ag-card h3{margin:1vh 0 .6vh}
.ag-card p{font-size:.85vw;color:var(--mut);line-height:1.5}
/* summary */
.summary .lead{font-size:1.25vw;line-height:1.5;max-width:82%;margin:2vh 0}
.sum-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:1vw;margin:1vh 0 2vh}
.stat{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:0 10px 10px 0;padding:1.2vw}
.stat .num{display:block;font-family:Georgia,serif;font-size:1.9vw;color:var(--ink)}
.stat .lbl{font-size:.8vw;color:var(--mut);line-height:1.4}
.sum-list{list-style:none;display:grid;gap:1.1vh}
.sum-list li{font-size:1vw;padding-left:1.6vw;position:relative;line-height:1.45}
.sum-list li:before{content:"";position:absolute;left:0;top:.6vh;width:.7vw;height:.7vw;background:var(--acc);border-radius:50%}
/* dividers */
.divider{justify-content:center;background:#1f1c18;color:#f4efe6}
.divider.alt{background:#241f1a}
.divider .div-n{font-size:1vw;letter-spacing:.2em;text-transform:uppercase;color:var(--acc);font-weight:600}
.divider h2{color:#fff;font-size:3vw;margin:1.5vh 0}
.divider p{font-size:1.2vw;color:#cabfac;max-width:58%}
/* product screen slides */
.ex-head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:2vh}
.ex-body{display:grid;grid-template-columns:1fr .34fr;gap:2vw;flex:1;min-height:0}
.shot{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--card);box-shadow:0 2px 10px rgba(0,0,0,.06);display:flex}
.shot img{width:100%;height:100%;object-fit:cover;object-position:top left}
.notes{list-style:none;align-self:center;display:grid;gap:1.4vh}
.notes li{font-size:1vw;line-height:1.45;padding-left:1.4vw;position:relative;color:var(--ink)}
.notes li:before{content:"\\2014";position:absolute;left:0;color:var(--acc)}
.ex-foot{margin-top:1.6vh;font-size:.8vw;color:var(--mut);letter-spacing:.04em}
/* map */
.map h2{margin-bottom:2.4vh}
.map-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:1vw;flex:1;align-content:start}
.map-col{border:1px solid;border-radius:12px;padding:1.1vw}
.map-h{font-size:.95vw;font-weight:600;margin-bottom:1vh;letter-spacing:.02em}
.map-it{font-size:.82vw;line-height:1.35;padding:.5vh 0;border-top:1px solid rgba(0,0,0,.07)}
.map-it:first-of-type{border:none}
/* capability flow */
.flow-head{display:flex;align-items:center;gap:1.2vw;margin-bottom:1.4vh}
.fid{font-family:Georgia,serif;font-size:1.7vw;font-weight:600;color:#fff;background:var(--acc);border-radius:10px;padding:.5vh 1.1vw;min-width:3.2vw;text-align:center}
.flow-titles h2{font-size:1.9vw}
.meta{display:grid;gap:.5vh;font-size:.92vw;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:1vh 1.2vw;margin-bottom:1.8vh;line-height:1.4}
.meta b{color:var(--acc);font-weight:600;margin-right:.4vw}
.meta .ref{color:var(--mut);font-style:italic;margin-left:.6vw}
.steps{display:flex;flex-wrap:wrap;align-items:stretch;gap:.5vh .2vw;flex:1;align-content:flex-start}
.step{flex:1 1 12vw;min-width:11vw;max-width:18vw;border:1px solid;border-radius:10px;padding:1vh 1vw}
.st-t{font-size:.92vw;font-weight:600;margin-bottom:.4vh}
.st-s{font-size:.8vw;line-height:1.35}
.arr{display:flex;align-items:center;color:#b9b0a1;font-size:1.1vw;padding:0 .1vw}
.screens-row{margin-top:1.6vh;font-size:.88vw;line-height:2}
.screens-row b{color:var(--acc);font-weight:600;margin-right:.5vw}
.screen{display:inline-block;background:#efeadf;border:1px solid var(--line);border-radius:6px;padding:.3vh .7vw;font-size:.8vw;margin:.3vh .3vw .3vh 0;color:#4a443a}
/* roadmap */
.roadmap h2{margin-bottom:2.4vh}
.rm{width:100%;border-collapse:collapse;font-size:1vw}
.rm th{text-align:left;font-size:.8vw;letter-spacing:.1em;text-transform:uppercase;color:var(--mut);padding:1vh 1vw;border-bottom:2px solid var(--line)}
.rm td{padding:1.5vh 1vw;border-bottom:1px solid var(--line);vertical-align:top;line-height:1.45}
.w{display:inline-block;color:#fff;font-weight:600;font-size:.95vw;padding:.4vh 1.1vw;border-radius:6px}
.w0{background:#e24b4a}.w1{background:#7f77dd}.w2{background:#1d9e75}.w3{background:#378add}.w4{background:#ef9f27}
.rm-foot{margin-top:2.4vh;font-size:.9vw;color:var(--mut)}
/* closing */
.closing{justify-content:center;background:radial-gradient(120% 120% at 100% 100%,#1b1814,#2a2723);color:#f4efe6}
.closing h2{color:#fff;font-size:2.6vw;max-width:72%}
.closing p{font-size:1.2vw;color:#cabfac;max-width:62%;margin:2vh 0 4vh;line-height:1.5}
.closing .brand{display:flex;align-items:center;gap:.6vw;font-size:1.2vw;color:#fff;font-weight:600}
/* chrome */
.bar{position:fixed;left:0;right:0;bottom:0;height:5vh;background:rgba(20,18,15,.92);display:flex;align-items:center;gap:1.4vw;padding:0 2vw;color:#cfc6b6;font-size:.82vw;z-index:20;backdrop-filter:blur(6px)}
.bar button{background:none;border:1px solid #4a443a;color:#cfc6b6;border-radius:6px;padding:.5vh 1vw;cursor:pointer;font-size:.82vw}
.bar button:hover{background:#3a342b;color:#fff}
.bar .ctr{font-variant-numeric:tabular-nums}
.bar .sec{color:#8f8474}
.prog{position:fixed;top:0;left:0;height:3px;background:var(--acc);z-index:21;transition:width .25s}
@media (max-width:900px){.slide{padding:3vh 5vw 9vh}h1{font-size:6vw}h2{font-size:4.5vw}.ag-grid,.map-grid,.sum-stats{grid-template-columns:1fr 1fr}.ex-body{grid-template-columns:1fr}.kicker,.st-t,.st-s,.notes li,.screen,.meta{font-size:2.6vw}}
</style></head>
<body>
<div class="prog" id="prog"></div>
<div class="deck" id="deck">
${slides.join("\n")}
</div>
<div class="bar">
  <button id="prev" aria-label="Previous slide">&#8249; Prev</button>
  <button id="next" aria-label="Next slide">Next &#8250;</button>
  <span class="ctr"><b id="cur">1</b> / ${slides.length}</span>
  <span class="sec" id="sec"></span>
  <span style="margin-left:auto" class="sec">DPCMS · KSCB — &#8592; &#8594; to navigate · F fullscreen</span>
</div>
<script>
const slides=[...document.querySelectorAll('.slide')];
let i=0;
function show(n){i=Math.max(0,Math.min(slides.length-1,n));
  slides.forEach((s,k)=>s.classList.toggle('active',k===i));
  document.getElementById('cur').textContent=i+1;
  document.getElementById('prog').style.width=((i+1)/slides.length*100)+'%';
  const h=slides[i].querySelector('h1,h2');
  document.getElementById('sec').textContent=h?h.textContent:'';
  window.scrollTo(0,0);
}
document.getElementById('next').onclick=()=>show(i+1);
document.getElementById('prev').onclick=()=>show(i-1);
document.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){show(i+1);e.preventDefault();}
  else if(e.key==='ArrowLeft'||e.key==='PageUp'){show(i-1);e.preventDefault();}
  else if(e.key==='Home'){show(0);}else if(e.key==='End'){show(slides.length-1);}
  else if(e.key==='f'||e.key==='F'){if(!document.fullscreenElement)document.documentElement.requestFullscreen();else document.exitFullscreen();}
});
show(0);
</script>
</body></html>`;

writeFileSync(join(__dirname, "..", "presentation", "index.html"), html);
console.log("wrote presentation/index.html ·", slides.length, "slides ·", (Buffer.byteLength(html) / 1048576).toFixed(2), "MB");
