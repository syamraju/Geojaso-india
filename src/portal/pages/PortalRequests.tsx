import { useCallback, useEffect, useState } from "react";
import { portalApi, type PortalRight, type PortalRightAction } from "@/api/portal-api";
import { Card, EmptyState, Loading, PortalPageHeader, StatusBadge, fmtDate, fmtDateTime } from "../portal-ui";
import { PORTAL_COLOR } from "../PortalLayout";

const TYPES = [
  { value: "ACCESS", label: "Access my data", help: "Get a copy of the personal data held about you." },
  { value: "CORRECTION", label: "Correct my data", help: "Fix inaccurate or outdated information." },
  { value: "ERASURE", label: "Erase my data", help: "Delete your data where it is no longer needed." },
  { value: "PORTABILITY", label: "Port my data", help: "Receive your data in a portable format." },
  { value: "NOMINATION", label: "Nomination", help: "Matters relating to your nominee." },
];

export function PortalRequests() {
  const [rights, setRights] = useState<readonly PortalRight[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("ACCESS");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<{ req: PortalRight; actions: PortalRightAction[] } | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    portalApi.rights().then((res) => { if (res.success && res.data) setRights(res.data); setLoading(false); });
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const submit = async () => {
    setSaving(true); setErr(null);
    const res = await portalApi.raiseRight(type, description);
    setSaving(false);
    if (res.success) { setOpen(false); setDescription(""); refresh(); }
    else setErr(res.error ?? "Could not submit");
  };

  const viewTimeline = async (r: PortalRight) => {
    const res = await portalApi.rightActions(r.id);
    if (res.success && res.data) setTimeline({ req: r, actions: res.data });
  };

  if (loading) return <Loading />;

  return (
    <div>
      <PortalPageHeader
        title="My Data Rights Requests"
        description="Exercise your rights under the DPDP Act and track them through to closure."
        action={<button type="button" onClick={() => setOpen(true)} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white" style={{ backgroundColor: PORTAL_COLOR }}>+ Raise a Request</button>}
      />

      {rights.length === 0 ? (
        <EmptyState message="You haven't raised any requests yet." />
      ) : (
        <div className="space-y-3">
          {rights.map((r) => {
            const overdue = new Date(r.slaDeadline) < new Date() && !["COMPLETED", "REJECTED"].includes(r.status);
            return (
              <Card key={r.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-semibold text-zinc-900">{r.type.replace(/_/g, " ")}</span>
                      <StatusBadge status={r.status} />
                      <span className="text-[11px] text-zinc-400">{r.referenceId}</span>
                    </div>
                    {r.description && <p className="mt-1 text-[13px] text-zinc-600">{r.description}</p>}
                    <div className="mt-1 text-[12px] text-zinc-500">
                      Raised {fmtDate(r.createdAt)} · Due {fmtDate(r.slaDeadline)}
                      {overdue && <span className="ml-1 font-medium text-red-600">(overdue)</span>}
                    </div>
                  </div>
                  <button type="button" onClick={() => viewTimeline(r)} className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 hover:bg-zinc-50">View timeline</button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[16px] font-semibold text-zinc-900">Raise a data rights request</h2>
            <label className="mt-4 mb-1 block text-[12px] font-medium text-zinc-600">Request type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50">
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <p className="mt-1 text-[12px] text-zinc-400">{TYPES.find((t) => t.value === type)?.help}</p>
            <label className="mt-3 mb-1 block text-[12px] font-medium text-zinc-600">Details (optional)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50" />
            {err && <p className="mt-2 text-[12px] text-red-600">{err}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-zinc-200 px-3.5 py-2 text-[13px] hover:bg-zinc-50">Cancel</button>
              <button type="button" onClick={submit} disabled={saving} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white disabled:opacity-50" style={{ backgroundColor: PORTAL_COLOR }}>{saving ? "Submitting…" : "Submit Request"}</button>
            </div>
          </div>
        </div>
      )}

      {timeline && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setTimeline(null)}>
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[16px] font-semibold text-zinc-900">Request timeline</h2>
            <p className="mt-1 text-[13px] text-zinc-500">{timeline.req.referenceId} · {timeline.req.type.replace(/_/g, " ")}</p>
            <div className="mt-4 space-y-3">
              {timeline.actions.length === 0 ? <p className="text-[13px] text-zinc-400">No activity yet.</p> : timeline.actions.map((a, i) => (
                <div key={i} className="border-l-2 pl-3" style={{ borderColor: PORTAL_COLOR }}>
                  <div className="text-[13px] font-medium text-zinc-800">{a.action.replace(/_/g, " ")}</div>
                  <div className="text-[12px] text-zinc-500">{fmtDateTime(a.createdAt)} · {a.actorName}</div>
                  {a.notes && <div className="mt-0.5 text-[12px] text-zinc-600">{a.notes}</div>}
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setTimeline(null)} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white" style={{ backgroundColor: PORTAL_COLOR }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
