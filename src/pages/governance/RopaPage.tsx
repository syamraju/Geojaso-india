import { ResourceManager, Pill, type ColumnConfig, type FieldConfig } from "@/components/ResourceManager";
import { ropaApi, type RopaRecord } from "@/api/governance-api";

const LEGAL_BASIS = ["CONSENT", "CONTRACT", "LEGAL_OBLIGATION", "LEGITIMATE_INTEREST", "VITAL_INTEREST", "PUBLIC_TASK"].map((v) => ({ value: v, label: v.replace(/_/g, " ") }));

const columns: ColumnConfig<RopaRecord>[] = [
  { key: "name", label: "Activity", render: (r) => <span className="font-medium text-foreground">{r.name}</span> },
  { key: "department", label: "Department" },
  { key: "legalBasis", label: "Legal Basis", render: (r) => <Pill value={r.legalBasis.replace(/_/g, " ")} tone="blue" /> },
  { key: "dataCategories", label: "Data Categories", render: (r) => r.dataCategories.join(", ") || "—" },
  { key: "systemOfRecord", label: "System of Record" },
  { key: "retentionPeriod", label: "Retention" },
  { key: "dpoReviewed", label: "DPO Reviewed", render: (r) => r.dpoReviewed ? <Pill value="Reviewed" tone="green" /> : <Pill value="Pending" tone="amber" /> },
];

const fields: FieldConfig[] = [
  { key: "name", label: "Processing Activity", type: "text", required: true, placeholder: "e.g. Account Opening (KYC)" },
  { key: "department", label: "Department / Owner", type: "text", placeholder: "e.g. Retail Banking" },
  { key: "purpose", label: "Purpose of Processing", type: "textarea" },
  { key: "legalBasis", label: "Legal Basis", type: "select", options: LEGAL_BASIS, required: true },
  { key: "dataCategories", label: "Data Categories", type: "tags", help: "Comma-separated, e.g. Aadhaar Number, PAN Card" },
  { key: "dataSubjects", label: "Data Subjects", type: "tags", help: "e.g. Customers, Employees" },
  { key: "recipients", label: "Recipients / Processors", type: "tags", help: "e.g. UIDAI, Credit Bureaus" },
  { key: "systemOfRecord", label: "System of Record", type: "text", placeholder: "e.g. Finacle CBS" },
  { key: "retentionPeriod", label: "Retention Period", type: "text", placeholder: "e.g. 10 years after closure" },
  { key: "securityMeasures", label: "Security Measures", type: "textarea" },
  { key: "crossBorderTransfer", label: "Cross-border Transfer", type: "checkbox", help: "Data transferred outside India" },
  { key: "dpoReviewed", label: "DPO Reviewed", type: "checkbox", help: "Reviewed by Data Protection Officer" },
];

export function RopaPage() {
  return (
    <ResourceManager<RopaRecord>
      title="Records of Processing Activities (RoPA)"
      description="Maintain the inventory of personal-data processing activities, legal bases, recipients and retention — DPDP accountability evidence."
      columns={columns}
      fields={fields}
      load={() => ropaApi.list()}
      create={(d) => ropaApi.create(d)}
      update={(id, d) => ropaApi.update(id, d)}
      remove={(id) => ropaApi.remove(id)}
      createPermission="RoPA:CREATE"
      newLabel="+ New Activity"
    />
  );
}
