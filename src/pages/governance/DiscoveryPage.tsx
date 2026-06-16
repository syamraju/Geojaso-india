import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Pill, riskTone } from "@/components/ResourceManager";
import { useAuth } from "@/auth/AuthProvider";
import { discoveryApi, type DiscoveryScan } from "@/api/governance-api";

const SYSTEMS = ["Finacle CBS", "CRM", "HRMS", "DMS", "Internet Banking"];

export function DiscoveryPage() {
  const { hasPermission } = useAuth();
  const [scans, setScans] = useState<readonly DiscoveryScan[]>([]);
  const [loading, setLoading] = useState(true);
  const [system, setSystem] = useState(SYSTEMS[0]);
  const [scanning, setScanning] = useState(false);
  const [latest, setLatest] = useState<DiscoveryScan | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    discoveryApi.scans().then((res) => { if (res.success && res.data) setScans(res.data); }).finally(() => setLoading(false));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const runScan = async () => {
    setScanning(true);
    setMsg(null);
    const res = await discoveryApi.scan(system);
    setScanning(false);
    if (res.success && res.data) {
      setLatest(res.data);
      setMsg(`Scan complete: ${res.data.elementsFound} elements found (${res.data.sensitiveFound} sensitive). Data map updated.`);
      refresh();
    } else {
      setMsg(res.error ?? "Scan failed");
    }
  };

  return (
    <div>
      <PageHeader
        title="Data Discovery & Classification"
        description="Scan enterprise systems to discover and classify personal data (RFP §6 — AI/ML Data Discovery). Findings auto-populate the Data Map."
      />

      <div className="mb-4 rounded-xl border border-black/[0.06] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-foreground/70">Target system</label>
            <select value={system} onChange={(e) => setSystem(e.target.value)} className="rounded-lg border border-black/10 px-3 h-9 text-[13px]">
              {SYSTEMS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {hasPermission("DATAMAP:CREATE") && (
            <button type="button" onClick={runScan} disabled={scanning} className="rounded-lg bg-orange-500 px-4 h-9 text-[13px] font-medium text-white hover:bg-orange-600 disabled:opacity-50">
              {scanning ? "Scanning…" : "Run Scan"}
            </button>
          )}
        </div>
        {msg && <p className="mt-3 text-[13px] text-emerald-700">{msg}</p>}
        {latest && (
          <div className="mt-3 overflow-x-auto rounded-lg border border-black/[0.06]">
            <table className="w-full text-left text-[13px]">
              <thead><tr className="border-b border-black/[0.06] bg-black/[0.015] text-[11px] uppercase text-foreground/50"><th className="px-3 py-2">Data Element</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Sensitivity</th></tr></thead>
              <tbody>
                {latest.findings.map((f, i) => (
                  <tr key={i} className="border-b border-black/[0.04] last:border-0"><td className="px-3 py-2">{f.dataElement}</td><td className="px-3 py-2">{f.dataCategory}</td><td className="px-3 py-2"><Pill value={f.sensitivity} tone={riskTone(f.sensitivity)} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <h3 className="mb-2 text-[13px] font-semibold text-foreground/70">Scan History</h3>
      {loading ? (
        <div className="rounded-lg border bg-white p-8 text-center text-foreground/50">Loading…</div>
      ) : scans.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center text-foreground/50">No scans run yet.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[0.06] bg-white shadow-sm">
          <table className="w-full text-left text-[13px]">
            <thead><tr className="border-b border-black/[0.06] bg-black/[0.015] text-[11px] uppercase text-foreground/50">
              <th className="px-4 py-2.5">System</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Elements</th><th className="px-4 py-2.5">Sensitive</th><th className="px-4 py-2.5">Completed</th>
            </tr></thead>
            <tbody>
              {scans.map((s) => (
                <tr key={s.id} className="border-b border-black/[0.04] last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">{s.systemName}</td>
                  <td className="px-4 py-3"><Pill value={s.status} tone="green" /></td>
                  <td className="px-4 py-3">{s.elementsFound}</td>
                  <td className="px-4 py-3">{s.sensitiveFound > 0 ? <Pill value={String(s.sensitiveFound)} tone="red" /> : "0"}</td>
                  <td className="px-4 py-3 text-foreground/60">{s.completedAt ? new Date(s.completedAt).toLocaleString() : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
