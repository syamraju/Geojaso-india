import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Pill } from "@/components/ResourceManager";
import { useAuth } from "@/auth/AuthProvider";
import { integrationApi, type IntegrationConnector } from "@/api/governance-api";

function statusTone(s: string): "green" | "amber" | "gray" {
  if (s === "CONNECTED") return "green";
  if (s === "CONFIGURED") return "amber";
  return "gray";
}

export function IntegrationsPage() {
  const { hasPermission } = useAuth();
  const [connectors, setConnectors] = useState<readonly IntegrationConnector[]>([]);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ key: string; text: string } | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    integrationApi.list().then((res) => { if (res.success && res.data) setConnectors(res.data); }).finally(() => setLoading(false));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const test = async (key: string) => {
    setTesting(key);
    setMsg(null);
    const res = await integrationApi.test(key);
    setTesting(null);
    if (res.success && res.data) { setMsg({ key, text: res.data.message }); refresh(); }
    else setMsg({ key, text: res.error ?? "Test failed" });
  };

  return (
    <div>
      <PageHeader
        title="Integrations"
        description="Connectors to core banking and government rails (RFP §3.3). Live integrations require sandbox credentials & data-sharing agreements; connections here are simulated for demonstration."
      />
      {loading ? (
        <div className="rounded-lg border bg-white p-8 text-center text-foreground/50">Loading…</div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {connectors.map((c) => (
            <div key={c.key} className="rounded-xl border border-black/[0.06] bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[14px] font-semibold text-foreground">{c.name}</div>
                  <div className="text-[12px] text-foreground/50">{c.category}</div>
                </div>
                <Pill value={c.status.replace(/_/g, " ")} tone={statusTone(c.status)} />
              </div>
              <p className="mt-2 text-[12px] leading-5 text-foreground/60">{c.description}</p>
              {c.lastSyncAt && <p className="mt-2 text-[11px] text-foreground/40">Last sync: {new Date(c.lastSyncAt).toLocaleString()}</p>}
              {hasPermission("INTEGRATION:UPDATE") && (
                <button type="button" onClick={() => test(c.key)} disabled={testing === c.key}
                  className="mt-3 w-full rounded-lg border border-orange-200 bg-orange-50 px-3 h-8 text-[12px] font-medium text-orange-700 hover:bg-orange-100 disabled:opacity-50">
                  {testing === c.key ? "Testing…" : "Test Connection"}
                </button>
              )}
              {msg?.key === c.key && <p className="mt-2 text-[11px] leading-4 text-emerald-700">{msg.text}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
