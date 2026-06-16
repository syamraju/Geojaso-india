import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { RecordDetailsCard, type RecordAction } from "@/components/ui/record-details-card";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useApi } from "@/hooks/useApi";
import { noticeTemplateApi } from "@/api/notice-api";
import type { PrivacyNotice } from "@/types/notice";
import { FilePlus, Copy, Pencil, Trash2, CheckCircle2, ExternalLink } from "lucide-react";

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function NoticeTemplateListPage() {
  const navigate = useNavigate();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data, loading, refetch } = useApi<PrivacyNotice[]>(
    () => noticeTemplateApi.getTemplates(),
    [],
  );

  const handleUseTemplate = useCallback(
    (templateId: string) => {
      navigate(`/notices/new?fromTemplate=${templateId}`);
    },
    [navigate],
  );

  const handleEdit = useCallback(
    (templateId: string) => {
      navigate(`/notices/templates/${templateId}/edit`);
    },
    [navigate],
  );

  const handleDelete = useCallback(
    async (templateId: string) => {
      if (!confirm("Are you sure you want to delete this template?")) return;
      const result = await noticeTemplateApi.deleteTemplate(templateId);
      if (result.success) refetch();
    },
    [refetch],
  );

  const handleDuplicate = useCallback(
    async (template: PrivacyNotice) => {
      const dupCode = `${template.code}_COPY`;
      await noticeTemplateApi.createTemplate({
        code: dupCode,
        title: `${template.title} (Copy)`,
        content: template.content,
        language: template.language,
        productCode: template.productCode ?? undefined,
        journeyCode: template.journeyCode ?? undefined,
        brandingConfig: template.brandingConfig ? JSON.parse(template.brandingConfig) : undefined,
        purposeConfig: template.purposeConfig ?? undefined,
        coverImageUrl: template.coverImageUrl ?? undefined,
      });
      setCopiedId(template.id);
      setTimeout(() => setCopiedId(null), 2000);
      refetch();
    },
    [refetch],
  );

  const templates = data ?? [];

  return (
    <div>
      <PageHeader
        title="Notice Templates"
        description="Reusable templates for creating privacy notices quickly."
        actions={
          <Button onClick={() => navigate("/notices/templates/new")} className="bg-primary hover:bg-primary/85">
            <FilePlus className="mr-2 h-4 w-4" />
            Create Template
          </Button>
        }
      />

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : templates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/[0.1] bg-white p-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-100">
            <FilePlus className="h-8 w-8 text-zinc-400" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">No templates yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a template or save an existing notice as a template from the notice list.
          </p>
          <Button
            onClick={() => navigate("/notices/templates/new")}
            className="mt-4 bg-primary hover:bg-primary/85"
          >
            Create Your First Template
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {templates.map((tpl) => {
            const actions: RecordAction[] = [
              {
                label: "Use Template",
                icon: ExternalLink,
                variant: "default",
                onClick: () => handleUseTemplate(tpl.id),
              },
              {
                label: copiedId === tpl.id ? "Duplicated!" : "Duplicate",
                icon: copiedId === tpl.id ? CheckCircle2 : Copy,
                variant: "ghost",
                onClick: () => handleDuplicate(tpl),
                className: copiedId === tpl.id ? "text-green-600" : undefined,
              },
              {
                label: "Edit",
                icon: Pencil,
                variant: "ghost",
                onClick: () => handleEdit(tpl.id),
              },
              {
                label: "Delete",
                icon: Trash2,
                variant: "ghost",
                onClick: () => handleDelete(tpl.id),
                className: "text-red-500 hover:bg-red-50 hover:text-red-600",
              },
            ];

            const metadata = [
              { label: "Language", value: tpl.language.toUpperCase() },
              { label: "Created", value: formatDate(tpl.createdAt) },
              ...(tpl.updatedAt !== tpl.createdAt
                ? [{ label: "Updated", value: formatDate(tpl.updatedAt) }]
                : []),
            ];

            return (
              <RecordDetailsCard
                key={tpl.id}
                title={tpl.title}
                code={tpl.code}
                status="draft"
                statusLabel="Template"
                metadata={metadata}
                actions={actions}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
