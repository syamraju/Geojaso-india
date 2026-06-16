import { useCallback, useEffect, useState } from "react";
import { portalApi, type PortalNominee } from "@/api/portal-api";
import { Card, EmptyState, Loading, PortalPageHeader } from "../portal-ui";
import { PORTAL_COLOR } from "../PortalLayout";

interface NomineeForm {
  nomineeName: string;
  nomineeRelation: string;
  nomineePhone: string;
  nomineeEmail: string;
  canAccess: boolean;
  canWithdraw: boolean;
  canErase: boolean;
}

const EMPTY: NomineeForm = { nomineeName: "", nomineeRelation: "", nomineePhone: "", nomineeEmail: "", canAccess: true, canWithdraw: false, canErase: false };

export function PortalNominees() {
  const [nominees, setNominees] = useState<readonly PortalNominee[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PortalNominee | null>(null);
  const [form, setForm] = useState<NomineeForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    portalApi.nominees().then((res) => { if (res.success && res.data) setNominees(res.data); setLoading(false); });
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setErr(null); setOpen(true); };
  const openEdit = (n: PortalNominee) => {
    setEditing(n);
    setForm({ nomineeName: n.nomineeName, nomineeRelation: n.nomineeRelation, nomineePhone: n.nomineePhone ?? "", nomineeEmail: n.nomineeEmail ?? "", canAccess: n.canAccess, canWithdraw: n.canWithdraw, canErase: n.canErase });
    setErr(null); setOpen(true);
  };

  const save = async () => {
    if (!form.nomineeName || !form.nomineeRelation) { setErr("Name and relationship are required."); return; }
    setSaving(true); setErr(null);
    const res = editing ? await portalApi.updateNominee(editing.id, form) : await portalApi.addNominee(form);
    setSaving(false);
    if (res.success) { setOpen(false); refresh(); }
    else setErr(res.error ?? "Could not save");
  };

  const remove = async (n: PortalNominee) => {
    if (!confirm(`Remove ${n.nomineeName} as your nominee?`)) return;
    const res = await portalApi.deleteNominee(n.id);
    if (res.success) refresh();
  };

  if (loading) return <Loading />;

  return (
    <div>
      <PortalPageHeader
        title="My Nominees"
        description="Nominate someone to exercise your data rights if you are unable to (DPDP Act §14)."
        action={<button type="button" onClick={openNew} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white" style={{ backgroundColor: PORTAL_COLOR }}>+ Add Nominee</button>}
      />

      {nominees.length === 0 ? (
        <EmptyState message="You have not nominated anyone yet." />
      ) : (
        <div className="space-y-3">
          {nominees.map((n) => (
            <Card key={n.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[14px] font-semibold text-zinc-900">{n.nomineeName} <span className="text-[12px] font-normal text-zinc-500">· {n.nomineeRelation}</span></div>
                  <div className="mt-0.5 text-[12px] text-zinc-500">{[n.nomineePhone, n.nomineeEmail].filter(Boolean).join(" · ") || "No contact details"}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {n.canAccess && <Perm label="Can access" />}
                    {n.canWithdraw && <Perm label="Can withdraw" />}
                    {n.canErase && <Perm label="Can erase" />}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => openEdit(n)} className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 hover:bg-zinc-50">Edit</button>
                  <button type="button" onClick={() => remove(n)} className="rounded-lg border border-red-200 px-2.5 py-1.5 text-[12px] font-medium text-red-600 hover:bg-red-50">Remove</button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[16px] font-semibold text-zinc-900">{editing ? "Edit" : "Add"} nominee</h2>
            <div className="mt-4 space-y-3">
              <Field label="Full name *"><input value={form.nomineeName} onChange={(e) => setForm({ ...form, nomineeName: e.target.value })} className="inp" /></Field>
              <Field label="Relationship *"><input value={form.nomineeRelation} onChange={(e) => setForm({ ...form, nomineeRelation: e.target.value })} placeholder="e.g. Spouse, Child, Parent" className="inp" /></Field>
              <Field label="Phone"><input value={form.nomineePhone} onChange={(e) => setForm({ ...form, nomineePhone: e.target.value })} className="inp" /></Field>
              <Field label="Email"><input value={form.nomineeEmail} onChange={(e) => setForm({ ...form, nomineeEmail: e.target.value })} className="inp" /></Field>
              <div>
                <div className="mb-1.5 text-[12px] font-medium text-zinc-600">What can this nominee do?</div>
                <div className="space-y-1.5">
                  <Check label="Access my data & consents" checked={form.canAccess} onChange={(v) => setForm({ ...form, canAccess: v })} />
                  <Check label="Withdraw my consents" checked={form.canWithdraw} onChange={(v) => setForm({ ...form, canWithdraw: v })} />
                  <Check label="Request erasure of my data" checked={form.canErase} onChange={(v) => setForm({ ...form, canErase: v })} />
                </div>
              </div>
            </div>
            {err && <p className="mt-2 text-[12px] text-red-600">{err}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-zinc-200 px-3.5 py-2 text-[13px] hover:bg-zinc-50">Cancel</button>
              <button type="button" onClick={save} disabled={saving} className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-white disabled:opacity-50" style={{ backgroundColor: PORTAL_COLOR }}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
      <style>{`.inp{width:100%;border:1px solid #e4e4e7;border-radius:0.5rem;padding:0.5rem 0.75rem;font-size:13px;outline:none}.inp:focus{border-color:rgba(16,185,129,0.5)}`}</style>
    </div>
  );
}

function Perm({ label }: { readonly label: string }) {
  return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">{label}</span>;
}
function Field({ label, children }: { readonly label: string; readonly children: React.ReactNode }) {
  return <div><label className="mb-1 block text-[12px] font-medium text-zinc-600">{label}</label>{children}</div>;
}
function Check({ label, checked, onChange }: { readonly label: string; readonly checked: boolean; readonly onChange: (v: boolean) => void }) {
  return <label className="flex items-center gap-2 text-[13px] text-zinc-700"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ accentColor: PORTAL_COLOR }} /> {label}</label>;
}
