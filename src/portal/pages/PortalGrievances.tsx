import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";
import { portalApi, type PortalGrievance, type PortalMessage } from "@/api/portal-api";
import { Card, EmptyState, Loading, PortalPageHeader, StatusBadge, fmtDate, fmtDateTime } from "../portal-ui";
import { PORTAL_COLOR } from "../PortalLayout";

export function PortalGrievances() {
  const [grievances, setGrievances] = useState<readonly PortalGrievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [thread, setThread] = useState<PortalGrievance | null>(null);
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [draft, setDraft] = useState("");

  const refresh = useCallback(() => {
    setLoading(true);
    portalApi.grievances().then((res) => { if (res.success && res.data) setGrievances(res.data); setLoading(false); });
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const submit = async () => {
    if (!description.trim()) { setErr("Please describe your grievance."); return; }
    setSaving(true); setErr(null);
    const res = await portalApi.fileGrievance({ category: category || "General", description });
    setSaving(false);
    if (res.success) { setOpen(false); setDescription(""); setCategory(""); refresh(); }
    else setErr(res.error ?? "Could not submit");
  };

  const openThread = async (g: PortalGrievance) => {
    setThread(g);
    const res = await portalApi.grievanceMessages(g.id);
    if (res.success && res.data) setMessages(res.data);
  };

  const sendMessage = async () => {
    if (!thread || !draft.trim()) return;
    const res = await portalApi.sendGrievanceMessage(thread.id, draft);
    if (res.success) {
      setDraft("");
      const m = await portalApi.grievanceMessages(thread.id);
      if (m.success && m.data) setMessages(m.data);
    }
  };

  if (loading) return <Loading />;

  return (
    <div>
      <PortalPageHeader
        title="My Grievances"
        description="Raise concerns about how your data is handled and converse with our privacy team."
        action={<button type="button" onClick={() => setOpen(true)} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white" style={{ backgroundColor: PORTAL_COLOR }}>+ File a Grievance</button>}
      />

      {grievances.length === 0 ? (
        <EmptyState message="You have no grievances on record." />
      ) : (
        <div className="space-y-3">
          {grievances.map((g) => (
            <Card key={g.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-zinc-900">{g.category}</span>
                    <StatusBadge status={g.status} />
                    <span className="text-[11px] text-zinc-400">{g.ticketId}</span>
                  </div>
                  <p className="mt-1 text-[13px] text-zinc-600">{g.description}</p>
                  <div className="mt-1 text-[12px] text-zinc-500">Filed {fmtDate(g.createdAt)} · Due {fmtDate(g.slaDeadline)}</div>
                </div>
                <button type="button" onClick={() => openThread(g)} className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 hover:bg-zinc-50">Messages</button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* File modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[16px] font-semibold text-zinc-900">File a grievance</h2>
            <label className="mt-4 mb-1 block text-[12px] font-medium text-zinc-600">Category</label>
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Unsolicited Marketing" className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50" />
            <label className="mt-3 mb-1 block text-[12px] font-medium text-zinc-600">Describe your concern</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50" />
            {err && <p className="mt-2 text-[12px] text-red-600">{err}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-zinc-200 px-3.5 py-2 text-[13px] hover:bg-zinc-50">Cancel</button>
              <button type="button" onClick={submit} disabled={saving} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white disabled:opacity-50" style={{ backgroundColor: PORTAL_COLOR }}>{saving ? "Submitting…" : "Submit"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Thread modal */}
      {thread && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setThread(null)}>
          <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-zinc-100 p-4">
              <h2 className="text-[15px] font-semibold text-zinc-900">{thread.ticketId} · {thread.category}</h2>
              <StatusBadge status={thread.status} />
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? <p className="text-center text-[13px] text-zinc-400">No messages yet.</p> : messages.map((m) => {
                const mine = m.senderRole === "DATA_PRINCIPAL";
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-[13px] ${mine ? "text-white" : "bg-zinc-100 text-zinc-800"}`} style={mine ? { backgroundColor: PORTAL_COLOR } : undefined}>
                      <div>{m.content}</div>
                      <div className={`mt-0.5 text-[10px] ${mine ? "text-white/70" : "text-zinc-400"}`}>{m.senderName} · {fmtDateTime(m.createdAt)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 border-t border-zinc-100 p-3">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendMessage()} placeholder="Type a message…" className="flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50" />
              <button type="button" onClick={sendMessage} className="flex items-center gap-1 rounded-lg px-3 py-2 text-[13px] font-medium text-white" style={{ backgroundColor: PORTAL_COLOR }}><Send className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
