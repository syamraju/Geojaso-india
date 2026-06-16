import { useState, useCallback } from "react";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { ModalPortal } from "@/components/ModalPortal";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { notificationApi } from "@/api/notification-api";
import { TemplateFormModal } from "./TemplateFormModal";
import type { PageResponse } from "@/types/api";
import type { NotificationTemplate } from "@/types/notification";

const columns: readonly ColumnDef<NotificationTemplate>[] = [
  {
    key: "eventType",
    header: "Event Type",
    render: (row) => (
      <span className="text-sm">{row.eventType.replace(/_/g, " ")}</span>
    ),
  },
  { key: "channel", header: "Channel" },
  { key: "language", header: "Language" },
  {
    key: "subject",
    header: "Subject",
    className: "max-w-xs truncate",
  },
  {
    key: "priority",
    header: "Priority",
    render: (row) => {
      const colors: Record<string, string> = {
        LOW: "bg-secondary text-foreground/50",
        MEDIUM: "bg-blue-100 text-blue-700",
        HIGH: "bg-yellow-100 text-yellow-700",
        CRITICAL: "bg-red-100 text-red-700",
      };
      return (
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[row.priority] ?? colors.LOW}`}>
          {row.priority}
        </span>
      );
    },
  },
  {
    key: "active",
    header: "Active",
    render: (row) => <StatusBadge status={row.active ? "ACTIVE" : "ARCHIVED"} />,
  },
];

export function TemplateListPage() {
  const pagination = usePagination(0, 20);
  const [showForm, setShowForm] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null);
  const [previewContent, setPreviewContent] = useState<string | null>(null);

  const { data, loading, refetch } = useApi<PageResponse<NotificationTemplate>>(
    () => notificationApi.getTemplates(pagination.paginationParams),
    [pagination.page, pagination.size],
  );

  const templates = data?.content ?? [];

  const handleCreate = useCallback(() => {
    setEditingTemplate(null);
    setShowForm(true);
  }, []);

  const handleEdit = useCallback((template: NotificationTemplate) => {
    setEditingTemplate(template);
    setShowForm(true);
  }, []);

  const handlePreview = useCallback(async (template: NotificationTemplate) => {
    const result = await notificationApi.previewTemplate(template.id, {
      dpName: "John Doe",
      purposeName: "Marketing Communications",
      bankName: "Kerala State Cooperative Bank",
    });
    if (result.success && result.data) {
      setPreviewContent(result.data);
    }
  }, []);

  const handleFormClose = useCallback(
    (saved: boolean) => {
      setShowForm(false);
      setEditingTemplate(null);
      if (saved) refetch();
    },
    [refetch],
  );

  const columnsWithActions: readonly ColumnDef<NotificationTemplate>[] = [
    ...columns,
    {
      key: "_actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleEdit(row); }}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handlePreview(row); }}>
            Preview
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Notification Templates"
        description="Manage notification templates for consent events and system notifications."
        actions={
          <Button className="bg-primary hover:bg-primary/85" onClick={handleCreate}>
            Create Template
          </Button>
        }
      />

      <DataTable
        columns={columnsWithActions}
        data={templates as unknown as Record<string, unknown>[]}
        loading={loading}
        emptyMessage="No notification templates configured."
        page={pagination.page}
        totalPages={data?.totalPages}
        totalElements={data?.totalElements}
        onPageChange={pagination.setPage}
      />

      {showForm && (
        <TemplateFormModal
          template={editingTemplate}
          onClose={handleFormClose}
        />
      )}

      {/* Preview Modal */}
      {previewContent !== null && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4" style={{ paddingTop: "5vh" }}>
          <div className="fixed inset-0" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} onClick={() => setPreviewContent(null)} />
          <div className="relative z-10 w-full max-w-lg overflow-y-auto rounded-lg bg-white p-6 shadow-xl" style={{ maxHeight: "85vh" }}>
            <h3 className="mb-4 text-lg font-semibold text-foreground">Template Preview</h3>
            <div className="rounded-md border border-black/[0.06] bg-black/[0.02] p-4">
              <pre className="whitespace-pre-wrap text-sm text-foreground">{previewContent}</pre>
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="outline" onClick={() => setPreviewContent(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
