import { useEffect, useState } from "react";
import { portalApi, type PortalProfile as Profile } from "@/api/portal-api";
import { Card, Loading, PortalPageHeader, fmtDate } from "../portal-ui";
import { PORTAL_COLOR } from "../PortalLayout";

const LANGS = [
  { value: "en", label: "English" },
  { value: "ml", label: "Malayalam" },
  { value: "hi", label: "Hindi" },
  { value: "ta", label: "Tamil" },
  { value: "kn", label: "Kannada" },
];

export function PortalProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [lang, setLang] = useState("en");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    portalApi.me().then((res) => {
      if (res.success && res.data) {
        setProfile(res.data.profile);
        setEmail(res.data.profile.email ?? "");
        setLang(res.data.profile.preferredLanguage ?? "en");
      }
      setLoading(false);
    });
  }, []);

  const save = async () => {
    setSaving(true); setMsg(null);
    const res = await portalApi.updateProfile({ email, preferredLanguage: lang });
    setSaving(false);
    if (res.success && res.data) { setProfile(res.data); setMsg("Profile updated."); }
    else setMsg(res.error ?? "Could not update");
  };

  if (loading) return <Loading />;

  return (
    <div>
      <PortalPageHeader title="My Profile" description="Your registered details. Update your contact email and preferred language." />
      <Card className="max-w-lg p-5">
        <Row label="Name" value={profile?.name ?? "—"} />
        <Row label="Mobile (UCIC)" value={`+91 ${profile?.ucicId ?? ""}`} />
        {profile?.dateOfBirth && <Row label="Date of Birth" value={fmtDate(profile.dateOfBirth)} />}

        <div className="mt-4 border-t border-zinc-100 pt-4">
          <label className="mb-1 block text-[12px] font-medium text-zinc-600">Email address</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50" />

          <label className="mt-3 mb-1 block text-[12px] font-medium text-zinc-600">Preferred language</label>
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500/50">
            {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>

          {msg && <p className="mt-3 text-[12px] text-emerald-700">{msg}</p>}
          <button type="button" onClick={save} disabled={saving} className="mt-4 rounded-lg px-3.5 py-2 text-[13px] font-medium text-white disabled:opacity-50" style={{ backgroundColor: PORTAL_COLOR }}>{saving ? "Saving…" : "Save changes"}</button>
        </div>
      </Card>
    </div>
  );
}

function Row({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-zinc-50 py-2 last:border-0">
      <span className="text-[12px] text-zinc-500">{label}</span>
      <span className="text-[13px] font-medium text-zinc-800">{value}</span>
    </div>
  );
}
