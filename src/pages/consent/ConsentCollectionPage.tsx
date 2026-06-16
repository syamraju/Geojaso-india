import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import {
  OnboardingStages,
  type Stage,
} from "@/components/ui/onboarding-stages";
import { noticeApi } from "@/api/notice-api";
import type { PrivacyNotice, NoticePurposeConfig } from "@/types/notice";
import {
  Send,
  Link2,
  Copy,
  Check,
  FileText,
  Shield,
  ExternalLink,
  Plus,
  AlertCircle,
  Globe,
  Package,
  ClipboardCheck,
  ScrollText,
  Settings2,
  Share2,
  UserCheck,
  BarChart3,
} from "lucide-react";

const DP_PORTAL_URL = window.location.origin;

/* ======================== Helpers ======================================== */

function parsePurposeCount(purposeConfig: string | null): number {
  if (!purposeConfig) return 0;
  try {
    const parsed = JSON.parse(purposeConfig) as NoticePurposeConfig[];
    return parsed.length;
  } catch {
    return 0;
  }
}

/* ======================== Notice Card ==================================== */

function NoticeShareCard({
  notice,
  isSelected,
  isCopied,
  onSelect,
  onCopy,
  onPreview,
  onEdit,
  consentLink,
}: {
  readonly notice: PrivacyNotice;
  readonly isSelected: boolean;
  readonly isCopied: boolean;
  readonly onSelect: () => void;
  readonly onCopy: () => void;
  readonly onPreview: () => void;
  readonly onEdit: () => void;
  readonly consentLink: string;
}) {
  const purposeCount = parsePurposeCount(notice.purposeConfig ?? null);

  return (
    <div
      className={`overflow-hidden rounded-xl border bg-card shadow-sm transition-all ${
        isSelected
          ? "border-primary/40 ring-1 ring-primary/20"
          : "border-border hover:border-border/80 hover:shadow-md"
      }`}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-foreground">
                {notice.title}
              </h3>
              <code className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {notice.code}
              </code>
              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                v{notice.version}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5" />
                {purposeCount} purpose{purposeCount !== 1 ? "s" : ""} linked
              </span>
              <span className="flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" />
                {notice.language?.toUpperCase()}
              </span>
              {notice.productType && (
                <span className="flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5" />
                  {notice.productType}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={onEdit}
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant={isSelected ? "default" : "outline"}
              className={isSelected ? "bg-primary hover:bg-primary/90" : ""}
              onClick={onSelect}
            >
              <Link2 className="mr-1.5 h-3.5 w-3.5" />
              Get Link
            </Button>
          </div>
        </div>

        {purposeCount === 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <strong>No purposes linked.</strong> Edit this notice to link
              consent purposes before sharing.
            </span>
          </div>
        )}
      </div>

      {/* Expanded link section */}
      {isSelected && (
        <div className="border-t border-border bg-muted/30 px-5 py-4">
          <h4 className="text-sm font-semibold text-foreground">
            Consent Collection Link
          </h4>
          <p className="mt-1 text-xs text-muted-foreground">
            Share this link with data principals to collect their consent.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1 rounded-lg border border-border bg-card px-3 py-2.5 font-mono text-sm text-foreground select-all">
              {consentLink}
            </div>
            <Button
              size="sm"
              className={
                isCopied
                  ? "gap-1.5 bg-emerald-600 hover:bg-emerald-600"
                  : "gap-1.5 bg-primary hover:bg-primary/90"
              }
              onClick={onCopy}
            >
              {isCopied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={onPreview}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Preview
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ======================== Page ============================================ */

export function ConsentCollectionPage() {
  const navigate = useNavigate();
  const [notices, setNotices] = useState<readonly PrivacyNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNotice, setSelectedNotice] = useState<PrivacyNotice | null>(
    null,
  );
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  useEffect(() => {
    noticeApi
      .getNotices()
      .then((result) => {
        if (result.success && result.data) {
          const active = result.data.filter((n) => n.isActive);
          setNotices(active);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const getConsentLink = useCallback(
    (notice: PrivacyNotice): string =>
      `${DP_PORTAL_URL}/consent/grant?noticeId=${notice.code}`,
    [],
  );

  const handleCopyLink = useCallback(
    async (notice: PrivacyNotice) => {
      const link = getConsentLink(notice);
      try {
        await navigator.clipboard.writeText(link);
      } catch {
        const input = document.createElement("input");
        input.value = link;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopiedLink(notice.id);
      setTimeout(() => setCopiedLink(null), 2000);
    },
    [getConsentLink],
  );

  /* ======================== Stage computation ============================== */

  const hasNotices = notices.length > 0;

  const noticesWithPurposes = useMemo(
    () => notices.filter((n) => parsePurposeCount(n.purposeConfig ?? null) > 0),
    [notices],
  );
  const hasPurposesLinked = noticesWithPurposes.length > 0;
  const hasSharedLink = selectedNotice !== null;

  // Compute progress percentage
  const completedSteps = useMemo(() => {
    let count = 0;
    if (hasNotices) count += 1;
    if (hasPurposesLinked) count += 1;
    if (hasSharedLink) count += 1;
    return count;
  }, [hasNotices, hasPurposesLinked, hasSharedLink]);

  const totalSteps = 6;
  const percentage = Math.round((completedSteps / totalSteps) * 100);

  // Build dynamic stages
  const consentStages = useMemo((): readonly Stage[] => {
    const stage1AllDone = hasNotices && hasPurposesLinked;

    const stage1: Stage = {
      title: "STAGE 1 — SETUP",
      status: stage1AllDone ? "completed" : hasNotices ? "in-progress" : "todo",
      items: [
        {
          id: "create-notice",
          text: "Create a privacy notice with content",
          completed: hasNotices,
          icon: <ScrollText className="w-4 h-4" />,
        },
        {
          id: "link-purposes",
          text: "Link consent purposes to the notice",
          completed: hasPurposesLinked,
          icon: <Settings2 className="w-4 h-4" />,
        },
        {
          id: "configure-model",
          text: "Configure consent model (Opt-in / Opt-out)",
          completed: hasPurposesLinked,
          icon: <ClipboardCheck className="w-4 h-4" />,
        },
      ],
    };

    const stage2: Stage = {
      title: "STAGE 2 — SHARE & COLLECT",
      status: hasSharedLink ? "in-progress" : "todo",
      items: [
        {
          id: "generate-link",
          text: "Generate consent collection link",
          completed: hasSharedLink,
          icon: <Link2 className="w-4 h-4" />,
        },
        {
          id: "share-dp",
          text: "Share link with data principals",
          completed: false,
          icon: <Share2 className="w-4 h-4" />,
        },
        {
          id: "collect-response",
          text: "Data principals review & grant consent",
          completed: false,
          icon: <UserCheck className="w-4 h-4" />,
        },
      ],
    };

    return [stage1, stage2];
  }, [hasNotices, hasPurposesLinked, hasSharedLink]);

  /* ======================== Render ======================================== */

  if (loading) {
    return <LoadingSpinner message="Loading notices..." />;
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Consent Collection"
        description="Generate consent request links and manage consent collection for data principals."
        actions={
          <Button
            variant="outline"
            onClick={() => navigate("/notices/new")}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            Create Notice
          </Button>
        }
      />

      {/* Two-column layout: Stages tracker + Notice list */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Onboarding stages tracker */}
        <div className="lg:col-span-4">
          <div className="sticky top-6">
            <OnboardingStages
              title="CONSENT COLLECTION"
              percentage={percentage}
              buttonText={
                !hasNotices
                  ? "Create Privacy Notice"
                  : !hasPurposesLinked
                    ? "Link Consent Purposes"
                    : "Select a Notice Below"
              }
              buttonIcon={
                !hasNotices ? (
                  <Plus className="h-4 w-4" />
                ) : !hasPurposesLinked ? (
                  <Settings2 className="h-4 w-4" />
                ) : (
                  <Send className="h-4 w-4" />
                )
              }
              theme="blue"
              variant="default"
              rounded="xl"
              showPercentage={true}
              enableAnimations={true}
              animationDuration={1500}
              staggerDelay={0.12}
              stages={consentStages}
              onButtonClick={() => {
                if (!hasNotices) {
                  navigate("/notices/new");
                } else if (!hasPurposesLinked && notices[0]) {
                  navigate(`/notices/${notices[0].id}/edit`);
                } else {
                  // Scroll to notice list
                  document
                    .getElementById("notice-list")
                    ?.scrollIntoView({ behavior: "smooth" });
                }
              }}
              footer={
                <p className="text-center text-xs text-foreground/30">
                  {completedSteps} of {totalSteps} steps completed
                </p>
              }
            />
          </div>
        </div>

        {/* Right: Notice list */}
        <div className="lg:col-span-8" id="notice-list">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">
              Active Privacy Notices
            </h2>
            <span className="text-sm text-muted-foreground">
              {notices.length} notice{notices.length !== 1 ? "s" : ""}
            </span>
          </div>

          {notices.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-16 text-center shadow-sm">
              <FileText className="mx-auto h-12 w-12 text-muted-foreground/30" />
              <h3 className="mt-4 text-lg font-semibold text-foreground">
                No active privacy notices
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                Create a privacy notice and link consent purposes to start
                collecting consent.
              </p>
              <Button
                className="mt-5 gap-2 bg-primary hover:bg-primary/90"
                onClick={() => navigate("/notices/new")}
              >
                <Plus className="h-4 w-4" />
                Create Privacy Notice
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {notices.map((notice) => {
                const isSelected = selectedNotice?.id === notice.id;
                const isCopied = copiedLink === notice.id;
                const link = getConsentLink(notice);

                return (
                  <NoticeShareCard
                    key={notice.id}
                    notice={notice}
                    isSelected={isSelected}
                    isCopied={isCopied}
                    consentLink={link}
                    onSelect={() =>
                      setSelectedNotice(isSelected ? null : notice)
                    }
                    onCopy={() => handleCopyLink(notice)}
                    onPreview={() => window.open(link, "_blank")}
                    onEdit={() => navigate(`/notices/${notice.id}/edit`)}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
