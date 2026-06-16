import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ModalPortal } from "@/components/ModalPortal";
import { notificationApi } from "@/api/notification-api";
import type {
  NotificationTemplate,
  NotificationChannel,
  NotificationEventType,
  NotificationPriority,
  CreateTemplateRequest,
  UpdateTemplateRequest,
} from "@/types/notification";
import { X } from "lucide-react";

const EVENT_TYPE_OPTIONS: readonly NotificationEventType[] = [
  "CONSENT_GRANTED",
  "CONSENT_WITHDRAWN",
  "CONSENT_EXPIRED",
  "CONSENT_RENEWAL",
  "RIGHTS_REQUEST_RECEIVED",
  "RIGHTS_REQUEST_COMPLETED",
  "GRIEVANCE_RECEIVED",
  "GRIEVANCE_RESOLVED",
  "BREACH_NOTIFICATION",
  "NOTICE_PUBLISHED",
  "NOTICE_UPDATED",
];

const CHANNEL_OPTIONS: readonly NotificationChannel[] = ["EMAIL", "SMS", "PUSH", "IN_APP", "WHATSAPP"];

const PRIORITY_OPTIONS: readonly NotificationPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

const LANGUAGE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ml", label: "Malayalam" },
  { value: "hi", label: "Hindi" },
  { value: "ta", label: "Tamil" },
  { value: "kn", label: "Kannada" },
];

interface TemplateFormModalProps {
  readonly template: NotificationTemplate | null;
  readonly onClose: (saved: boolean) => void;
}

export function TemplateFormModal({ template, onClose }: TemplateFormModalProps) {
  const isEditing = template !== null;

  const [eventType, setEventType] = useState<NotificationEventType>(template?.eventType ?? "CONSENT_GRANTED");
  const [channel, setChannel] = useState<NotificationChannel>(template?.channel ?? "EMAIL");
  const [language, setLanguage] = useState(template?.language ?? "en");
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const [priority, setPriority] = useState<NotificationPriority>(template?.priority ?? "MEDIUM");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);

  // Live preview with sample data
  useEffect(() => {
    const sampleData: Record<string, string> = {
      "{dpName}": "John Doe",
      "{purposeName}": "Marketing Communications",
      "{bankName}": "Kerala State Cooperative Bank",
      "{date}": new Date().toLocaleDateString("en-IN"),
    };

    let rendered = body;
    for (const [key, value] of Object.entries(sampleData)) {
      rendered = rendered.replaceAll(key, value);
    }
    setPreviewHtml(rendered);
  }, [body]);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      setError(null);

      if (!subject.trim() || !body.trim()) {
        setError("Subject and Body are required.");
        return;
      }

      setSaving(true);

      try {
        if (isEditing) {
          const data: UpdateTemplateRequest = { subject, body, priority };
          const result = await notificationApi.updateTemplate(template.id, data);
          if (!result.success) {
            setError(result.error ?? "Failed to update template.");
            setSaving(false);
            return;
          }
        } else {
          const data: CreateTemplateRequest = {
            eventType,
            channel,
            language,
            subject,
            body,
            priority,
          };
          const result = await notificationApi.createTemplate(data);
          if (!result.success) {
            setError(result.error ?? "Failed to create template.");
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
    [eventType, channel, language, subject, body, priority, isEditing, template, onClose],
  );

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4" style={{ paddingTop: "5vh" }}>
      <div className="fixed inset-0" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} onClick={() => onClose(false)} />
      <div className="relative z-10 w-full max-w-4xl overflow-y-auto rounded-xl border border-border bg-card shadow-2xl" style={{ maxHeight: "85vh" }}>
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-6 py-4">
          <h3 className="text-lg font-semibold text-foreground">
            {isEditing ? "Edit Template" : "Create Template"}
          </h3>
          <button
            onClick={() => onClose(false)}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>
        )}

        <div className="flex gap-4 p-6">
        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Event Type</label>
                <select
                  className="w-full rounded-md border border-black/[0.08] px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:bg-secondary"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as NotificationEventType)}
                  disabled={isEditing}
                >
                  {EVENT_TYPE_OPTIONS.map((et) => (
                    <option key={et} value={et}>{et.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Channel</label>
                <select
                  className="w-full rounded-md border border-black/[0.08] px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:bg-secondary"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as NotificationChannel)}
                  disabled={isEditing}
                >
                  {CHANNEL_OPTIONS.map((ch) => (
                    <option key={ch} value={ch}>{ch}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Language</label>
                <select
                  className="w-full rounded-md border border-black/[0.08] px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:bg-secondary"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  disabled={isEditing}
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Priority</label>
                <select
                  className="w-full rounded-md border border-black/[0.08] px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as NotificationPriority)}
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Subject</label>
              <input
                type="text"
                className="w-full rounded-md border border-black/[0.08] px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Consent {eventType} Notification"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Body
                <span className="ml-2 text-xs font-normal text-foreground/30">
                  Supports ICU MessageFormat: {"{dpName}"}, {"{purposeName}"}, {"{bankName}"}, {"{date}"}
                </span>
              </label>
              <textarea
                className="w-full rounded-md border border-black/[0.08] px-3 py-2 font-mono text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Dear {dpName},&#10;&#10;Your consent for {purposeName} has been..."
              />
            </div>

        </form>

        {/* Live Preview */}
        <div className="w-80 flex-shrink-0 border-l border-black/[0.06] pl-4">
          <h4 className="text-sm font-semibold text-foreground">Live Preview</h4>
          <p className="mb-3 text-xs text-foreground/30">With sample data</p>
          <div className="rounded-md border border-black/[0.06] bg-black/[0.02] p-3">
            {subject && (
              <p className="mb-2 text-sm font-medium text-foreground">{subject}</p>
            )}
            <pre className="whitespace-pre-wrap text-xs text-foreground/50">
              {previewHtml || "Start typing to see preview..."}
            </pre>
          </div>
        </div>
        </div>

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
