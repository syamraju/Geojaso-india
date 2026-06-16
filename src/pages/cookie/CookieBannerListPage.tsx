import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { cookieBannerApi } from "@/api/cookie-api";
import type { CookieBanner } from "@/types/cookie";
import { Plus, Globe, ToggleLeft, ToggleRight, Trash2, Pencil, Code, Eye } from "lucide-react";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function CookieBannerListPage() {
  const navigate = useNavigate();
  const { data: banners, loading, refetch } = useApi<CookieBanner[]>(
    () => cookieBannerApi.getBanners(),
    [],
  );

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [embedId, setEmbedId] = useState<string | null>(null);

  const handleToggle = useCallback(async (id: string) => {
    setTogglingId(id);
    await cookieBannerApi.toggleBanner(id);
    refetch();
    setTogglingId(null);
  }, [refetch]);

  const handleDelete = useCallback(async (id: string) => {
    if (!confirm("Are you sure you want to delete this cookie banner?")) return;
    setDeletingId(id);
    await cookieBannerApi.deleteBanner(id);
    refetch();
    setDeletingId(null);
  }, [refetch]);

  const getEmbedScript = (banner: CookieBanner) => {
    return `<!-- DPCMS Cookie Consent Banner -->
<script>
(function(){
  var BANNER_ID = "${banner.id}";
  var CONFIG = ${JSON.stringify({
    heading: banner.heading,
    description: banner.description,
    policyUrl: banner.policyUrl,
    categories: banner.categories.map(c => ({ id: c.id, label: c.label, description: c.description, required: c.required })),
    style: banner.style,
  }, null, 2)};

  // Check if consent already given
  if(document.cookie.indexOf('dpcms_consent=')!==-1) return;

  var overlay = null;
  if(CONFIG.style.overlayEnabled){
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998';
    document.body.appendChild(overlay);
  }

  var el = document.createElement('div');
  el.id = 'dpcms-cookie-banner';
  var pos = CONFIG.style.position;
  var layout = CONFIG.style.layout;
  var posCSS = pos==='top'?'top:0;left:0;right:0;'
    :pos==='bottom'?'bottom:0;left:0;right:0;'
    :pos==='bottom-left'?'bottom:20px;left:20px;max-width:420px;'
    :pos==='bottom-right'?'bottom:20px;right:20px;max-width:420px;'
    :'top:50%;left:50%;transform:translate(-50%,-50%);max-width:520px;width:90%;';

  el.style.cssText = 'position:fixed;z-index:99999;'+posCSS
    +'background:'+CONFIG.style.bgColor+';color:'+CONFIG.style.textColor
    +';font-family:'+CONFIG.style.fontFamily
    +';border-radius:'+CONFIG.style.borderRadius+'px;padding:24px;box-shadow:0 4px 24px rgba(0,0,0,0.2)';

  var cats = CONFIG.categories.filter(function(c){return !c.required});
  var checksHTML = cats.map(function(c){
    return '<label style="display:flex;align-items:center;gap:8px;cursor:pointer">'
      +'<input type="checkbox" data-cat="'+c.id+'" style="accent-color:'+CONFIG.style.btnAcceptBg+'">'
      +'<span style="font-size:13px">'+c.label+'</span></label>';
  }).join('');

  el.innerHTML = '<div style="margin-bottom:12px"><strong style="font-size:16px">'+CONFIG.heading+'</strong></div>'
    +'<p style="font-size:13px;opacity:0.85;margin-bottom:16px;line-height:1.5">'+CONFIG.description+'</p>'
    +(cats.length?'<div id="dpcms-cats" style="display:none;margin-bottom:16px;display:flex;flex-wrap:wrap;gap:12px">'+checksHTML+'</div>':'')
    +'<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">'
    +'<button id="dpcms-accept" style="padding:8px 20px;border:none;border-radius:'+CONFIG.style.borderRadius+'px;background:'+CONFIG.style.btnAcceptBg+';color:'+CONFIG.style.btnAcceptText+';font-weight:600;cursor:pointer;font-size:13px">Accept All</button>'
    +'<button id="dpcms-reject" style="padding:8px 20px;border:1px solid currentColor;border-radius:'+CONFIG.style.borderRadius+'px;background:'+CONFIG.style.btnRejectBg+';color:'+CONFIG.style.btnRejectText+';cursor:pointer;font-size:13px">Reject All</button>'
    +'<button id="dpcms-save" style="padding:8px 20px;border:none;border-radius:'+CONFIG.style.borderRadius+'px;background:'+CONFIG.style.btnSettingsBg+';color:'+CONFIG.style.btnSettingsText+';cursor:pointer;font-size:13px;text-decoration:underline">Save Preferences</button>'
    +'<a href="'+CONFIG.policyUrl+'" target="_blank" style="font-size:12px;color:'+CONFIG.style.btnSettingsText+';margin-left:auto">Cookie Policy</a>'
    +'</div>';

  document.body.appendChild(el);

  function close(accepted){
    var cats = ['essential'];
    if(accepted){
      CONFIG.categories.forEach(function(c){cats.push(c.id)});
    } else {
      document.querySelectorAll('#dpcms-cookie-banner input[data-cat]:checked').forEach(function(cb){
        cats.push(cb.getAttribute('data-cat'));
      });
    }
    document.cookie='dpcms_consent='+cats.join(',')+';path=/;max-age=31536000;SameSite=Lax';
    el.remove();
    if(overlay) overlay.remove();
  }

  document.getElementById('dpcms-accept').onclick=function(){close(true)};
  document.getElementById('dpcms-reject').onclick=function(){close(false)};
  document.getElementById('dpcms-save').onclick=function(){close(false)};
})();
</script>`;
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const list = banners ?? [];

  return (
    <div>
      <PageHeader
        title="Cookie Consent Banners"
        description="Create and manage cookie consent popups for your websites."
        actions={
          <Button onClick={() => navigate("/cookies/new")}>
            <Plus className="mr-1.5 h-4 w-4" />
            Create Banner
          </Button>
        }
      />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-foreground">{list.length}</p>
          <p className="text-xs text-foreground/50">Total Banners</p>
        </div>
        <div className="rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-green-600">{list.filter(b => b.active).length}</p>
          <p className="text-xs text-foreground/50">Active</p>
        </div>
        <div className="rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-foreground/40">{list.filter(b => !b.active).length}</p>
          <p className="text-xs text-foreground/50">Inactive</p>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-black/[0.1] bg-white p-12 text-center">
          <Globe className="mx-auto mb-3 h-10 w-10 text-foreground/20" />
          <p className="text-foreground/50 mb-4">No cookie banners created yet.</p>
          <Button onClick={() => navigate("/cookies/new")}>
            <Plus className="mr-1.5 h-4 w-4" /> Create Your First Banner
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((banner) => (
            <div
              key={banner.id}
              className="rounded-lg border border-black/[0.06] bg-white p-5 shadow-sm transition-all hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="text-base font-semibold text-foreground">{banner.name}</h3>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        banner.active
                          ? "bg-green-100 text-green-700 border border-green-200"
                          : "bg-zinc-100 text-zinc-500 border border-zinc-200"
                      }`}
                    >
                      {banner.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-sm text-foreground/50 flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5" />
                    {banner.domain}
                  </p>
                  <p className="mt-2 text-sm text-foreground/60 line-clamp-2">{banner.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {banner.categories.map((cat) => (
                      <span
                        key={cat.id}
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          cat.required
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-zinc-50 text-zinc-600 border border-zinc-200"
                        }`}
                      >
                        {cat.label} {cat.required && "(Required)"}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-foreground/30">
                    Created {formatDate(banner.createdAt)} &middot; Updated {formatDate(banner.updatedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 ml-4">
                  <button
                    onClick={() => handleToggle(banner.id)}
                    disabled={togglingId === banner.id}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground/40 hover:bg-black/[0.04] hover:text-foreground transition"
                    title={banner.active ? "Deactivate" : "Activate"}
                  >
                    {banner.active ? (
                      <ToggleRight className="h-4 w-4 text-green-600" />
                    ) : (
                      <ToggleLeft className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    onClick={() => navigate(`/cookies/${banner.id}/edit`)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground/40 hover:bg-black/[0.04] hover:text-foreground transition"
                    title="Edit"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setEmbedId(embedId === banner.id ? null : banner.id)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                      embedId === banner.id
                        ? "bg-blue-50 text-blue-600"
                        : "text-foreground/40 hover:bg-black/[0.04] hover:text-foreground"
                    }`}
                    title="Get Embed Code"
                  >
                    <Code className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(banner.id)}
                    disabled={deletingId === banner.id}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground/40 hover:bg-red-50 hover:text-red-500 transition"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Embed Code Panel */}
              {embedId === banner.id && (
                <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-blue-800">Embed Code</p>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(getEmbedScript(banner));
                        alert("Embed code copied to clipboard!");
                      }}
                      className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 transition"
                    >
                      Copy Code
                    </button>
                  </div>
                  <p className="text-xs text-blue-600 mb-2">
                    Paste this code just before the closing <code>&lt;/body&gt;</code> tag of your website.
                  </p>
                  <pre className="overflow-auto rounded-md bg-zinc-900 p-4 text-[11px] text-green-400 max-h-60">
                    {getEmbedScript(banner)}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Consent Logs link */}
      <div className="mt-8 text-center">
        <Button variant="outline" onClick={() => navigate("/cookies/logs")}>
          <Eye className="mr-1.5 h-4 w-4" />
          View Consent Logs
        </Button>
      </div>
    </div>
  );
}
