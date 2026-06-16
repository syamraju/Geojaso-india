import { ResourceManager, Pill, riskTone, type ColumnConfig, type FieldConfig } from "@/components/ResourceManager";
import { vendorApi, type Vendor } from "@/api/governance-api";

const RISK = ["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((v) => ({ value: v, label: v }));

const columns: ColumnConfig<Vendor>[] = [
  { key: "name", label: "Vendor", render: (r) => <span className="font-medium text-foreground">{r.name}</span> },
  { key: "category", label: "Category" },
  { key: "dataShared", label: "Data Shared", render: (r) => r.dataShared.join(", ") || "—" },
  { key: "processingLocation", label: "Location" },
  { key: "dpaSigned", label: "DPA", render: (r) => r.dpaSigned ? <Pill value="Signed" tone="green" /> : <Pill value="Missing" tone="red" /> },
  { key: "riskLevel", label: "Risk", render: (r) => <Pill value={`${r.riskLevel} (${r.riskScore})`} tone={riskTone(r.riskLevel)} /> },
];

const fields: FieldConfig[] = [
  { key: "name", label: "Vendor Name", type: "text", required: true },
  { key: "category", label: "Category", type: "text", placeholder: "e.g. Cloud Hosting, Credit Bureau" },
  { key: "contactEmail", label: "Contact Email", type: "text" },
  { key: "dataShared", label: "Data Shared", type: "tags", help: "Comma-separated categories" },
  { key: "processingLocation", label: "Processing Location", type: "text", placeholder: "India" },
  { key: "dpaSigned", label: "DPA Signed", type: "checkbox", help: "Data Processing Agreement in place" },
  { key: "riskLevel", label: "Risk Level", type: "select", options: RISK },
  { key: "riskScore", label: "Risk Score (0-100)", type: "number" },
  { key: "notes", label: "Notes", type: "textarea" },
];

export function VendorsPage() {
  return (
    <ResourceManager<Vendor>
      title="Vendor Risk Management"
      description="Track third-party processors, data-sharing, DPA status and risk posture (RFP §6 Vendor Risk Management)."
      columns={columns}
      fields={fields}
      load={() => vendorApi.list()}
      create={(d) => vendorApi.create(d)}
      update={(id, d) => vendorApi.update(id, d)}
      remove={(id) => vendorApi.remove(id)}
      createPermission="VENDOR:CREATE"
      newLabel="+ New Vendor"
    />
  );
}
