import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ModalPortal } from "@/components/ModalPortal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useApi, useMutation } from "@/hooks/useApi";
import { consentApi } from "@/api/consent-api";
import type { ConsentRecord, ConsentVersion } from "@/types/consent";

function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ConsentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [withdrawalReason, setWithdrawalReason] = useState("");
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);

  const downloadReceipt = useCallback(async () => {
    if (!id) return;
    setDownloadingReceipt(true);
    const res = await consentApi.getReceipt(id);
    setDownloadingReceipt(false);
    if (res.success && res.data) {
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `consent-receipt-${id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } else {
      window.alert(res.error ?? "Could not download the consent artefact.");
    }
  }, [id]);

  const { data: consent, loading, error, refetch } = useApi<ConsentRecord>(
    () => consentApi.getConsent(id!),
    [id],
  );

  const { data: history, loading: historyLoading } = useApi<readonly ConsentVersion[]>(
    () => consentApi.getConsentHistory(id!),
    [id],
  );

  const { mutate: doWithdraw, loading: withdrawing } = useMutation(
    (reason: string) => consentApi.withdrawConsent(id!, reason),
  );

  const handleWithdraw = useCallback(async () => {
    if (!withdrawalReason.trim()) return;
    const result = await doWithdraw(withdrawalReason);
    if (result.success) {
      setShowWithdrawDialog(false);
      setWithdrawalReason("");
      refetch();
    }
  }, [withdrawalReason, doWithdraw, refetch]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading consent details..." />
      </div>
    );
  }

  if (error || !consent) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-red-700">{error ?? "Consent record not found."}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/consent/list")}>
          Back to List
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Consent: ${consent.purposeName}`}
        description={`Record ID: ${consent.id}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate("/consent/list")}>
              Back
            </Button>
            {consent.status === "ACTIVE" && (
              <Button
                variant="destructive"
                onClick={() => setShowWithdrawDialog(true)}
              >
                Withdraw Consent
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Consent Metadata */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Consent Information
          </h3>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Status</dt>
              <dd><StatusBadge status={consent.status} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Model</dt>
              <dd className="text-sm font-medium text-foreground">{consent.consentModel.replace(/_/g, " ")}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Granted At</dt>
              <dd className="text-sm text-foreground">{formatDateTime(consent.grantedAt)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Expires At</dt>
              <dd className="text-sm text-foreground">{formatDateTime(consent.expiresAt)}</dd>
            </div>
            {consent.withdrawnAt && (
              <div className="flex justify-between">
                <dt className="text-sm text-foreground/50">Withdrawn At</dt>
                <dd className="text-sm text-foreground">{formatDateTime(consent.withdrawnAt)}</dd>
              </div>
            )}
            {consent.withdrawalReason && (
              <div className="flex justify-between">
                <dt className="text-sm text-foreground/50">Withdrawal Reason</dt>
                <dd className="text-sm text-foreground">{consent.withdrawalReason}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Version</dt>
              <dd className="text-sm text-foreground">{consent.version}</dd>
            </div>
          </dl>
        </div>

        {/* DP Information */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Data Principal
          </h3>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Name</dt>
              <dd className="text-sm font-medium text-foreground">{consent.dpName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">UCIC</dt>
              <dd className="text-sm text-foreground">{consent.dpUcicId}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">DP ID</dt>
              <dd className="text-sm text-foreground font-mono text-xs">{consent.dpId}</dd>
            </div>
          </dl>
        </div>

        {/* Purpose Information */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Purpose
          </h3>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Name</dt>
              <dd className="text-sm font-medium text-foreground">{consent.purposeName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Code</dt>
              <dd className="text-sm text-foreground font-mono">{consent.purposeCode}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Purpose ID</dt>
              <dd className="text-sm text-foreground font-mono text-xs">{consent.purposeId}</dd>
            </div>
          </dl>
        </div>

        {/* Granular Preferences */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Granular Preferences
          </h3>
          {consent.granularPreferences && Object.keys(consent.granularPreferences).length > 0 ? (
            <pre className="overflow-auto rounded-md bg-black/[0.02] p-3 text-xs text-foreground">
              {JSON.stringify(consent.granularPreferences, null, 2)}
            </pre>
          ) : (
            <p className="text-sm text-foreground/30">No granular preferences configured.</p>
          )}
        </div>

        {/* Artefact */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Consent Artefact
          </h3>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-foreground/50">Hash</dt>
              <dd className="mt-1 break-all font-mono text-xs text-foreground">
                {consent.artefactHash ?? "-"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-foreground/50">Signature Status</dt>
              <dd className="mt-1">
                {consent.signatureStatus ? (
                  <StatusBadge status={consent.signatureStatus} />
                ) : (
                  <span className="text-sm text-foreground/30">-</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-foreground/50">Download</dt>
              <dd className="mt-1">
                <Button variant="outline" size="sm" onClick={downloadReceipt} disabled={downloadingReceipt}>
                  {downloadingReceipt ? "Preparing…" : "Download Artefact"}
                </Button>
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Version History */}
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Version History</h2>
        {historyLoading ? (
          <LoadingSpinner size="sm" />
        ) : history && history.length > 0 ? (
          <div className="space-y-3">
            {history.map((version) => (
              <div
                key={version.id}
                className="flex items-start gap-4 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm"
              >
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-foreground/50">
                  v{version.version}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={version.status} />
                    <span className="text-xs text-foreground/30">
                      {formatDateTime(version.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-foreground/50">
                    Changed by: {version.changedBy}
                    {version.changeReason && <> &mdash; {version.changeReason}</>}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-foreground/30">No version history available.</p>
        )}
      </div>

      {/* Withdraw Confirmation */}
      {showWithdrawDialog && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4" style={{ paddingTop: "10vh" }}>
          <div
            className="fixed inset-0"
            style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
            onClick={() => setShowWithdrawDialog(false)}
          />
          <div className="relative z-10 w-full max-w-md overflow-y-auto rounded-lg bg-white p-6 shadow-xl" style={{ maxHeight: "85vh" }}>
            <h3 className="text-lg font-semibold text-foreground">Withdraw Consent</h3>
            <p className="mt-2 text-sm text-foreground/50">
              This action will withdraw the consent for &quot;{consent.purposeName}&quot;. Please provide a reason.
            </p>
            <textarea
              className="mt-4 w-full rounded-md border border-black/[0.08] p-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
              rows={3}
              placeholder="Reason for withdrawal..."
              value={withdrawalReason}
              onChange={(e) => setWithdrawalReason(e.target.value)}
            />
            <div className="mt-4 flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowWithdrawDialog(false);
                  setWithdrawalReason("");
                }}
                disabled={withdrawing}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleWithdraw}
                disabled={withdrawing || !withdrawalReason.trim()}
              >
                {withdrawing ? "Withdrawing..." : "Confirm Withdrawal"}
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      <ConfirmDialog
        open={false}
        title=""
        message=""
        onConfirm={() => {}}
        onCancel={() => {}}
      />
    </div>
  );
}
