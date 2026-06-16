import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { FileCheck2, UserCog, MessageSquareWarning, Users2 } from "lucide-react";
import { portalApi, type PortalSummary, type PortalProfile } from "@/api/portal-api";
import { useDpAuth } from "../DpAuthProvider";
import { Card, Loading } from "../portal-ui";
import { PORTAL_COLOR } from "../PortalLayout";

export function PortalDashboard() {
  const { dp } = useDpAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState<PortalSummary | null>(null);
  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    portalApi.me().then((res) => {
      if (res.success && res.data) { setSummary(res.data.summary); setProfile(res.data.profile); }
      setLoading(false);
    });
  }, []);

  if (loading) return <Loading />;

  const cards = [
    { label: "Active Consents", value: summary?.activeConsents ?? 0, icon: FileCheck2, to: "/portal/consents", hint: "Consents currently in effect" },
    { label: "Open Requests", value: summary?.openRequests ?? 0, icon: UserCog, to: "/portal/requests", hint: "Data rights requests in progress" },
    { label: "Open Grievances", value: summary?.openGrievances ?? 0, icon: MessageSquareWarning, to: "/portal/grievances", hint: "Unresolved grievances" },
    { label: "Nominees", value: summary?.nominees ?? 0, icon: Users2, to: "/portal/nominees", hint: "People who can act on your behalf" },
  ];

  return (
    <div>
      <div className="mb-6 rounded-xl p-5 text-white" style={{ background: `linear-gradient(135deg, ${PORTAL_COLOR}, #00513055)` }}>
        <h1 className="text-[20px] font-bold">Hello, {dp?.name?.split(" ")[0] ?? "there"} 👋</h1>
        <p className="mt-1 text-[13px] opacity-90">Manage your personal data, consents and privacy rights — all in one place, as guaranteed under the DPDP Act, 2023.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((c) => (
          <button key={c.label} type="button" onClick={() => navigate(c.to)} className="text-left">
            <Card className="p-4 transition-shadow hover:shadow-md">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ backgroundColor: `${PORTAL_COLOR}12` }}>
                <c.icon className="h-[18px] w-[18px]" style={{ color: PORTAL_COLOR }} />
              </div>
              <div className="mt-3 text-[26px] font-bold text-zinc-900">{c.value}</div>
              <div className="text-[12px] font-medium text-zinc-600">{c.label}</div>
              <div className="mt-0.5 text-[11px] text-zinc-400">{c.hint}</div>
            </Card>
          </button>
        ))}
      </div>

      <Card className="mt-6 p-5">
        <h2 className="text-[14px] font-semibold text-zinc-900">Your Rights under the DPDP Act</h2>
        <ul className="mt-3 space-y-2 text-[13px] text-zinc-600">
          <li>• <strong>Access</strong> a copy of the personal data we hold about you.</li>
          <li>• <strong>Correct</strong> or <strong>update</strong> inaccurate information.</li>
          <li>• <strong>Erase</strong> your data when it is no longer needed.</li>
          <li>• <strong>Withdraw consent</strong> at any time — as easily as you gave it.</li>
          <li>• <strong>Nominate</strong> someone to exercise your rights on your behalf.</li>
          <li>• <strong>Raise a grievance</strong> and have it addressed within the statutory timeline.</li>
        </ul>
        <p className="mt-3 text-[12px] text-zinc-400">Registered as +91 {profile?.ucicId}</p>
      </Card>
    </div>
  );
}
