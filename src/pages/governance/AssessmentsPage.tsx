import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { ModalPortal } from "@/components/ModalPortal";
import { Pill, riskTone } from "@/components/ResourceManager";
import { useAuth } from "@/auth/AuthProvider";
import { assessmentApi, type Assessment } from "@/api/governance-api";

interface TemplateQuestion { id: string; text: string; weight: number }
interface ValueOption { value: number; label: string }

export function AssessmentsPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState<readonly Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState("");
  const [stats, setStats] = useState<{ total: number; byRisk: Record<string, number>; overdue: number } | null>(null);

  const [open, setOpen] = useState(false);
  const [questions, setQuestions] = useState<TemplateQuestion[]>([]);
  const [scale, setScale] = useState<ValueOption[]>([]);
  const [form, setForm] = useState<{ kind: "PIA" | "DPIA"; title: string; assetOrProject: string; department: string; thirdPartiesInvolved: string; mitigations: string }>({ kind: "DPIA", title: "", assetOrProject: "", department: "", thirdPartiesInvolved: "", mitigations: "" });
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    assessmentApi.list(kindFilter ? { kind: kindFilter } : {})
      .then((res) => { if (res.success && res.data) setRows(res.data.content); else setError(res.error); })
      .finally(() => setLoading(false));
    assessmentApi.dashboard().then((res) => { if (res.success && res.data) setStats(res.data); });
  }, [kindFilter]);

  useEffect(() => { refresh(); }, [refresh]);

  const openNew = async () => {
    setForm({ kind: "DPIA", title: "", assetOrProject: "", department: "", thirdPartiesInvolved: "", mitigations: "" });
    setAnswers({});
    setFormError(null);
    const tpl = await assessmentApi.template();
    if (tpl.success && tpl.data) { setQuestions(tpl.data.questions); setScale(tpl.data.valueScale); }
    setOpen(true);
  };

  const liveScore = () => {
    let score = 0, max = 0;
    for (const q of questions) { score += q.weight * (answers[q.id] ?? 0); max += q.weight * 5; }
    const pct = max ? Math.round((score / max) * 100) : 0;
    const level = pct >= 70 ? "CRITICAL" : pct >= 50 ? "HIGH" : pct >= 25 ? "MEDIUM" : "LOW";
    return { pct, level };
  };

  const save = async () => {
    if (!form.title) { setFormError("Title is required."); return; }
    setSaving(true);
    const payload = {
      ...form,
      answers: questions.map((q) => ({ id: q.id, text: q.text, weight: q.weight, value: answers[q.id] ?? 0 })),
      status: "COMPLETED",
    };
    const res = await assessmentApi.create(payload);
    setSaving(false);
    if (res.success) { setOpen(false); refresh(); } else setFormError(res.error ?? "Save failed");
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this assessment?")) return;
    const res = await assessmentApi.remove(id);
    if (res.success) refresh();
  };

  const live = liveScore();

  return (
    <div>
      <PageHeader
        title="Privacy & Data Protection Impact Assessments"
        description="Conduct PIAs and DPIAs with an automated risk-scoring questionnaire (RFP §6 Privacy Assessment & §7 DPIA)."
        actions={hasPermission("ASSESSMENT:CREATE") ? (
          <button type="button" onClick={openNew} className="rounded-lg bg-orange-500 px-3.5 h-9 text-[13px] font-medium text-white hover:bg-orange-600">+ New Assessment</button>
        ) : null}
      />

      {stats && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-black/[0.06] bg-white p-3 shadow-sm"><div className="text-[22px] font-semibold">{stats.total}</div><div className="text-[12px] text-foreground/50">Total assessments</div></div>
          <div className="rounded-xl border border-black/[0.06] bg-white p-3 shadow-sm"><div className="text-[22px] font-semibold text-red-600">{(stats.byRisk.CRITICAL ?? 0) + (stats.byRisk.HIGH ?? 0)}</div><div className="text-[12px] text-foreground/50">High / Critical risk</div></div>
          <div className="rounded-xl border border-black/[0.06] bg-white p-3 shadow-sm"><div className="text-[22px] font-semibold text-amber-600">{stats.byRisk.MEDIUM ?? 0}</div><div className="text-[12px] text-foreground/50">Medium risk</div></div>
          <div className="rounded-xl border border-black/[0.06] bg-white p-3 shadow-sm"><div className="text-[22px] font-semibold">{stats.overdue}</div><div className="text-[12px] text-foreground/50">Overdue</div></div>
        </div>
      )}

      <div className="mb-3 flex gap-2">
        {["", "PIA", "DPIA"].map((k) => (
          <button key={k || "all"} type="button" onClick={() => setKindFilter(k)} className={`rounded-lg px-3 h-8 text-[12px] font-medium ${kindFilter === k ? "bg-orange-100 text-orange-800" : "border border-black/10 text-foreground/60 hover:bg-black/[0.04]"}`}>
            {k || "All"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-lg border bg-white p-8 text-center text-foreground/50">Loading…</div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">{error}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center text-foreground/50">No assessments yet.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[0.06] bg-white shadow-sm">
          <table className="w-full text-left text-[13px]">
            <thead><tr className="border-b border-black/[0.06] bg-black/[0.015] text-[11px] uppercase tracking-wide text-foreground/50">
              <th className="px-4 py-2.5 font-medium">Title</th><th className="px-4 py-2.5 font-medium">Type</th><th className="px-4 py-2.5 font-medium">Asset / Project</th>
              <th className="px-4 py-2.5 font-medium">Risk</th><th className="px-4 py-2.5 font-medium">Status</th><th className="px-4 py-2.5 font-medium text-right">Actions</th>
            </tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-black/[0.04] last:border-0 hover:bg-black/[0.015]">
                  <td className="px-4 py-3 font-medium text-foreground">{a.title}</td>
                  <td className="px-4 py-3"><Pill value={a.kind} tone="blue" /></td>
                  <td className="px-4 py-3 text-foreground/70">{a.assetOrProject || "—"}</td>
                  <td className="px-4 py-3"><Pill value={`${a.riskLevel} (${a.riskScore})`} tone={riskTone(a.riskLevel)} /></td>
                  <td className="px-4 py-3 text-foreground/70">{a.status}</td>
                  <td className="px-4 py-3 text-right">{hasPermission("ASSESSMENT:DELETE") && <button type="button" onClick={() => remove(a.id)} className="text-[12px] font-medium text-red-600 hover:underline">Delete</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-4 text-[16px] font-semibold">New Assessment</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-foreground/70">Type</label>
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "PIA" | "DPIA" })} className="w-full rounded-lg border border-black/10 px-3 h-9 text-[13px]">
                  <option value="DPIA">DPIA</option><option value="PIA">PIA</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-foreground/70">Title *</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-black/10 px-3 h-9 text-[13px]" />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-foreground/70">Asset / Project</label>
                <input value={form.assetOrProject} onChange={(e) => setForm({ ...form, assetOrProject: e.target.value })} className="w-full rounded-lg border border-black/10 px-3 h-9 text-[13px]" />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-foreground/70">Department</label>
                <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full rounded-lg border border-black/10 px-3 h-9 text-[13px]" />
              </div>
            </div>

            <div className="mt-4 mb-2 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold">Risk Questionnaire</h3>
              <Pill value={`Live risk: ${live.level} (${live.pct})`} tone={riskTone(live.level)} />
            </div>
            <div className="space-y-3">
              {questions.map((q) => (
                <div key={q.id} className="rounded-lg border border-black/[0.06] p-3">
                  <div className="mb-2 text-[13px] text-foreground/80">{q.text} <span className="text-[11px] text-foreground/40">(weight {q.weight})</span></div>
                  <div className="flex flex-wrap gap-2">
                    {scale.map((s) => (
                      <button key={s.value} type="button" onClick={() => setAnswers({ ...answers, [q.id]: s.value })}
                        className={`rounded-md px-2.5 h-8 text-[12px] ${answers[q.id] === s.value ? "bg-orange-500 text-white" : "border border-black/10 text-foreground/60 hover:bg-black/[0.04]"}`}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-[12px] font-medium text-foreground/70">Mitigations</label>
              <textarea value={form.mitigations} onChange={(e) => setForm({ ...form, mitigations: e.target.value })} rows={2} className="w-full rounded-lg border border-black/10 px-3 py-2 text-[13px]" />
            </div>

            {formError && <p className="mt-3 text-[12px] text-red-600">{formError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-black/10 px-3.5 h-9 text-[13px] hover:bg-black/[0.04]">Cancel</button>
              <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-orange-500 px-3.5 h-9 text-[13px] font-medium text-white hover:bg-orange-600 disabled:opacity-50">{saving ? "Saving…" : "Save Assessment"}</button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
