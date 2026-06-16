import { ResourceManager, Pill, riskTone, type ColumnConfig, type FieldConfig } from "@/components/ResourceManager";
import { pbdApi, type PbdRequest } from "@/api/governance-api";

const STATUS = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "IMPLEMENTED"].map((v) => ({ value: v, label: v.replace(/_/g, " ") }));
const RISK = ["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((v) => ({ value: v, label: v }));

const columns: ColumnConfig<PbdRequest>[] = [
  { key: "title", label: "Change", render: (r) => <span className="font-medium text-foreground">{r.title}</span> },
  { key: "application", label: "Application" },
  { key: "requestedBy", label: "Requested By" },
  { key: "riskLevel", label: "Risk", render: (r) => <Pill value={r.riskLevel} tone={riskTone(r.riskLevel)} /> },
  { key: "status", label: "Status", render: (r) => <Pill value={r.status.replace(/_/g, " ")} tone={r.status === "APPROVED" || r.status === "IMPLEMENTED" ? "green" : r.status === "REJECTED" ? "red" : "amber"} /> },
];

const fields: FieldConfig[] = [
  { key: "title", label: "Change Title", type: "text", required: true },
  { key: "application", label: "Application / System", type: "text" },
  { key: "requestedBy", label: "Requested By", type: "text" },
  { key: "changeDescription", label: "Change Description", type: "textarea" },
  { key: "personalDataImpact", label: "Personal Data Impact", type: "textarea", help: "What personal data is affected and how" },
  { key: "riskLevel", label: "Risk Level", type: "select", options: RISK },
  { key: "status", label: "Status", type: "select", options: STATUS },
  { key: "privacyReview", label: "Privacy Review Notes", type: "textarea" },
  { key: "reviewedBy", label: "Reviewed By", type: "text" },
];

export function PbdPage() {
  return (
    <ResourceManager<PbdRequest>
      title="Privacy by Design Requests"
      description="Teams raise personal-data-impacting changes for the privacy team to evaluate, manage and monitor (RFP §10 Privacy by Design)."
      columns={columns}
      fields={fields}
      load={() => pbdApi.list()}
      create={(d) => pbdApi.create(d)}
      update={(id, d) => pbdApi.update(id, d)}
      remove={(id) => pbdApi.remove(id)}
      createPermission="PBD:CREATE"
      newLabel="+ Raise PbD Request"
    />
  );
}
