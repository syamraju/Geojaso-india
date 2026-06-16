import { useState, useCallback, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { cookieBannerApi } from "@/api/cookie-api";
import { purposeApi } from "@/api/consent-api";
import type {
  CookieCategoryConfig,
  CookieBannerStyle,
  CookieCategory,
  BannerPosition,
  BannerLayout,
} from "@/types/cookie";
import type { ConsentPurpose } from "@/types/consent";
import { DEFAULT_CATEGORIES, DEFAULT_STYLE } from "@/types/cookie";
import { Plus, X, GripVertical, Monitor, Smartphone, Copy, Check, Code } from "lucide-react";

const POSITION_OPTIONS: readonly { value: BannerPosition; label: string }[] = [
  { value: "bottom", label: "Bottom Bar" },
  { value: "top", label: "Top Bar" },
  { value: "bottom-left", label: "Bottom Left" },
  { value: "bottom-right", label: "Bottom Right" },
  { value: "center", label: "Center Popup" },
];

const LAYOUT_OPTIONS: readonly { value: BannerLayout; label: string }[] = [
  { value: "bar", label: "Full-width Bar" },
  { value: "box", label: "Compact Box" },
  { value: "popup", label: "Modal Popup" },
];

const CATEGORY_PRESETS: readonly { value: CookieCategory; label: string }[] = [
  { value: "essential", label: "Essential" },
  { value: "analytics", label: "Analytics" },
  { value: "marketing", label: "Marketing" },
  { value: "functional", label: "Functional" },
  { value: "social", label: "Social Media" },
];

/* ── Embed script generator ── */

function buildEmbedScript(config: {
  heading: string;
  description: string;
  policyUrl: string;
  categories: readonly CookieCategoryConfig[];
  style: CookieBannerStyle;
  orgName: string;
  orgLogo: string;
}): string {
  return `<!-- DPCMS Cookie Consent Banner — Paste before </body> -->
<script>
(function(){
  if(document.cookie.indexOf('dpcms_consent=')!==-1) return;
  var C=${JSON.stringify({
    h: config.heading,
    d: config.description,
    u: config.policyUrl,
    on: config.orgName,
    ol: config.orgLogo,
    cats: config.categories.map(c => ({ id: c.id, l: c.label, desc: c.description, r: c.required })),
    s: {
      pos: config.style.position,
      bg: config.style.bgColor,
      fg: config.style.textColor,
      ab: config.style.btnAcceptBg,
      af: config.style.btnAcceptText,
      rb: config.style.btnRejectBg,
      rf: config.style.btnRejectText,
      r: config.style.borderRadius,
      ov: config.style.overlayEnabled,
    }
  })};
  var S=C.s, ov=null;
  if(S.ov){ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998';document.body.appendChild(ov)}
  var w=document.createElement('div');w.id='dpcms-cb';
  var p=S.pos,css='position:fixed;z-index:99999;box-sizing:border-box;font-family:system-ui,sans-serif;';
  css+='background:'+S.bg+';color:'+S.fg+';border-radius:'+S.r+'px;box-shadow:0 4px 24px rgba(0,0,0,0.18);';
  if(p==='top')css+='top:0;left:0;right:0;padding:20px 24px;';
  else if(p==='bottom')css+='bottom:0;left:0;right:0;padding:20px 24px;';
  else if(p==='bottom-left')css+='bottom:20px;left:20px;max-width:420px;padding:20px;';
  else if(p==='bottom-right')css+='bottom:20px;right:20px;max-width:420px;padding:20px;';
  else css+='top:50%;left:50%;transform:translate(-50%,-50%);max-width:480px;width:92%;padding:24px;';
  // Responsive: on small screens always go full-width bottom
  var mq=window.matchMedia('(max-width:640px)');
  function applyMobile(e){if(e.matches){w.style.cssText=css.replace(/top:[^;]+;|left:[^;]+;|right:[^;]+;|transform:[^;]+;|max-width:[^;]+;/g,'')+'bottom:0;left:0;right:0;border-radius:'+S.r+'px '+S.r+'px 0 0;padding:16px;max-width:none;'}else{w.style.cssText=css}}
  applyMobile(mq);
  try{mq.addEventListener('change',applyMobile)}catch(e){mq.addListener(applyMobile)}
  var brandHtml='';
  if(C.ol||C.on){brandHtml='<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">';if(C.ol)brandHtml+='<img src="'+C.ol+'" alt="" style="width:28px;height:28px;border-radius:6px;object-fit:contain">';if(C.on)brandHtml+='<span style="font-weight:600;font-size:13px;opacity:0.7">'+C.on+'</span>';brandHtml+='</div>'}
  var cats=C.cats.filter(function(c){return !c.r});
  var chk=cats.map(function(c){return '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;margin-right:12px;margin-bottom:4px"><input type=\\"checkbox\\" data-cat=\\"'+c.id+'\\" style=\\"accent-color:'+S.ab+';width:16px;height:16px\\"><span>'+c.l+'</span></label>'}).join('');
  w.innerHTML=brandHtml+'<div style="font-weight:700;font-size:17px;margin-bottom:8px">'+C.h+'</div>'
    +'<p style="font-size:13px;opacity:0.85;line-height:1.6;margin-bottom:14px">'+C.d+'</p>'
    +(chk?'<div style="margin-bottom:14px;display:flex;flex-wrap:wrap">'+chk+'</div>':'')
    +'<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">'
    +'<button id="dpcms-a" style="padding:10px 22px;border:none;border-radius:'+S.r+'px;background:'+S.ab+';color:'+S.af+';font-weight:600;cursor:pointer;font-size:14px">Accept All</button>'
    +'<button id="dpcms-r" style="padding:10px 22px;border:1px solid '+S.rf+';border-radius:'+S.r+'px;background:'+S.rb+';color:'+S.rf+';cursor:pointer;font-size:14px">Reject All</button>'
    +'<button id="dpcms-s" style="padding:10px 22px;border:none;background:transparent;color:'+S.rf+';cursor:pointer;font-size:13px;text-decoration:underline">Save Preferences</button>'
    +(C.u?'<a href="'+C.u+'" target="_blank" rel="noopener" style="font-size:12px;color:'+S.rf+';margin-left:auto">Cookie Policy</a>':'')
    +'</div>';
  document.body.appendChild(w);
  function done(all){var a=['essential'];if(all){C.cats.forEach(function(c){a.push(c.id)})}else{document.querySelectorAll('#dpcms-cb input[data-cat]:checked').forEach(function(e){a.push(e.getAttribute('data-cat'))})}document.cookie='dpcms_consent='+a.join(',')+';path=/;max-age=31536000;SameSite=Lax';w.remove();if(ov)ov.remove()}
  document.getElementById('dpcms-a').onclick=function(){done(true)};
  document.getElementById('dpcms-r').onclick=function(){done(false)};
  document.getElementById('dpcms-s').onclick=function(){done(false)};
})();
</script>`;
}

export function CookieBannerFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [copied, setCopied] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);

  // Purposes from the system
  const [purposes, setPurposes] = useState<ConsentPurpose[]>([]);

  // Org branding from settings
  const [orgName, setOrgName] = useState("");
  const [orgLogo, setOrgLogo] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [heading, setHeading] = useState("We value your privacy");
  const [description, setDescription] = useState(
    "We use cookies to enhance your browsing experience, serve personalized content, and analyze our traffic. By clicking 'Accept All', you consent to our use of cookies.",
  );
  const [policyUrl, setPolicyUrl] = useState("");
  const [categories, setCategories] = useState<CookieCategoryConfig[]>([...DEFAULT_CATEGORIES] as CookieCategoryConfig[]);
  const [style, setStyle] = useState<CookieBannerStyle>({ ...DEFAULT_STYLE });

  // Load purposes & org settings
  useEffect(() => {
    (async () => {
      const res = await purposeApi.getPurposes();
      if (res.success && res.data) {
        setPurposes(res.data.content);
      }
    })();
    // Load org branding from settings
    try {
      const raw = localStorage.getItem("dpcms_settings_org");
      if (raw) {
        const org = JSON.parse(raw) as { orgName?: string; orgLogo?: string };
        if (org.orgName) setOrgName(org.orgName);
        if (org.orgLogo) setOrgLogo(org.orgLogo);
      }
    } catch { /* ignore */ }
  }, []);

  // Load existing banner for editing
  useEffect(() => {
    if (!id) return;
    (async () => {
      const res = await cookieBannerApi.getBanner(id);
      if (res.success && res.data) {
        const b = res.data;
        setName(b.name);
        setDomain(b.domain);
        setHeading(b.heading);
        setDescription(b.description);
        setPolicyUrl(b.policyUrl);
        setCategories([...b.categories] as CookieCategoryConfig[]);
        setStyle({ ...b.style });
      }
      setLoading(false);
    })();
  }, [id]);

  const updateStyle = useCallback((patch: Partial<CookieBannerStyle>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateCategory = useCallback((idx: number, patch: Partial<CookieCategoryConfig>) => {
    setCategories((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  }, []);

  const addCategory = useCallback(() => {
    const used = new Set(categories.map((c) => c.id));
    const available = CATEGORY_PRESETS.find((p) => !used.has(p.value));
    if (!available) return;
    setCategories((prev) => [
      ...prev,
      {
        id: available.value,
        label: available.label,
        description: `${available.label} cookies for enhanced experience.`,
        enabled: false,
        required: false,
        cookies: [],
      },
    ]);
  }, [categories]);

  const addPurposeAsCategory = useCallback((purpose: ConsentPurpose) => {
    setCategories((prev) => [
      ...prev,
      {
        id: purpose.code.toLowerCase().replace(/[^a-z0-9]/g, "_") as CookieCategory,
        label: purpose.name,
        description: purpose.description,
        enabled: false,
        required: false,
        cookies: [],
      },
    ]);
  }, []);

  const removeCategory = useCallback((idx: number) => {
    setCategories((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim() || !domain.trim()) return;
    setSaving(true);
    const payload = { name, domain, heading, description, policyUrl, categories, style };
    if (isEditing && id) {
      await cookieBannerApi.updateBanner(id, payload);
    } else {
      await cookieBannerApi.createBanner(payload);
    }
    setSaving(false);
    navigate("/cookies");
  }, [name, domain, heading, description, policyUrl, categories, style, isEditing, id, navigate]);

  const embedScript = useMemo(
    () => buildEmbedScript({ heading, description, policyUrl, categories, style, orgName, orgLogo }),
    [heading, description, policyUrl, categories, style, orgName, orgLogo],
  );

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(embedScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [embedScript]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const isMobile = previewMode === "mobile";

  // Position CSS for preview
  const getPreviewBannerStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      background: style.bgColor,
      color: style.textColor,
      fontFamily: style.fontFamily,
      padding: isMobile ? "14px 16px" : "18px 24px",
      boxShadow: "0 -2px 20px rgba(0,0,0,0.15)",
      zIndex: 10,
    };

    if (isMobile) {
      // Mobile: always full-width bottom with margin for home indicator + rounded corners
      return {
        ...base,
        position: "absolute",
        bottom: 28,
        left: 10,
        right: 10,
        borderRadius: style.borderRadius,
        maxHeight: "55%",
        overflowY: "auto" as const,
      };
    }

    // Desktop positions – keep banner away from container edges
    const posStyle: React.CSSProperties = (() => {
      switch (style.position) {
        case "top": return { top: 8, left: 8, right: 8, borderRadius: style.borderRadius };
        case "bottom-left": return { bottom: 12, left: 12, maxWidth: "65%", borderRadius: style.borderRadius };
        case "bottom-right": return { bottom: 12, right: 12, maxWidth: "65%", borderRadius: style.borderRadius };
        case "center": return { top: "50%", left: "50%", transform: "translate(-50%, -50%)", maxWidth: "80%", width: "80%", borderRadius: style.borderRadius };
        default: return { bottom: 8, left: 8, right: 8, borderRadius: style.borderRadius };
      }
    })();

    return { ...base, position: "absolute", ...posStyle, maxHeight: "65%", overflowY: "auto" as const };
  };

  return (
    <div>
      <PageHeader
        title={isEditing ? "Edit Cookie Banner" : "Create Cookie Banner"}
        description="Design your cookie consent popup with a live preview."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => { setShowEmbed(!showEmbed); }}
            >
              <Code className="mr-1.5 h-4 w-4" />
              {showEmbed ? "Hide Code" : "Get Embed Code"}
            </Button>
            <Button variant="outline" onClick={() => navigate("/cookies")}>
              Cancel
            </Button>
          </div>
        }
      />

      {/* Embed Code Panel */}
      {showEmbed && (
        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-blue-900">Embed Code</h3>
              <p className="text-xs text-blue-600 mt-0.5">
                Copy and paste this code before the closing <code className="bg-blue-100 px-1 rounded">&lt;/body&gt;</code> tag of your website.
              </p>
            </div>
            <button
              onClick={handleCopy}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition ${
                copied
                  ? "bg-green-600 text-white"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy Code"}
            </button>
          </div>
          <pre className="overflow-auto rounded-lg bg-zinc-900 p-4 text-[11px] text-green-400 max-h-64 leading-relaxed">
            {embedScript}
          </pre>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_440px]">
        {/* ---- Left: Form ---- */}
        <div className="space-y-5">
          {/* Basic Info */}
          <div className="rounded-lg border border-black/[0.06] bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
              Basic Information
            </h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Banner Name *</label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Main Website Banner" className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Website Domain *</label>
                  <input type="text" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="e.g., www.example.com" className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">Heading</label>
                <input type="text" value={heading} onChange={(e) => setHeading(e.target.value)} className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">Description</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">Cookie Policy URL</label>
                <input type="text" value={policyUrl} onChange={(e) => setPolicyUrl(e.target.value)} placeholder="https://example.com/cookie-policy" className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20" />
              </div>
            </div>
          </div>

          {/* Cookie Categories / Purposes */}
          <div className="rounded-lg border border-black/[0.06] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground/50">
                Cookie Categories / Purposes
              </h3>
              <button onClick={addCategory} disabled={categories.length >= 8} className="flex items-center gap-1 rounded-lg border border-dashed border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-zinc-400 hover:bg-zinc-50 transition disabled:opacity-40">
                <Plus className="h-3 w-3" /> Add Category
              </button>
            </div>

            {/* Link from existing purposes */}
            {purposes.length > 0 && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-medium text-amber-800 mb-2">Add from existing Consent Purposes:</p>
                <div className="flex flex-wrap gap-2">
                  {purposes.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => addPurposeAsCategory(p)}
                      className="rounded-full border border-amber-300 bg-white px-3 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-100 transition"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {categories.map((cat, idx) => (
                <div key={`${cat.id}-${idx}`} className="rounded-lg border border-zinc-100 bg-zinc-50/50 p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-3.5 w-3.5 text-zinc-300" />
                      <span className="text-sm font-semibold text-foreground">{cat.label}</span>
                      {cat.required && (
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">Required</span>
                      )}
                    </div>
                    {!cat.required && (
                      <button onClick={() => removeCategory(idx)} className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-500 transition">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[11px] text-zinc-400">Label</label>
                        <input type="text" value={cat.label} onChange={(e) => updateCategory(idx, { label: e.target.value })} className="w-full rounded border border-zinc-200 px-2 py-1.5 text-xs focus:border-primary/40 focus:outline-none" />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[11px] text-zinc-400">Type</label>
                        <select value={cat.id} onChange={(e) => updateCategory(idx, { id: e.target.value as CookieCategory })} disabled={cat.required} className="w-full rounded border border-zinc-200 px-2 py-1.5 text-xs focus:border-primary/40 focus:outline-none disabled:opacity-60">
                          {CATEGORY_PRESETS.map((p) => (
                            <option key={p.value} value={p.value}>{p.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] text-zinc-400">Description</label>
                      <input type="text" value={cat.description} onChange={(e) => updateCategory(idx, { description: e.target.value })} className="w-full rounded border border-zinc-200 px-2 py-1.5 text-xs focus:border-primary/40 focus:outline-none" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Banner Layout & Position */}
          <div className="rounded-lg border border-black/[0.06] bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">Banner Layout</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Position</label>
                  <select value={style.position} onChange={(e) => updateStyle({ position: e.target.value as BannerPosition })} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-primary/40 focus:outline-none">
                    {POSITION_OPTIONS.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Layout</label>
                  <select value={style.layout} onChange={(e) => updateStyle({ layout: e.target.value as BannerLayout })} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-primary/40 focus:outline-none">
                    {LAYOUT_OPTIONS.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Border Radius (px)</label>
                  <input type="range" min={0} max={24} value={style.borderRadius} onChange={(e) => updateStyle({ borderRadius: Number(e.target.value) })} className="w-full" />
                  <span className="text-xs text-zinc-400">{style.borderRadius}px</span>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={style.overlayEnabled} onChange={(e) => updateStyle({ overlayEnabled: e.target.checked })} className="h-4 w-4 rounded" />
                    <span className="text-sm text-zinc-600">Dark Overlay</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Banner Colors */}
          <div className="rounded-lg border border-black/[0.06] bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">Banner Colors</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">Background</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={style.bgColor} onChange={(e) => updateStyle({ bgColor: e.target.value })} className="h-8 w-8 rounded border cursor-pointer" />
                  <input type="text" value={style.bgColor} onChange={(e) => updateStyle({ bgColor: e.target.value })} className="flex-1 rounded border border-zinc-200 px-2 py-1 text-xs" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">Text Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={style.textColor} onChange={(e) => updateStyle({ textColor: e.target.value })} className="h-8 w-8 rounded border cursor-pointer" />
                  <input type="text" value={style.textColor} onChange={(e) => updateStyle({ textColor: e.target.value })} className="flex-1 rounded border border-zinc-200 px-2 py-1 text-xs" />
                </div>
              </div>
            </div>
          </div>

          {/* Button Styles */}
          <div className="rounded-lg border border-blue-100 bg-blue-50/30 p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-blue-500">Button Styles</h3>
            <div className="space-y-3">
              {/* Accept Button */}
              <div className="rounded-lg border border-zinc-100 bg-white p-3">
                <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-2">Accept Button</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Background</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={style.btnAcceptBg} onChange={(e) => updateStyle({ btnAcceptBg: e.target.value })} className="h-7 w-7 rounded border cursor-pointer" />
                      <input type="text" value={style.btnAcceptBg} onChange={(e) => updateStyle({ btnAcceptBg: e.target.value })} className="flex-1 rounded border border-zinc-200 px-2 py-1 text-xs" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Text</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={style.btnAcceptText} onChange={(e) => updateStyle({ btnAcceptText: e.target.value })} className="h-7 w-7 rounded border cursor-pointer" />
                      <input type="text" value={style.btnAcceptText} onChange={(e) => updateStyle({ btnAcceptText: e.target.value })} className="flex-1 rounded border border-zinc-200 px-2 py-1 text-xs" />
                    </div>
                  </div>
                </div>
              </div>
              {/* Reject Button */}
              <div className="rounded-lg border border-zinc-100 bg-white p-3">
                <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-2">Reject Button</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Background</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={style.btnRejectBg} onChange={(e) => updateStyle({ btnRejectBg: e.target.value })} className="h-7 w-7 rounded border cursor-pointer" />
                      <input type="text" value={style.btnRejectBg} onChange={(e) => updateStyle({ btnRejectBg: e.target.value })} className="flex-1 rounded border border-zinc-200 px-2 py-1 text-xs" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Text</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={style.btnRejectText} onChange={(e) => updateStyle({ btnRejectText: e.target.value })} className="h-7 w-7 rounded border cursor-pointer" />
                      <input type="text" value={style.btnRejectText} onChange={(e) => updateStyle({ btnRejectText: e.target.value })} className="flex-1 rounded border border-zinc-200 px-2 py-1 text-xs" />
                    </div>
                  </div>
                </div>
              </div>
              {/* Preview mini-buttons */}
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[10px] text-zinc-400">Preview:</span>
                <button type="button" style={{ padding: "5px 14px", border: "none", borderRadius: style.borderRadius, background: style.btnAcceptBg, color: style.btnAcceptText, fontWeight: 600, cursor: "default", fontSize: 11 }}>
                  Accept All
                </button>
                <button type="button" style={{ padding: "5px 14px", border: `1px solid ${style.btnRejectText}`, borderRadius: style.borderRadius, background: style.btnRejectBg, color: style.btnRejectText, cursor: "default", fontSize: 11 }}>
                  Reject All
                </button>
              </div>
            </div>
          </div>

          {/* Save */}
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate("/cookies")}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim() || !domain.trim()} className="flex-1">
              {saving ? "Saving..." : isEditing ? "Update Banner" : "Create Banner"}
            </Button>
          </div>
        </div>

        {/* ---- Right: Sticky Live Preview ---- */}
        <div className="hidden lg:block">
          <div className="sticky top-0">
            {/* Preview mode toggle */}
            <div className="mb-3 flex items-center justify-center gap-1 rounded-lg border border-black/[0.06] bg-white p-1.5 shadow-sm">
              <button
                onClick={() => setPreviewMode("desktop")}
                className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-medium transition ${
                  !isMobile ? "bg-primary text-white" : "text-foreground/50 hover:bg-zinc-100"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </button>
              <button
                onClick={() => setPreviewMode("mobile")}
                className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-medium transition ${
                  isMobile ? "bg-primary text-white" : "text-foreground/50 hover:bg-zinc-100"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </button>
            </div>

            {/* Preview frame */}
            <div className="flex justify-center">
              <div
                className="flex flex-col overflow-hidden border border-zinc-200 bg-zinc-100 transition-all duration-300"
                style={{
                  width: isMobile ? 320 : "100%",
                  height: isMobile ? 620 : "calc(100vh - 180px)",
                  minHeight: 460,
                  maxHeight: isMobile ? 620 : 680,
                  borderRadius: isMobile ? 32 : 12,
                  boxShadow: isMobile
                    ? "0 8px 40px rgba(0,0,0,0.15), inset 0 0 0 3px #1a1a1a"
                    : "0 2px 8px rgba(0,0,0,0.06)",
                }}
              >
                {/* Notch / Browser bar */}
                {isMobile ? (
                  <div className="relative shrink-0 bg-zinc-900 px-4 py-2 flex items-center justify-between">
                    <span className="text-[10px] text-zinc-400">9:41</span>
                    <div className="absolute left-1/2 -translate-x-1/2 top-1 h-5 w-24 rounded-full bg-black" />
                    <div className="flex gap-1">
                      <div className="text-[10px] text-zinc-400">5G</div>
                      <div className="h-3 w-5 rounded-sm border border-zinc-400" />
                    </div>
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-3 py-2">
                    <div className="flex gap-1.5">
                      <div className="h-2.5 w-2.5 rounded-full bg-red-400" />
                      <div className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                      <div className="h-2.5 w-2.5 rounded-full bg-green-400" />
                    </div>
                    <div className="flex-1 rounded bg-zinc-100 px-3 py-1 text-[11px] text-zinc-400 text-center">
                      {domain || "www.example.com"}
                    </div>
                  </div>
                )}

                {/* Fake page content */}
                <div className="relative flex-1 overflow-hidden bg-white" style={{ padding: isMobile ? 12 : 20 }}>
                  {isMobile ? (
                    <>
                      <div className="h-3 w-20 rounded bg-zinc-200 mb-3" />
                      <div className="h-2 w-full rounded bg-zinc-100 mb-1.5" />
                      <div className="h-2 w-3/4 rounded bg-zinc-100 mb-4" />
                      <div className="h-24 rounded-lg bg-zinc-100 mb-3" />
                      <div className="h-2 w-full rounded bg-zinc-100 mb-1.5" />
                      <div className="h-2 w-5/6 rounded bg-zinc-100 mb-1.5" />
                      <div className="h-2 w-2/3 rounded bg-zinc-100 mb-4" />
                      <div className="h-16 rounded-lg bg-zinc-100 mb-3" />
                      <div className="h-2 w-full rounded bg-zinc-100 mb-1.5" />
                      <div className="h-2 w-1/2 rounded bg-zinc-100" />
                    </>
                  ) : (
                    <>
                      <div className="h-4 w-32 rounded bg-zinc-200 mb-4" />
                      <div className="h-3 w-full rounded bg-zinc-100 mb-2" />
                      <div className="h-3 w-3/4 rounded bg-zinc-100 mb-2" />
                      <div className="h-3 w-5/6 rounded bg-zinc-100 mb-6" />
                      <div className="h-32 rounded-lg bg-zinc-100 mb-4" />
                      <div className="h-3 w-full rounded bg-zinc-100 mb-2" />
                      <div className="h-3 w-2/3 rounded bg-zinc-100" />
                    </>
                  )}

                  {/* Overlay */}
                  {style.overlayEnabled && <div className="absolute inset-0 bg-black/50" />}

                  {/* Cookie Banner */}
                  <div style={getPreviewBannerStyle()}>
                    {/* Org branding row */}
                    {(orgLogo || orgName) && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                        {orgLogo && (
                          <img src={orgLogo} alt="" style={{ width: isMobile ? 22 : 26, height: isMobile ? 22 : 26, borderRadius: 5, objectFit: "contain" }} />
                        )}
                        {orgName && (
                          <span style={{ fontWeight: 600, fontSize: isMobile ? 10 : 12, opacity: 0.65 }}>{orgName}</span>
                        )}
                      </div>
                    )}
                    <div style={{ fontWeight: 700, fontSize: isMobile ? 14 : 15, marginBottom: 6 }}>
                      {heading}
                    </div>
                    <p style={{ opacity: 0.85, marginBottom: 10, lineHeight: 1.5, fontSize: isMobile ? 11 : 12 }}>
                      {isMobile
                        ? (description.length > 80 ? description.slice(0, 80) + "..." : description)
                        : (description.length > 140 ? description.slice(0, 140) + "..." : description)}
                    </p>

                    {/* Category toggles */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: isMobile ? 6 : 10, marginBottom: 10 }}>
                      {categories.filter(c => !c.required).map((cat) => (
                        <label key={cat.id} style={{ display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer", fontSize: isMobile ? 10 : 11 }}>
                          <input type="checkbox" defaultChecked={cat.enabled} style={{ accentColor: style.btnAcceptBg, width: isMobile ? 12 : 14, height: isMobile ? 12 : 14 }} />
                          <span>{cat.label}</span>
                        </label>
                      ))}
                    </div>

                    {/* Buttons */}
                    <div style={{ display: "flex", gap: isMobile ? 6 : 8, flexWrap: "wrap", alignItems: "center" }}>
                      <button style={{
                        padding: isMobile ? "6px 14px" : "7px 18px",
                        border: "none",
                        borderRadius: style.borderRadius,
                        background: style.btnAcceptBg,
                        color: style.btnAcceptText,
                        fontWeight: 600,
                        cursor: "pointer",
                        fontSize: isMobile ? 11 : 12,
                      }}>
                        Accept All
                      </button>
                      <button style={{
                        padding: isMobile ? "6px 14px" : "7px 18px",
                        border: `1px solid ${style.btnRejectText}`,
                        borderRadius: style.borderRadius,
                        background: style.btnRejectBg,
                        color: style.btnRejectText,
                        cursor: "pointer",
                        fontSize: isMobile ? 11 : 12,
                      }}>
                        Reject All
                      </button>
                      <button style={{
                        padding: isMobile ? "6px 8px" : "7px 12px",
                        border: "none",
                        background: "transparent",
                        color: style.btnSettingsText,
                        cursor: "pointer",
                        fontSize: isMobile ? 10 : 11,
                        textDecoration: "underline",
                      }}>
                        Preferences
                      </button>
                    </div>
                  </div>
                </div>

                {/* Mobile home indicator */}
                {isMobile && (
                  <div className="absolute bottom-1 left-1/2 -translate-x-1/2 h-1 w-28 rounded-full bg-zinc-300" />
                )}
              </div>
            </div>

            <p className="mt-2 text-center text-[11px] text-foreground/30">
              {isMobile ? "Mobile view" : "Desktop view"} &middot; Banner is responsive
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
