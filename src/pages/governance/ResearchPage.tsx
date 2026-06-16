import { ResourceManager, Pill, type ColumnConfig, type FieldConfig } from "@/components/ResourceManager";
import { researchApi, type ResearchDoc } from "@/api/governance-api";
import { resolveApiUrl } from "@/api/client";

const CATEGORY = ["INDIA", "INTERNATIONAL", "INDUSTRY", "GUIDANCE"].map((v) => ({ value: v, label: v }));

const columns: ColumnConfig<ResearchDoc>[] = [
  { key: "title", label: "Document", render: (r) => (
    <div>
      <div className="font-medium text-foreground">{r.title}</div>
      <div className="mt-0.5 text-[12px] text-foreground/50">{r.summary}</div>
    </div>
  ) },
  { key: "jurisdiction", label: "Jurisdiction" },
  { key: "category", label: "Category", render: (r) => <Pill value={r.category} tone={r.category === "INDIA" ? "blue" : "gray"} /> },
  { key: "effectiveDate", label: "Effective", render: (r) => r.effectiveDate ?? "—" },
  { key: "fileUrl", label: "File", render: (r) => r.fileUrl
    ? <a href={resolveApiUrl(r.fileUrl)} target="_blank" rel="noreferrer" className="text-orange-600 hover:underline">{r.fileName ?? "Download"}</a>
    : "—" },
  { key: "sourceUrl", label: "Source", render: (r) => r.sourceUrl ? <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-orange-600 hover:underline">Open</a> : "—" },
];

const fields: FieldConfig[] = [
  { key: "title", label: "Title", type: "text", required: true },
  { key: "category", label: "Category", type: "select", options: CATEGORY },
  { key: "jurisdiction", label: "Jurisdiction", type: "text", placeholder: "India / EU / …" },
  { key: "summary", label: "Summary", type: "textarea" },
  { key: "content", label: "Key Provisions / Notes", type: "textarea" },
  {
    key: "fileUrl",
    label: "Attach Document (PDF, Word, Excel, image)",
    type: "file",
    accept: ".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.rtf,.png,.jpg,.jpeg",
    fileMeta: { nameKey: "fileName", sizeKey: "fileSize", typeKey: "fileType" },
    help: "Upload the source legal document (max 25 MB).",
  },
  { key: "sourceUrl", label: "Source URL", type: "text" },
  { key: "tags", label: "Tags", type: "tags" },
  { key: "effectiveDate", label: "Effective Date", type: "text", placeholder: "YYYY-MM-DD" },
];

export function ResearchPage() {
  return (
    <ResourceManager<ResearchDoc>
      title="Research Repository — Data Protection Laws"
      description="Searchable library of Indian and international data-protection laws and guidance (RFP §16 Research Repository)."
      columns={columns}
      fields={fields}
      load={() => researchApi.list()}
      create={(d) => researchApi.create(d)}
      update={(id, d) => researchApi.update(id, d)}
      remove={(id) => researchApi.remove(id)}
      createPermission="RESEARCH:CREATE"
      newLabel="+ Add Document"
      upload={(file) => researchApi.upload(file)}
    />
  );
}
