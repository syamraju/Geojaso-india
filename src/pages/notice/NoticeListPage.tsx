import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { ModalPortal } from "@/components/ModalPortal";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { RecordDetailsCard, type RecordAction } from "@/components/ui/record-details-card";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { noticeApi, noticeTemplateApi } from "@/api/notice-api";
import type { PrivacyNotice } from "@/types/notice";
import {
  Plus,
  X,
  Clock,
  Link2,
  Check,
  BookmarkPlus,
  Pencil,
  CheckCircle2,
  History,
} from "lucide-react";

function formatDate(iso: string | null): string {
  if (!iso) return "\u2014";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function deriveStatus(notice: PrivacyNotice): string {
  if (notice.isActive && notice.publishedAt) return "PUBLISHED";
  if (notice.isActive) return "APPROVED";
  return "DRAFT";
}

function mapStatusToVariant(
  status: string,
): "active" | "published" | "draft" | "archived" | "approved" | "pending" | "inactive" {
  switch (status) {
    case "PUBLISHED":
      return "published";
    case "APPROVED":
      return "approved";
    case "PENDING_APPROVAL":
      return "pending";
    default:
      return "draft";
  }
}

export function NoticeListPage() {
  const navigate = useNavigate();
  const pagination = usePagination(0, 20);
  const [selectedNotice, setSelectedNotice] = useState<PrivacyNotice | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedTplId, setSavedTplId] = useState<string | null>(null);

  const handleCopyLink = useCallback((notice: PrivacyNotice) => {
    const link = `${window.location.origin}/consent/grant?noticeId=${notice.code}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopiedId(notice.code);
      setTimeout(() => setCopiedId(null), 2000);
    });
  }, []);

  const { data, loading, refetch } = useApi<PrivacyNotice[]>(
    () => noticeApi.getNotices(pagination.paginationParams),
    [pagination.page, pagination.size],
  );

  const notices = data ?? [];

  const handleApprove = useCallback(
    async (notice: PrivacyNotice) => {
      if (!confirm(`Approve notice "${notice.title}" (v${notice.version})?`)) return;
      await noticeApi.approveNotice(notice.id);
      refetch();
    },
    [refetch],
  );

  const handleSaveAsTemplate = useCallback(
    async (notice: PrivacyNotice) => {
      const result = await noticeTemplateApi.saveNoticeAsTemplate(notice.id);
      if (result.success) {
        setSavedTplId(notice.id);
        setTimeout(() => setSavedTplId(null), 2000);
      } else {
        alert(result.error ?? "Failed to save as template.");
      }
    },
    [],
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Privacy Notices"
        description="Manage privacy notices, versions, and approval workflows."
        actions={
          <Button
            className="gap-2 bg-primary hover:bg-primary/90"
            onClick={() => navigate("/notices/new")}
          >
            <Plus className="h-4 w-4" />
            Create Notice
          </Button>
        }
      />

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : notices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/[0.1] bg-white p-12 text-center">
          <p className="text-sm font-medium text-foreground/60">No privacy notices yet.</p>
          <p className="mt-1 text-xs text-muted-foreground">Create your first notice to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => {
            const statusText = deriveStatus(notice);
            const statusVariant = mapStatusToVariant(statusText);

            const actions: RecordAction[] = [
              {
                label: copiedId === notice.code ? "Copied!" : "Get Link",
                icon: copiedId === notice.code ? Check : Link2,
                variant: "ghost",
                onClick: () => handleCopyLink(notice),
                className: "text-primary",
              },
              {
                label: "Edit",
                icon: Pencil,
                variant: "ghost",
                onClick: () => navigate(`/notices/${notice.id}/edit`),
              },
              ...(notice.status === "PENDING_APPROVAL"
                ? [
                    {
                      label: "Approve",
                      icon: CheckCircle2,
                      variant: "ghost" as const,
                      onClick: () => handleApprove(notice),
                      className: "text-green-600 hover:bg-green-50",
                    },
                  ]
                : []),
              {
                label: "History",
                icon: History,
                variant: "ghost" as const,
                onClick: () => setSelectedNotice(notice),
              },
              {
                label: savedTplId === notice.id ? "Saved!" : "Template",
                icon: savedTplId === notice.id ? Check : BookmarkPlus,
                variant: "ghost" as const,
                onClick: () => handleSaveAsTemplate(notice),
              },
            ];

            const metadata = [
              { label: "Language", value: notice.language },
              { label: "Version", value: `v${notice.version}` },
              ...(notice.productType
                ? [{ label: "Product", value: notice.productType }]
                : []),
              { label: "Created", value: formatDate(notice.createdAt) },
            ];

            return (
              <RecordDetailsCard
                key={notice.id}
                title={notice.title}
                code={notice.code}
                status={statusVariant}
                statusLabel={statusText}
                recordId={`v${notice.version}`}
                metadata={metadata}
                actions={actions}
              />
            );
          })}
        </div>
      )}

      {/* Version History Drawer */}
      {selectedNotice && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0"
              style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
              onClick={() => setSelectedNotice(null)}
            />
            <div className="relative z-10 h-full w-full max-w-md overflow-y-auto border-l border-border bg-card shadow-2xl">
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-6 py-4">
                <h3 className="text-lg font-semibold text-foreground">Version History</h3>
                <button
                  onClick={() => setSelectedNotice(null)}
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-6">
                <p className="mb-5 text-sm text-muted-foreground">
                  Notice:{" "}
                  <span className="font-medium text-foreground">{selectedNotice.code}</span>{" "}
                  &mdash; {selectedNotice.title}
                </p>

                <div className="space-y-3">
                  <div className="flex items-start gap-3 rounded-lg border border-border p-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                      v{selectedNotice.version}
                    </div>
                    <div>
                      <StatusBadge status={selectedNotice.status} />
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        Created: {formatDate(selectedNotice.createdAt)}
                      </div>
                      {selectedNotice.approvedBy && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Approved by: {selectedNotice.approvedBy}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="text-center text-xs text-muted-foreground/60">
                    Full version history requires API integration.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
