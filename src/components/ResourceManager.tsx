import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "./PageHeader";
import { ModalPortal } from "./ModalPortal";
import { useAuth } from "@/auth/AuthProvider";
import { resolveApiUrl } from "@/api/client";
import type { ApiResponse, PageResponse } from "@/types/api";

/** Metadata returned by a successful file upload. */
export interface UploadResult {
  readonly fileUrl: string;
  readonly fileName: string;
  readonly fileSize: number;
  readonly fileType: string;
}

export interface FieldConfig {
  readonly key: string;
  readonly label: string;
  readonly type: "text" | "textarea" | "number" | "select" | "checkbox" | "tags" | "file";
  readonly options?: readonly { value: string; label: string }[];
  readonly required?: boolean;
  readonly placeholder?: string;
  readonly help?: string;
  /** For `file` fields: accept attribute and companion keys that store the file metadata. */
  readonly accept?: string;
  readonly fileMeta?: { readonly nameKey?: string; readonly sizeKey?: string; readonly typeKey?: string };
}

/** Human-readable file size. */
function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export interface ColumnConfig<T> {
  readonly key: string;
  readonly label: string;
  readonly render?: (row: T) => React.ReactNode;
}

interface ResourceManagerProps<T extends { id: string }> {
  readonly title: string;
  readonly description?: string;
  readonly columns: readonly ColumnConfig<T>[];
  readonly fields: readonly FieldConfig[];
  readonly load: () => Promise<ApiResponse<PageResponse<T>>>;
  readonly create?: (data: Record<string, unknown>) => Promise<ApiResponse<T>>;
  readonly update?: (id: string, data: Record<string, unknown>) => Promise<ApiResponse<T>>;
  readonly remove?: (id: string) => Promise<ApiResponse<void>>;
  readonly createPermission?: string;
  readonly toForm?: (row: T) => Record<string, unknown>;
  readonly newLabel?: string;
  /** Required when any field has type `file`; uploads the picked file and returns its metadata. */
  readonly upload?: (file: File) => Promise<ApiResponse<UploadResult>>;
}

type FormState = Record<string, unknown>;

function emptyForm(fields: readonly FieldConfig[]): FormState {
  const f: FormState = {};
  for (const field of fields) {
    f[field.key] = field.type === "checkbox" ? false : field.type === "tags" ? "" : field.type === "number" ? 0 : "";
  }
  return f;
}

export function ResourceManager<T extends { id: string }>(props: ResourceManagerProps<T>) {
  const { title, description, columns, fields, load, create, update, remove, createPermission, toForm, newLabel, upload } = props;
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState<readonly T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(fields));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const refresh = useCallback(() => {
    setLoading(true);
    load()
      .then((res) => {
        if (res.success && res.data) setRows(res.data.content);
        else setError(res.error ?? "Failed to load");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [load]);

  useEffect(() => { refresh(); }, [refresh]);

  const canCreate = !createPermission || hasPermission(createPermission);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm(fields));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (row: T) => {
    setEditing(row);
    const base = toForm ? toForm(row) : (row as unknown as Record<string, unknown>);
    const f: FormState = {};
    for (const field of fields) {
      const v = base[field.key];
      f[field.key] = field.type === "tags" && Array.isArray(v) ? v.join(", ") : v ?? (field.type === "checkbox" ? false : "");
      // Carry the stored file metadata (name/size/type) so the attachment renders in edit mode.
      if (field.type === "file" && field.fileMeta) {
        const { nameKey, sizeKey, typeKey } = field.fileMeta;
        if (nameKey) f[nameKey] = base[nameKey] ?? "";
        if (sizeKey) f[sizeKey] = base[sizeKey] ?? 0;
        if (typeKey) f[typeKey] = base[typeKey] ?? "";
      }
    }
    setForm(f);
    setFormError(null);
    setModalOpen(true);
  };

  const buildPayload = (): Record<string, unknown> => {
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const v = form[field.key];
      if (field.type === "tags") payload[field.key] = String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      else if (field.type === "number") payload[field.key] = Number(v) || 0;
      else if (field.type === "checkbox") payload[field.key] = !!v;
      else if (field.type === "file") {
        payload[field.key] = v ? String(v) : null;
        const meta = field.fileMeta;
        if (meta?.nameKey) payload[meta.nameKey] = form[meta.nameKey] ? String(form[meta.nameKey]) : null;
        if (meta?.sizeKey) payload[meta.sizeKey] = form[meta.sizeKey] ? Number(form[meta.sizeKey]) : null;
        if (meta?.typeKey) payload[meta.typeKey] = form[meta.typeKey] ? String(form[meta.typeKey]) : null;
      }
      else payload[field.key] = v;
    }
    return payload;
  };

  const save = async () => {
    setSaving(true);
    setFormError(null);
    const payload = buildPayload();
    const res = editing && update ? await update(editing.id, payload) : create ? await create(payload) : null;
    setSaving(false);
    if (!res) return;
    if (res.success) {
      setModalOpen(false);
      refresh();
    } else {
      setFormError(res.error ?? "Save failed");
    }
  };

  const onPickFile = async (field: FieldConfig, file: File | undefined) => {
    if (!file || !upload) return;
    setUploadingKey(field.key);
    setFormError(null);
    const res = await upload(file);
    setUploadingKey(null);
    if (res.success && res.data) {
      const meta = field.fileMeta ?? {};
      const data = res.data;
      setForm((prev) => ({
        ...prev,
        [field.key]: data.fileUrl,
        ...(meta.nameKey ? { [meta.nameKey]: data.fileName } : {}),
        ...(meta.sizeKey ? { [meta.sizeKey]: data.fileSize } : {}),
        ...(meta.typeKey ? { [meta.typeKey]: data.fileType } : {}),
      }));
    } else {
      setFormError(res.error ?? "Upload failed.");
    }
    const input = fileInputs.current[field.key];
    if (input) input.value = "";
  };

  const clearFile = (field: FieldConfig) => {
    const meta = field.fileMeta ?? {};
    setForm((prev) => ({
      ...prev,
      [field.key]: "",
      ...(meta.nameKey ? { [meta.nameKey]: "" } : {}),
      ...(meta.sizeKey ? { [meta.sizeKey]: 0 } : {}),
      ...(meta.typeKey ? { [meta.typeKey]: "" } : {}),
    }));
  };

  const onDelete = async (row: T) => {
    if (!remove) return;
    if (!confirm(`Delete this record? This cannot be undone.`)) return;
    const res = await remove(row.id);
    if (res.success) refresh();
    else alert(res.error ?? "Delete failed");
  };

  const filtered = query
    ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase()))
    : rows;

  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          canCreate && create ? (
            <button type="button" onClick={openNew} className="rounded-lg bg-orange-500 px-3.5 h-9 text-[13px] font-medium text-white hover:bg-orange-600">
              {newLabel ?? "+ New"}
            </button>
          ) : null
        }
      />

      <div className="mb-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search…"
          className="w-full max-w-sm rounded-lg border border-black/10 px-3 h-9 text-[13px] outline-none focus:ring-2 focus:ring-orange-200"
        />
      </div>

      {loading ? (
        <div className="rounded-lg border bg-white p-8 text-center text-foreground/50">Loading…</div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">{error}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center text-foreground/50">No records yet.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[0.06] bg-white shadow-sm">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-black/[0.06] bg-black/[0.015] text-[11px] uppercase tracking-wide text-foreground/50">
                {columns.map((c) => (
                  <th key={c.key} className="px-4 py-2.5 font-medium">{c.label}</th>
                ))}
                {(update || remove) && <th className="px-4 py-2.5 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className="border-b border-black/[0.04] last:border-0 hover:bg-black/[0.015]">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3 align-top text-foreground/80">
                      {c.render ? c.render(row) : String((row as unknown as Record<string, unknown>)[c.key] ?? "—")}
                    </td>
                  ))}
                  {(update || remove) && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {update && (
                        <button type="button" onClick={() => openEdit(row)} className="mr-2 text-[12px] font-medium text-orange-600 hover:underline">Edit</button>
                      )}
                      {remove && (
                        <button type="button" onClick={() => onDelete(row)} className="text-[12px] font-medium text-red-600 hover:underline">Delete</button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setModalOpen(false)}>
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-4 text-[16px] font-semibold">{editing ? "Edit" : "New"} — {title}</h2>
            <div className="space-y-3">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-[12px] font-medium text-foreground/70">
                    {field.label}{field.required && <span className="text-red-500"> *</span>}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      rows={3}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border border-black/10 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-orange-200"
                    />
                  ) : field.type === "select" ? (
                    <select
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      className="w-full rounded-lg border border-black/10 px-3 h-9 text-[13px] outline-none focus:ring-2 focus:ring-orange-200"
                    >
                      <option value="">Select…</option>
                      {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : field.type === "checkbox" ? (
                    <label className="flex items-center gap-2 text-[13px]">
                      <input type="checkbox" checked={!!form[field.key]} onChange={(e) => setForm({ ...form, [field.key]: e.target.checked })} />
                      <span className="text-foreground/70">{field.help ?? "Yes"}</span>
                    </label>
                  ) : field.type === "file" ? (
                    <div>
                      <input
                        ref={(el) => { fileInputs.current[field.key] = el; }}
                        type="file"
                        accept={field.accept}
                        disabled={uploadingKey === field.key}
                        onChange={(e) => onPickFile(field, e.target.files?.[0])}
                        className="block w-full text-[12px] text-foreground/70 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-1.5 file:text-[12px] file:font-medium file:text-orange-700 hover:file:bg-orange-100"
                      />
                      {uploadingKey === field.key && <p className="mt-1.5 text-[12px] text-foreground/50">Uploading…</p>}
                      {!!form[field.key] && uploadingKey !== field.key && (
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-black/10 bg-black/[0.02] px-3 py-2">
                          <a
                            href={resolveApiUrl(String(form[field.key]))}
                            target="_blank"
                            rel="noreferrer"
                            className="truncate text-[12px] font-medium text-orange-600 hover:underline"
                          >
                            {field.fileMeta?.nameKey && form[field.fileMeta.nameKey] ? String(form[field.fileMeta.nameKey]) : "View attached file"}
                          </a>
                          <div className="flex shrink-0 items-center gap-2">
                            {field.fileMeta?.sizeKey && Number(form[field.fileMeta.sizeKey]) > 0 && (
                              <span className="text-[11px] text-foreground/40">{formatBytes(Number(form[field.fileMeta.sizeKey]))}</span>
                            )}
                            <button type="button" onClick={() => clearFile(field)} className="text-[11px] font-medium text-red-600 hover:underline">Remove</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <input
                      type={field.type === "number" ? "number" : "text"}
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border border-black/10 px-3 h-9 text-[13px] outline-none focus:ring-2 focus:ring-orange-200"
                    />
                  )}
                  {field.help && field.type !== "checkbox" && <p className="mt-1 text-[11px] text-foreground/40">{field.help}</p>}
                </div>
              ))}
            </div>
            {formError && <p className="mt-3 text-[12px] text-red-600">{formError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-black/10 px-3.5 h-9 text-[13px] hover:bg-black/[0.04]">Cancel</button>
              <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-orange-500 px-3.5 h-9 text-[13px] font-medium text-white hover:bg-orange-600 disabled:opacity-50">
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}

/** Small colored pill for status/risk values. */
export function Pill({ value, tone }: { value: string; tone?: "green" | "red" | "amber" | "blue" | "gray" }) {
  const tones: Record<string, string> = {
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-blue-50 text-blue-700",
    gray: "bg-black/[0.05] text-foreground/60",
  };
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${tones[tone ?? "gray"]}`}>{value}</span>;
}

export function riskTone(level: string): "green" | "amber" | "red" | "gray" {
  if (level === "CRITICAL" || level === "HIGH") return "red";
  if (level === "MEDIUM") return "amber";
  if (level === "LOW") return "green";
  return "gray";
}
