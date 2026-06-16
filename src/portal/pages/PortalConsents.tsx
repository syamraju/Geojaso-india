import { useCallback, useEffect, useState } from "react";
import { Download, History, XCircle } from "lucide-react";
import { portalApi, type PortalConsent, type PortalConsentVersion } from "@/api/portal-api";
import { Card, EmptyState, Loading, PortalPageHeader, StatusBadge, fmtDate, fmtDateTime, downloadJson } from "../portal-ui";
import { PORTAL_COLOR } from "../PortalLayout";

export function PortalConsents() {
  const [consents, setConsents] = useState<readonly PortalConsent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [historyFor, setHistoryFor] = useState<{ consent: PortalConsent; versions: PortalConsentVersion[] } | null>(null);
  const [withdrawFor, setWithdrawFor] = useState<PortalConsent | null>(null);
  const [reason, setReason] = useState("");

  const refresh = useCallback(() => {
    setLoading(true);
    portalApi.consents().then((res) => { if (res.success && res.data) setConsents(res.data); setLoading(false); });
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const doWithdraw = async () => {
    if (!withdrawFor) return;
    setBusy(withdrawFor.id);
    const res = await portalApi.withdrawConsent(withdrawFor.id, reason || "Withdrawn by data principal");
    setBusy(null);
    setWithdrawFor(null);
    setReason("");
    if (res.success) refresh();
    else alert(res.error ?? "Could not withdraw");
  };

  const downloadReceipt = async (c: PortalConsent) => {
    setBusy(c.id);
    const res = await portalApi.consentReceipt(c.id);
    setBusy(null);
    if (res.success && res.data) downloadJson(`consent-receipt-${c.purposeCode}.json`, res.data);
    else alert(res.error ?? "Could not download receipt");
  };

  const openHistory = async (c: PortalConsent) => {
    setBusy(c.id);
    const res = await portalApi.consentHistory(c.id);
    setBusy(null);
    if (res.success && res.data) setHistoryFor({ consent: c, versions: res.data });
  };

  if (loading) return <Loading />;

  return (
    <div>
      <PortalPageHeader title="My Consents" description="Every consent you have given, with full control to withdraw or download a receipt." />

      {consents.length === 0 ? (
        <EmptyState message="You have no recorded consents yet." />
      ) : (
        <div className="space-y-3">
          {consents.map((c) => (
            <Card key={c.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold text-zinc-900">{c.purposeName}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="mt-1 text-[12px] text-zinc-500">
                    Granted {fmtDate(c.grantedAt)} · via {c.channel} · v{c.version}
                    {c.expiresAt && c.status === "ACTIVE" && <> · expires {fmtDate(c.expiresAt)}</>}
                    {c.withdrawnAt && <> · withdrawn {fmtDate(c.withdrawnAt)}</>}
                  </div>
                  {c.artefactHash && (
                    <div className="mt-1 truncate font-mono text-[10px] text-zinc-400" title={c.artefactHash}>{c.artefactHash}</div>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button type="button" onClick={() => openHistory(c)} disabled={busy === c.id}
                    className="flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 hover:bg-zinc-50">
                    <History className="h-3.5 w-3.5" /> History
                  </button>
                  <button type="button" onClick={() => downloadReceipt(c)} disabled={busy === c.id}
                    className="flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 hover:bg-zinc-50">
                    <Download className="h-3.5 w-3.5" /> Receipt
                  </button>
                  {c.status === "ACTIVE" && (
                    <button type="button" onClick={() => { setWithdrawFor(c); setReason(""); }} disabled={busy === c.id}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-white" style={{ backgroundColor: "#dc2626" }}>
                      <XCircle className="h-3.5 w-3.5" /> Withdraw
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Withdraw modal */}
      {withdrawFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setWithdrawFor(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[16px] font-semibold text-zinc-900">Withdraw consent</h2>
            <p className="mt-1 text-[13px] text-zinc-500">You are withdrawing consent for <strong>{withdrawFor.purposeName}</strong>. We will stop processing your data for this purpose.</p>
            <label className="mt-4 mb-1 block text-[12px] font-medium text-zinc-600">Reason (optional)</label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50" />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setWithdrawFor(null)} className="rounded-lg border border-zinc-200 px-3.5 py-2 text-[13px] hover:bg-zinc-50">Cancel</button>
              <button type="button" onClick={doWithdraw} disabled={busy === withdrawFor.id} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white disabled:opacity-50" style={{ backgroundColor: "#dc2626" }}>
                {busy === withdrawFor.id ? "Withdrawing…" : "Confirm Withdrawal"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History modal */}
      {historyFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setHistoryFor(null)}>
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[16px] font-semibold text-zinc-900">Consent history</h2>
            <p className="mt-1 text-[13px] text-zinc-500">{historyFor.consent.purposeName}</p>
            <div className="mt-4 space-y-3">
              {historyFor.versions.map((v) => (
                <div key={v.version} className="rounded-lg border border-zinc-100 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-zinc-800">Version {v.version}</span>
                    <StatusBadge status={v.status} />
                  </div>
                  <div className="mt-1 text-[12px] text-zinc-500">{fmtDateTime(v.createdAt)} · by {v.changedBy}</div>
                  {v.changeReason && <div className="mt-1 text-[12px] text-zinc-600">{v.changeReason}</div>}
                  {v.artefactHash && <div className="mt-1 truncate font-mono text-[10px] text-zinc-400">{v.artefactHash}</div>}
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setHistoryFor(null)} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white" style={{ backgroundColor: PORTAL_COLOR }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
