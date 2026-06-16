import type { BreachIncident } from "@/types/breach";

function formatDate(iso: string | null): string {
  if (!iso) return "N/A";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatDateShort(iso: string | null): string {
  if (!iso) return "N/A";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* ---------- CERT-In Report ---------- */

export function generateCertInReportHTML(incident: BreachIncident): string {
  const now = new Date();
  const reportId = `CERTIN-${incident.id.toUpperCase()}-${now.getFullYear()}`;
  const deadlineDate = incident.certInDeadline ? new Date(incident.certInDeadline) : null;
  const isOverdue = deadlineDate ? now > deadlineDate : false;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CERT-In Incident Report - ${reportId}</title>
  <style>
    @media print {
      body { margin: 0; }
      .no-print { display: none !important; }
      @page { margin: 20mm; size: A4; }
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      color: #1a1a1a;
      line-height: 1.6;
      background: #f5f5f5;
      padding: 20px;
    }
    .report-container {
      max-width: 800px;
      margin: 0 auto;
      background: #fff;
      border: 1px solid #ddd;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }
    .report-header {
      background: linear-gradient(135deg, #1a237e, #283593);
      color: #fff;
      padding: 32px 40px;
      text-align: center;
    }
    .report-header h1 { font-size: 22px; font-weight: 700; margin-bottom: 4px; letter-spacing: 1px; }
    .report-header .subtitle { font-size: 13px; opacity: 0.85; margin-bottom: 16px; }
    .report-header .report-meta {
      display: flex; justify-content: center; gap: 32px;
      font-size: 12px; opacity: 0.9; margin-top: 12px;
    }
    .govt-banner {
      background: #e8eaf6;
      padding: 10px 40px;
      font-size: 11px;
      color: #3949ab;
      text-align: center;
      border-bottom: 2px solid #c5cae9;
      font-weight: 600;
    }
    .section { padding: 24px 40px; border-bottom: 1px solid #eee; }
    .section:last-child { border-bottom: none; }
    .section-title {
      font-size: 13px;
      font-weight: 700;
      color: #1a237e;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 2px solid #e8eaf6;
    }
    .field-row {
      display: flex;
      padding: 8px 0;
      border-bottom: 1px solid #f5f5f5;
    }
    .field-row:last-child { border-bottom: none; }
    .field-label {
      flex: 0 0 220px;
      font-size: 13px;
      color: #666;
      font-weight: 500;
    }
    .field-value {
      flex: 1;
      font-size: 13px;
      font-weight: 600;
      color: #1a1a1a;
    }
    .severity-badge {
      display: inline-block;
      padding: 2px 12px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .severity-CRITICAL { background: #ffebee; color: #c62828; border: 1px solid #ef9a9a; }
    .severity-HIGH { background: #fff3e0; color: #e65100; border: 1px solid #ffcc02; }
    .severity-MEDIUM { background: #e3f2fd; color: #1565c0; border: 1px solid #90caf9; }
    .severity-LOW { background: #f1f8e9; color: #558b2f; border: 1px solid #c5e1a5; }
    .overdue-badge {
      display: inline-block; padding: 3px 14px; border-radius: 4px;
      background: #ffebee; color: #c62828; font-weight: 700; font-size: 12px;
      border: 1px solid #ef9a9a;
    }
    .description-text {
      font-size: 13px; line-height: 1.8; color: #333;
      background: #fafafa; padding: 16px; border-radius: 6px;
      border: 1px solid #eee;
    }
    .data-categories {
      display: flex; flex-wrap: wrap; gap: 6px;
    }
    .category-tag {
      display: inline-block; padding: 3px 10px; border-radius: 4px;
      background: #fff3e0; color: #e65100; font-size: 11px; font-weight: 600;
      border: 1px solid #ffe0b2;
    }
    .footer {
      background: #f5f5f5; padding: 20px 40px;
      font-size: 11px; color: #888; text-align: center;
      border-top: 2px solid #e8eaf6;
    }
    .print-btn {
      display: block; margin: 20px auto; padding: 12px 40px;
      background: #1a237e; color: #fff; border: none; border-radius: 6px;
      font-size: 14px; font-weight: 600; cursor: pointer;
      transition: background 0.2s;
    }
    .print-btn:hover { background: #283593; }
    .watermark {
      position: fixed; top: 50%; left: 50%;
      transform: translate(-50%, -50%) rotate(-30deg);
      font-size: 80px; font-weight: 900; color: rgba(0,0,0,0.03);
      pointer-events: none; z-index: 0;
      letter-spacing: 10px;
    }
    .signature-section {
      display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px;
    }
    .signature-block { text-align: center; width: 200px; }
    .signature-line { border-top: 1px solid #999; margin-bottom: 6px; }
    .signature-label { font-size: 11px; color: #666; }
  </style>
</head>
<body>
  <div class="watermark no-print">CONFIDENTIAL</div>

  <div class="report-container">
    <div class="report-header">
      <h1>CYBER SECURITY INCIDENT REPORT</h1>
      <div class="subtitle">As per CERT-In Directions dated 28th April 2022</div>
      <div class="subtitle">Indian Computer Emergency Response Team (CERT-In)</div>
      <div class="report-meta">
        <span>Report ID: ${reportId}</span>
        <span>Generated: ${formatDate(now.toISOString())}</span>
      </div>
    </div>

    <div class="govt-banner">
      MANDATORY REPORTING UNDER SECTION 70B OF THE INFORMATION TECHNOLOGY ACT, 2000 &mdash; 6-HOUR REPORTING REQUIREMENT
    </div>

    <!-- Section 1: Reporting Organization -->
    <div class="section">
      <div class="section-title">1. Reporting Organization</div>
      <div class="field-row">
        <div class="field-label">Organization Name</div>
        <div class="field-value">Kerala State Co-operative Bank (KSCB)</div>
      </div>
      <div class="field-row">
        <div class="field-label">Sector</div>
        <div class="field-value">Banking & Financial Services (Co-operative Sector)</div>
      </div>
      <div class="field-row">
        <div class="field-label">Registered Address</div>
        <div class="field-value">Head Office, Thiruvananthapuram, Kerala, India</div>
      </div>
      <div class="field-row">
        <div class="field-label">CISO / Nodal Officer</div>
        <div class="field-value">${incident.assignedTo ?? "Data Protection Officer"}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Contact Email</div>
        <div class="field-value">dpo@kscb.org</div>
      </div>
    </div>

    <!-- Section 2: Incident Classification -->
    <div class="section">
      <div class="section-title">2. Incident Classification</div>
      <div class="field-row">
        <div class="field-label">Incident ID</div>
        <div class="field-value">${incident.id.toUpperCase()}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Incident Title</div>
        <div class="field-value">${incident.title}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Severity Level</div>
        <div class="field-value">
          <span class="severity-badge severity-${incident.severity}">${incident.severity}</span>
        </div>
      </div>
      <div class="field-row">
        <div class="field-label">Current Status</div>
        <div class="field-value">${incident.status}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Incident Type / Source</div>
        <div class="field-value">${incident.sourceType}</div>
      </div>
    </div>

    <!-- Section 3: Timeline -->
    <div class="section">
      <div class="section-title">3. Timeline of Events</div>
      <div class="field-row">
        <div class="field-label">Date & Time of Detection</div>
        <div class="field-value">${formatDate(incident.detectedAt)}</div>
      </div>
      <div class="field-row">
        <div class="field-label">CERT-In Reporting Deadline</div>
        <div class="field-value">
          ${incident.certInDeadline ? formatDate(incident.certInDeadline) : "N/A"}
          ${isOverdue ? ' <span class="overdue-badge">OVERDUE</span>' : ""}
        </div>
      </div>
      <div class="field-row">
        <div class="field-label">Date of This Report</div>
        <div class="field-value">${formatDate(now.toISOString())}</div>
      </div>
      <div class="field-row">
        <div class="field-label">CERT-In Reported At</div>
        <div class="field-value">${incident.reportedCertInAt ? formatDate(incident.reportedCertInAt) : "Pending (this report)"}</div>
      </div>
    </div>

    <!-- Section 4: Impact Assessment -->
    <div class="section">
      <div class="section-title">4. Impact Assessment</div>
      <div class="field-row">
        <div class="field-label">Estimated Affected Data Principals</div>
        <div class="field-value">${incident.estimatedAffectedCount.toLocaleString("en-IN")}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Personal Data Categories Affected</div>
        <div class="field-value">
          <div class="data-categories">
            ${incident.dataCategoriesAffected.map((c) => `<span class="category-tag">${c}</span>`).join("")}
          </div>
        </div>
      </div>
      <div class="field-row">
        <div class="field-label">Systems / Assets Affected</div>
        <div class="field-value">${incident.sourceType} Systems</div>
      </div>
    </div>

    <!-- Section 5: Incident Description -->
    <div class="section">
      <div class="section-title">5. Detailed Description of Incident</div>
      <div class="description-text">${incident.description}</div>
    </div>

    <!-- Section 6: Root Cause & Remediation -->
    <div class="section">
      <div class="section-title">6. Root Cause Analysis & Remediation</div>
      <div class="field-row">
        <div class="field-label">Root Cause</div>
        <div class="field-value">${incident.rootCause ?? "Under investigation"}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Remediation Actions Taken</div>
        <div class="field-value">${incident.remediationNotes ?? "Remediation in progress"}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Investigation Lead</div>
        <div class="field-value">${incident.investigationLead ?? "Not yet assigned"}</div>
      </div>
    </div>

    <!-- Section 7: Compliance -->
    <div class="section">
      <div class="section-title">7. Compliance & Regulatory Information</div>
      <div class="field-row">
        <div class="field-label">Applicable Regulation</div>
        <div class="field-value">CERT-In Directions 2022, IT Act 2000 (Section 70B), DPDP Act 2023</div>
      </div>
      <div class="field-row">
        <div class="field-label">DPB Notification Status</div>
        <div class="field-value">${incident.reportedDpbAt ? "Reported on " + formatDateShort(incident.reportedDpbAt) : "Pending"}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Data Principal Notification</div>
        <div class="field-value">${incident.status === "RESOLVED" || incident.status === "CLOSED" ? "Completed" : "Pending resolution"}</div>
      </div>
    </div>

    <!-- Signatures -->
    <div class="section">
      <div class="section-title">8. Authorization</div>
      <div class="signature-section">
        <div class="signature-block">
          <div class="signature-line">&nbsp;</div>
          <div class="signature-label">Prepared By</div>
          <div style="font-size:12px;font-weight:600;margin-top:4px">${incident.assignedTo ?? "DPO"}</div>
        </div>
        <div class="signature-block">
          <div class="signature-line">&nbsp;</div>
          <div class="signature-label">Reviewed By</div>
          <div style="font-size:12px;font-weight:600;margin-top:4px">CISO</div>
        </div>
        <div class="signature-block">
          <div class="signature-line">&nbsp;</div>
          <div class="signature-label">Approved By</div>
          <div style="font-size:12px;font-weight:600;margin-top:4px">Managing Director</div>
        </div>
      </div>
    </div>

    <div class="footer">
      <p>This report is generated by DPCMS (Data Protection Consent Management System) for Kerala State Co-operative Bank.</p>
      <p>CONFIDENTIAL &mdash; This document contains sensitive incident information. Handle in accordance with organization's data classification policy.</p>
      <p style="margin-top:8px;">Report generated on ${formatDate(now.toISOString())}</p>
    </div>
  </div>

  <button class="print-btn no-print" onclick="window.print()">Print / Save as PDF</button>
</body>
</html>`;
}

/* ---------- DPB Report ---------- */

export function generateDpbReportHTML(incident: BreachIncident): string {
  const now = new Date();
  const reportId = `DPB-${incident.id.toUpperCase()}-${now.getFullYear()}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DPB Breach Notification - ${reportId}</title>
  <style>
    @media print {
      body { margin: 0; }
      .no-print { display: none !important; }
      @page { margin: 20mm; size: A4; }
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      color: #1a1a1a; line-height: 1.6; background: #f5f5f5; padding: 20px;
    }
    .report-container {
      max-width: 800px; margin: 0 auto; background: #fff;
      border: 1px solid #ddd; box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }
    .report-header {
      background: linear-gradient(135deg, #1b5e20, #2e7d32);
      color: #fff; padding: 32px 40px; text-align: center;
    }
    .report-header h1 { font-size: 22px; font-weight: 700; margin-bottom: 4px; letter-spacing: 1px; }
    .report-header .subtitle { font-size: 13px; opacity: 0.85; margin-bottom: 16px; }
    .report-header .report-meta {
      display: flex; justify-content: center; gap: 32px;
      font-size: 12px; opacity: 0.9; margin-top: 12px;
    }
    .dpdp-banner {
      background: #e8f5e9; padding: 10px 40px;
      font-size: 11px; color: #2e7d32; text-align: center;
      border-bottom: 2px solid #c8e6c9; font-weight: 600;
    }
    .section { padding: 24px 40px; border-bottom: 1px solid #eee; }
    .section:last-child { border-bottom: none; }
    .section-title {
      font-size: 13px; font-weight: 700; color: #1b5e20;
      text-transform: uppercase; letter-spacing: 1.5px;
      margin-bottom: 16px; padding-bottom: 8px;
      border-bottom: 2px solid #e8f5e9;
    }
    .field-row { display: flex; padding: 8px 0; border-bottom: 1px solid #f5f5f5; }
    .field-row:last-child { border-bottom: none; }
    .field-label { flex: 0 0 220px; font-size: 13px; color: #666; font-weight: 500; }
    .field-value { flex: 1; font-size: 13px; font-weight: 600; color: #1a1a1a; }
    .severity-badge {
      display: inline-block; padding: 2px 12px; border-radius: 4px;
      font-size: 12px; font-weight: 700;
    }
    .severity-CRITICAL { background: #ffebee; color: #c62828; border: 1px solid #ef9a9a; }
    .severity-HIGH { background: #fff3e0; color: #e65100; border: 1px solid #ffcc02; }
    .severity-MEDIUM { background: #e3f2fd; color: #1565c0; border: 1px solid #90caf9; }
    .severity-LOW { background: #f1f8e9; color: #558b2f; border: 1px solid #c5e1a5; }
    .description-text {
      font-size: 13px; line-height: 1.8; color: #333;
      background: #fafafa; padding: 16px; border-radius: 6px; border: 1px solid #eee;
    }
    .data-categories { display: flex; flex-wrap: wrap; gap: 6px; }
    .category-tag {
      display: inline-block; padding: 3px 10px; border-radius: 4px;
      background: #e8f5e9; color: #2e7d32; font-size: 11px; font-weight: 600;
      border: 1px solid #c8e6c9;
    }
    .footer {
      background: #f5f5f5; padding: 20px 40px;
      font-size: 11px; color: #888; text-align: center;
      border-top: 2px solid #e8f5e9;
    }
    .print-btn {
      display: block; margin: 20px auto; padding: 12px 40px;
      background: #1b5e20; color: #fff; border: none; border-radius: 6px;
      font-size: 14px; font-weight: 600; cursor: pointer;
    }
    .print-btn:hover { background: #2e7d32; }
    .signature-section { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px; }
    .signature-block { text-align: center; width: 200px; }
    .signature-line { border-top: 1px solid #999; margin-bottom: 6px; }
    .signature-label { font-size: 11px; color: #666; }
  </style>
</head>
<body>
  <div class="report-container">
    <div class="report-header">
      <h1>DATA BREACH NOTIFICATION</h1>
      <div class="subtitle">To the Data Protection Board of India</div>
      <div class="subtitle">Under Section 8(6) of the Digital Personal Data Protection Act, 2023</div>
      <div class="report-meta">
        <span>Report ID: ${reportId}</span>
        <span>Generated: ${formatDate(now.toISOString())}</span>
      </div>
    </div>

    <div class="dpdp-banner">
      MANDATORY BREACH NOTIFICATION UNDER DPDP ACT 2023 &mdash; SECTION 8(6): NOTIFICATION TO DATA PROTECTION BOARD
    </div>

    <!-- Section 1: Data Fiduciary Details -->
    <div class="section">
      <div class="section-title">1. Data Fiduciary Details</div>
      <div class="field-row">
        <div class="field-label">Name of Data Fiduciary</div>
        <div class="field-value">Kerala State Co-operative Bank (KSCB)</div>
      </div>
      <div class="field-row">
        <div class="field-label">Registration / License No.</div>
        <div class="field-value">RBI Co-operative Bank License</div>
      </div>
      <div class="field-row">
        <div class="field-label">Address</div>
        <div class="field-value">Head Office, Thiruvananthapuram, Kerala, India</div>
      </div>
      <div class="field-row">
        <div class="field-label">Data Protection Officer</div>
        <div class="field-value">${incident.assignedTo ?? "Chief Data Protection Officer"}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Contact</div>
        <div class="field-value">dpo@kscb.org</div>
      </div>
    </div>

    <!-- Section 2: Nature of Breach -->
    <div class="section">
      <div class="section-title">2. Nature of the Personal Data Breach</div>
      <div class="field-row">
        <div class="field-label">Incident Reference</div>
        <div class="field-value">${incident.id.toUpperCase()}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Title</div>
        <div class="field-value">${incident.title}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Severity</div>
        <div class="field-value"><span class="severity-badge severity-${incident.severity}">${incident.severity}</span></div>
      </div>
      <div class="field-row">
        <div class="field-label">Breach Type</div>
        <div class="field-value">${incident.sourceType}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Date of Breach Detection</div>
        <div class="field-value">${formatDate(incident.detectedAt)}</div>
      </div>
    </div>

    <!-- Section 3: Data Principals Affected -->
    <div class="section">
      <div class="section-title">3. Affected Data Principals</div>
      <div class="field-row">
        <div class="field-label">Estimated Number Affected</div>
        <div class="field-value">${incident.estimatedAffectedCount.toLocaleString("en-IN")} Data Principals</div>
      </div>
      <div class="field-row">
        <div class="field-label">Categories of Personal Data</div>
        <div class="field-value">
          <div class="data-categories">
            ${incident.dataCategoriesAffected.map((c) => `<span class="category-tag">${c}</span>`).join("")}
          </div>
        </div>
      </div>
      <div class="field-row">
        <div class="field-label">Includes Sensitive Data</div>
        <div class="field-value">${incident.dataCategoriesAffected.some((c) => c.toLowerCase().includes("aadhaar") || c.toLowerCase().includes("pan") || c.toLowerCase().includes("account") || c.toLowerCase().includes("financial")) ? "Yes" : "To be determined"}</div>
      </div>
    </div>

    <!-- Section 4: Description -->
    <div class="section">
      <div class="section-title">4. Description of the Breach</div>
      <div class="description-text">${incident.description}</div>
    </div>

    <!-- Section 5: Consequences & Mitigation -->
    <div class="section">
      <div class="section-title">5. Likely Consequences & Mitigation Measures</div>
      <div class="field-row">
        <div class="field-label">Root Cause</div>
        <div class="field-value">${incident.rootCause ?? "Under investigation"}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Measures Taken</div>
        <div class="field-value">${incident.remediationNotes ?? "Remediation measures in progress"}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Data Principal Notification</div>
        <div class="field-value">${incident.status === "RESOLVED" || incident.status === "CLOSED" ? "Affected data principals have been notified" : "Will be notified upon completion of investigation"}</div>
      </div>
    </div>

    <!-- Section 6: CERT-In Reporting -->
    <div class="section">
      <div class="section-title">6. CERT-In Notification Status</div>
      <div class="field-row">
        <div class="field-label">CERT-In Reported</div>
        <div class="field-value">${incident.reportedCertInAt ? "Yes - " + formatDate(incident.reportedCertInAt) : "Pending"}</div>
      </div>
    </div>

    <!-- Signatures -->
    <div class="section">
      <div class="section-title">7. Declaration & Authorization</div>
      <p style="font-size:12px;color:#444;margin-bottom:20px;line-height:1.7">
        I hereby declare that the information provided in this breach notification is true and correct to the best of my knowledge.
        This notification is made in compliance with Section 8(6) of the Digital Personal Data Protection Act, 2023.
      </p>
      <div class="signature-section">
        <div class="signature-block">
          <div class="signature-line">&nbsp;</div>
          <div class="signature-label">Data Protection Officer</div>
        </div>
        <div class="signature-block">
          <div class="signature-line">&nbsp;</div>
          <div class="signature-label">Managing Director</div>
        </div>
      </div>
    </div>

    <div class="footer">
      <p>This notification is filed under the Digital Personal Data Protection Act, 2023 (DPDP Act)</p>
      <p>CONFIDENTIAL &mdash; For submission to the Data Protection Board of India only.</p>
      <p style="margin-top:8px;">Generated by DPCMS on ${formatDate(now.toISOString())}</p>
    </div>
  </div>

  <button class="print-btn no-print" onclick="window.print()">Print / Save as PDF</button>
</body>
</html>`;
}

/* ---------- Download Trigger ---------- */

export function downloadReport(
  incident: BreachIncident,
  type: "CERT_IN" | "DPB",
): void {
  const html =
    type === "CERT_IN"
      ? generateCertInReportHTML(incident)
      : generateDpbReportHTML(incident);

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  // Open in new tab so user can Print → Save as PDF
  const win = window.open(url, "_blank");
  if (!win) {
    // Fallback: download as file
    const a = document.createElement("a");
    a.href = url;
    a.download =
      type === "CERT_IN"
        ? `CERTIN_Report_${incident.id}.html`
        : `DPB_Report_${incident.id}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Clean up object URL after a delay
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
