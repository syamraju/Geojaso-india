import { ResourceManager, Pill, riskTone, type ColumnConfig, type FieldConfig } from "@/components/ResourceManager";
import { dataMapApi, type DataMapEntry } from "@/api/governance-api";

const SENSITIVITY = ["LOW", "MEDIUM", "HIGH"].map((v) => ({ value: v, label: v }));
const LEGAL_BASIS = ["CONSENT", "CONTRACT", "LEGAL_OBLIGATION", "LEGITIMATE_INTEREST"].map((v) => ({ value: v, label: v.replace(/_/g, " ") }));

const columns: ColumnConfig<DataMapEntry>[] = [
  { key: "systemName", label: "System", render: (r) => <span className="font-medium text-foreground">{r.systemName}</span> },
  { key: "dataElement", label: "Data Element" },
  { key: "dataCategory", label: "Category" },
  { key: "sensitivity", label: "Sensitivity", render: (r) => <Pill value={r.sensitivity} tone={riskTone(r.sensitivity)} /> },
  { key: "purpose", label: "Purpose" },
  { key: "legalBasis", label: "Legal Basis", render: (r) => <Pill value={r.legalBasis.replace(/_/g, " ")} tone="blue" /> },
  { key: "retentionPeriodDays", label: "Retention (days)" },
  { key: "discoveredBy", label: "Source", render: (r) => <Pill value={r.discoveredBy} tone={r.discoveredBy === "DISCOVERY" ? "amber" : "gray"} /> },
];

const fields: FieldConfig[] = [
  { key: "systemName", label: "System", type: "text", required: true, placeholder: "e.g. Finacle CBS" },
  { key: "dataElement", label: "Data Element", type: "text", required: true, placeholder: "e.g. Aadhaar Number" },
  { key: "dataCategory", label: "Data Category", type: "text" },
  { key: "sensitivity", label: "Sensitivity", type: "select", options: SENSITIVITY },
  { key: "purpose", label: "Purpose", type: "text" },
  { key: "legalBasis", label: "Legal Basis", type: "select", options: LEGAL_BASIS },
  { key: "retentionPeriodDays", label: "Retention (days)", type: "number" },
  { key: "systemOfRecord", label: "System of Record", type: "text" },
];

export function DataMapPage() {
  return (
    <ResourceManager<DataMapEntry>
      title="Data Mapping"
      description="Mapping of data elements to purpose, legal basis, retention and system of record (RFP §3 Data Mapping Automation). Auto-populated by Data Discovery scans."
      columns={columns}
      fields={fields}
      load={() => dataMapApi.list()}
      create={(d) => dataMapApi.create(d)}
      update={(id, d) => dataMapApi.update(id, d)}
      remove={(id) => dataMapApi.remove(id)}
      createPermission="DATAMAP:CREATE"
      newLabel="+ New Mapping"
    />
  );
}
