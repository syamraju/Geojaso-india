import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ModalPortal } from "@/components/ModalPortal";
import { purposeApi } from "@/api/consent-api";
import type { ConsentPurpose, LegalBasis, CreatePurposeRequest, UpdatePurposeRequest } from "@/types/consent";
import { X, Check, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const LEGAL_BASIS_OPTIONS: readonly LegalBasis[] = [
  "CONSENT",
  "LEGITIMATE_INTEREST",
  "CONTRACT",
  "LEGAL_OBLIGATION",
  "VITAL_INTEREST",
  "PUBLIC_TASK",
];

const DATA_CATEGORY_OPTIONS: readonly string[] = [
  "Personal Identity",
  "Financial",
  "Contact",
  "Demographic",
  "Behavioral",
  "Transaction",
  "Location",
  "Communication",
  "Biometric",
  "Health",
];

interface PurposeFormModalProps {
  readonly purpose: ConsentPurpose | null;
  readonly purposes: readonly ConsentPurpose[];
  readonly onClose: (saved: boolean) => void;
}

export function PurposeFormModal({ purpose, purposes, onClose }: PurposeFormModalProps) {
  const isEditing = purpose !== null;

  const [code, setCode] = useState(purpose?.code ?? "");
  const [name, setName] = useState(purpose?.name ?? "");
  const [description, setDescription] = useState(purpose?.description ?? "");
  const [detailedDescription, setDetailedDescription] = useState(purpose?.detailedDescription ?? "");
  const [legalBasis, setLegalBasis] = useState<LegalBasis>(purpose?.legalBasis ?? "CONSENT");
  const [dataCategories, setDataCategories] = useState<readonly string[]>(purpose?.dataCategories ?? []);
  const [retentionPeriodDays, setRetentionPeriodDays] = useState(purpose?.retentionPeriodDays ?? 365);
  const [parentPurposeId, setParentPurposeId] = useState(purpose?.parentPurposeId ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCategory = useCallback((cat: string) => {
    setDataCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  }, []);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      setError(null);

      if (!code.trim() || !name.trim()) {
        setError("Code and Name are required.");
        return;
      }

      setSaving(true);

      try {
        if (isEditing) {
          const data: UpdatePurposeRequest = {
            name,
            description,
            detailedDescription,
            legalBasis,
            dataCategories,
            retentionPeriodDays,
          };
          const result = await purposeApi.updatePurpose(purpose.id, data);
          if (!result.success) {
            setError(result.error ?? "Failed to update purpose.");
            setSaving(false);
            return;
          }
        } else {
          const data: CreatePurposeRequest = {
            code,
            name,
            description,
            detailedDescription,
            legalBasis,
            dataCategories,
            retentionPeriodDays,
            parentPurposeId: parentPurposeId || undefined,
          };
          const result = await purposeApi.createPurpose(data);
          if (!result.success) {
            setError(result.error ?? "Failed to create purpose.");
            setSaving(false);
            return;
          }
        }
        onClose(true);
      } catch {
        setError("An unexpected error occurred.");
        setSaving(false);
      }
    },
    [code, name, description, detailedDescription, legalBasis, dataCategories, retentionPeriodDays, parentPurposeId, isEditing, purpose, onClose],
  );

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4" style={{ paddingTop: "5vh" }}>
      <div className="fixed inset-0" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} onClick={() => onClose(false)} />
      <div className="relative z-10 w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card shadow-2xl" style={{ maxHeight: "85vh" }}>
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-6 py-4">
          <h3 className="text-lg font-semibold text-foreground">
            {isEditing ? "Edit Purpose" : "Create Purpose"}
          </h3>
          <button
            onClick={() => onClose(false)}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* Code */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Code <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={isEditing}
              placeholder="e.g., MARKETING_COMM"
            />
          </div>

          {/* Name */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Name <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Marketing Communications"
            />
          </div>

          {/* Description */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Short Description
            </label>
            <textarea
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary shown alongside the purpose checkbox..."
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Shown as a summary next to the consent checkbox.
            </p>
          </div>

          {/* Detailed Description (DPDP Act compliance) */}
          <div>
            <div className="mb-1.5 flex items-center gap-2">
              <label className="block text-sm font-medium text-foreground">
                Detailed Purpose Description
              </label>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 uppercase tracking-wide">
                DPDP Required
              </span>
            </div>
            <textarea
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              rows={5}
              value={detailedDescription}
              onChange={(e) => setDetailedDescription(e.target.value)}
              placeholder={"Provide a clear, comprehensive explanation of this purpose as required under the DPDP Act.\n\nInclude:\n• What data is collected and why\n• How the data will be processed\n• Who will have access\n• How long data is retained\n• Rights of the data principal"}
            />
            <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5">
              <Info className="h-3.5 w-3.5 text-amber-600 mt-0.5 flex-shrink-0" />
              <p className="text-[11px] text-amber-700 leading-relaxed">
                Under the DPDP Act, each purpose must be clearly and individually communicated to the Data Principal. This detailed description will be expandable in privacy notices so users can fully understand each purpose before giving consent.
              </p>
            </div>
          </div>

          {/* Legal Basis */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Legal Basis
            </label>
            <select
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              value={legalBasis}
              onChange={(e) => setLegalBasis(e.target.value as LegalBasis)}
            >
              {LEGAL_BASIS_OPTIONS.map((lb) => (
                <option key={lb} value={lb}>
                  {lb.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>

          {/* Data Categories */}
          <div>
            <label className="mb-2 block text-sm font-medium text-foreground">
              Data Categories
            </label>
            <div className="flex flex-wrap gap-2">
              {DATA_CATEGORY_OPTIONS.map((cat) => {
                const selected = dataCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:border-foreground/20 hover:text-foreground",
                    )}
                    onClick={() => toggleCategory(cat)}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Retention */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Retention Period (days)
            </label>
            <input
              type="number"
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              value={retentionPeriodDays}
              onChange={(e) => setRetentionPeriodDays(Number(e.target.value))}
              min={1}
            />
          </div>

          {/* Parent Purpose */}
          {!isEditing && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Parent Purpose
              </label>
              <select
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                value={parentPurposeId}
                onChange={(e) => setParentPurposeId(e.target.value)}
              >
                <option value="">None (Top-level)</option>
                {purposes
                  .filter((p) => p.id !== purpose?.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} - {p.name}
                    </option>
                  ))}
              </select>
            </div>
          )}

        </form>

        {/* Sticky Actions */}
        <div className="sticky bottom-0 z-10 flex justify-end gap-3 border-t border-border bg-card px-6 py-4">
          <Button variant="outline" type="button" onClick={() => onClose(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="bg-primary hover:bg-primary/90"
          >
            {saving ? "Saving..." : isEditing ? "Update" : "Create"}
          </Button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
