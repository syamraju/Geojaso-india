import { useState, useCallback, useMemo } from "react";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { RecordDetailsCard, type RecordAction } from "@/components/ui/record-details-card";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { purposeApi } from "@/api/consent-api";
import { PurposeFormModal } from "./PurposeFormModal";
import type { PageResponse } from "@/types/api";
import type { ConsentPurpose } from "@/types/consent";
import { Plus, LayoutList, GitBranch, LayoutGrid, Pencil, XCircle, Scale, Database, Clock } from "lucide-react";

function PurposeTree({
  purposes,
  depth = 0,
}: {
  readonly purposes: readonly ConsentPurpose[];
  readonly depth?: number;
}) {
  return (
    <div className={depth > 0 ? "ml-6 border-l-2 border-border pl-4" : ""}>
      {purposes.map((purpose) => (
        <div key={purpose.id} className="py-2.5">
          <div className="flex items-center gap-2.5">
            <code className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
              {purpose.code}
            </code>
            <span className="text-sm font-semibold text-foreground">{purpose.name}</span>
            <StatusBadge status={purpose.active ? "ACTIVE" : "ARCHIVED"} />
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {purpose.description}
          </p>
          {purpose.children.length > 0 && (
            <PurposeTree purposes={purpose.children} depth={depth + 1} />
          )}
        </div>
      ))}
    </div>
  );
}

export function PurposeListPage() {
  const pagination = usePagination(0, 50);
  const [showForm, setShowForm] = useState(false);
  const [editingPurpose, setEditingPurpose] = useState<ConsentPurpose | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "tree">("cards");

  const { data, loading, refetch } = useApi<PageResponse<ConsentPurpose>>(
    () => purposeApi.getPurposes(pagination.paginationParams),
    [pagination.page, pagination.size],
  );

  const purposes = data?.content ?? [];

  const handleCreate = useCallback(() => {
    setEditingPurpose(null);
    setShowForm(true);
  }, []);

  const handleEdit = useCallback((purpose: ConsentPurpose) => {
    setEditingPurpose(purpose);
    setShowForm(true);
  }, []);

  const handleDeactivate = useCallback(
    async (purpose: ConsentPurpose) => {
      if (!confirm(`Are you sure you want to deactivate purpose "${purpose.name}"?`)) return;
      await purposeApi.deactivatePurpose(purpose.id);
      refetch();
    },
    [refetch],
  );

  const handleFormClose = useCallback(
    (saved: boolean) => {
      setShowForm(false);
      setEditingPurpose(null);
      if (saved) refetch();
    },
    [refetch],
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Consent Purposes"
        description="Manage consent purposes and their configuration."
        actions={
          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex overflow-hidden rounded-lg border border-border">
              <button
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "cards"
                    ? "bg-foreground text-background"
                    : "bg-card text-muted-foreground hover:text-foreground"
                }`}
                onClick={() => setViewMode("cards")}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "tree"
                    ? "bg-foreground text-background"
                    : "bg-card text-muted-foreground hover:text-foreground"
                }`}
                onClick={() => setViewMode("tree")}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Tree
              </button>
            </div>
            <Button
              className="gap-2 bg-primary hover:bg-primary/90"
              onClick={handleCreate}
            >
              <Plus className="h-4 w-4" />
              Create Purpose
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : viewMode === "cards" ? (
        purposes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-black/[0.1] bg-white p-12 text-center">
            <p className="text-sm font-medium text-foreground/60">No purposes configured yet.</p>
            <p className="mt-1 text-xs text-muted-foreground">Create your first consent purpose to get started.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {purposes.map((purpose) => {
              const actions: RecordAction[] = [
                {
                  label: "Edit",
                  icon: Pencil,
                  variant: "ghost",
                  onClick: () => handleEdit(purpose),
                },
                ...(purpose.active
                  ? [
                      {
                        label: "Deactivate",
                        icon: XCircle,
                        variant: "ghost" as const,
                        onClick: () => handleDeactivate(purpose),
                        className: "text-red-500 hover:bg-red-50 hover:text-red-600",
                      },
                    ]
                  : []),
              ];

              const metadata = [
                {
                  label: "Legal Basis",
                  value: purpose.legalBasis.replace(/_/g, " "),
                },
                {
                  label: "Retention",
                  value: `${purpose.retentionPeriodDays} days`,
                },
                ...(purpose.dataCategories.length > 0
                  ? [
                      {
                        label: "Categories",
                        value: (
                          <div className="flex flex-wrap gap-1">
                            {purpose.dataCategories.slice(0, 4).map((cat) => (
                              <span
                                key={cat}
                                className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                              >
                                {cat}
                              </span>
                            ))}
                            {purpose.dataCategories.length > 4 && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground/60">
                                +{purpose.dataCategories.length - 4}
                              </span>
                            )}
                          </div>
                        ),
                      },
                    ]
                  : []),
              ];

              return (
                <RecordDetailsCard
                  key={purpose.id}
                  title={purpose.name}
                  subtitle={purpose.description}
                  code={purpose.code}
                  status={purpose.active ? "active" : "archived"}
                  statusLabel={purpose.active ? "Active" : "Archived"}
                  metadata={metadata}
                  actions={actions}
                />
              );
            })}
          </div>
        )
      ) : (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          {purposes.length > 0 ? (
            <PurposeTree purposes={purposes.filter((p) => !p.parentPurposeId)} />
          ) : (
            <p className="text-sm text-muted-foreground">No purposes configured yet.</p>
          )}
        </div>
      )}

      {showForm && (
        <PurposeFormModal
          purpose={editingPurpose}
          purposes={purposes}
          onClose={handleFormClose}
        />
      )}
    </div>
  );
}
