import { useState, useCallback, useEffect, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { noticeApi, noticeTemplateApi } from "@/api/notice-api";
import { purposeApi } from "@/api/consent-api";
import type {
  CreateNoticeRequest,
  UpdateNoticeRequest,
  BrandingConfig,
  NoticePurposeConfig,
  CustomField,
  CustomFieldType,
} from "@/types/notice";
import type { ConsentPurpose } from "@/types/consent";
import {
  Shield,
  ShieldCheck,
  Lock,
  Key,
  Fingerprint,
  Eye,
  FileText,
  UserCheck,
  Building2,
  Scale,
  Globe,
  BookOpen,
  ImagePlus,
  X,
  GripVertical,
  Smartphone,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const LANGUAGE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ml", label: "Malayalam" },
  { value: "hi", label: "Hindi" },
  { value: "ta", label: "Tamil" },
  { value: "kn", label: "Kannada" },
];

const ICON_OPTIONS: readonly { name: string; Icon: LucideIcon; label: string }[] = [
  { name: "shield", Icon: Shield, label: "Shield" },
  { name: "shield-check", Icon: ShieldCheck, label: "Verified" },
  { name: "lock", Icon: Lock, label: "Lock" },
  { name: "key", Icon: Key, label: "Key" },
  { name: "fingerprint", Icon: Fingerprint, label: "Fingerprint" },
  { name: "eye", Icon: Eye, label: "Eye" },
  { name: "file-text", Icon: FileText, label: "Document" },
  { name: "user-check", Icon: UserCheck, label: "User" },
  { name: "building", Icon: Building2, label: "Building" },
  { name: "scale", Icon: Scale, label: "Legal" },
  { name: "globe", Icon: Globe, label: "Globe" },
  { name: "book-open", Icon: BookOpen, label: "Book" },
];

export function NoticeFormPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Template mode: creating/editing a template instead of a notice
  const isTemplateMode = searchParams.get("mode") === "template" || location.pathname.includes("/templates/");
  // Pre-fill from an existing template
  const fromTemplateId = searchParams.get("fromTemplate");

  const [loading, setLoading] = useState(isEditing || Boolean(fromTemplateId));
  const [saving, setSaving] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [language, setLanguage] = useState("en");
  const [productCode, setProductCode] = useState("");
  const [journeyCode, setJourneyCode] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#006B3F");
  const [selectedIcon, setSelectedIcon] = useState("shield");
  const [orgName, setOrgName] = useState("");

  // Purpose linking
  const [availablePurposes, setAvailablePurposes] = useState<readonly ConsentPurpose[]>([]);
  const [linkedPurposes, setLinkedPurposes] = useState<NoticePurposeConfig[]>([]);
  const [purposesLoading, setPurposesLoading] = useState(true);

  // Custom form fields
  const [customFields, setCustomFields] = useState<CustomField[]>([]);

  // Settings panel
  const [showSettings, setShowSettings] = useState(false);

  // Preview: track which purposes are expanded to show detailed description
  const [expandedPurposes, setExpandedPurposes] = useState<Set<string>>(new Set());

  // Load available purposes
  useEffect(() => {
    purposeApi
      .getPurposes({ page: 0, size: 100 })
      .then((result) => {
        if (result.success && result.data) {
          const items = result.data.content ?? [];
          setAvailablePurposes(items);
        }
      })
      .finally(() => setPurposesLoading(false));
  }, []);

  // Populate form fields from a notice or template object
  const populateForm = useCallback((notice: import("@/types/notice").PrivacyNotice, clearCode = false) => {
    setCode(clearCode ? "" : notice.code);
    setTitle(notice.title.replace(" (Template)", ""));
    setContent(notice.content);
    setLanguage(notice.language);
    setProductCode(notice.productCode ?? "");
    setJourneyCode(notice.journeyCode ?? "");
    setCoverImage(notice.coverImageUrl ?? "");
    if (notice.brandingConfig) {
      try {
        const branding = JSON.parse(notice.brandingConfig) as BrandingConfig;
        setLogoUrl(branding.logoUrl ?? "");
        setPrimaryColor(branding.primaryColor ?? "#006B3F");
        setSelectedIcon(branding.iconName ?? "shield");
        setOrgName(branding.organizationName ?? "");
      } catch { /* ignore */ }
    }
    if (notice.purposeConfig) {
      try {
        setLinkedPurposes(JSON.parse(notice.purposeConfig) as NoticePurposeConfig[]);
      } catch { /* ignore */ }
    }
    if (notice.fieldsConfig) {
      try {
        setCustomFields(JSON.parse(notice.fieldsConfig) as CustomField[]);
      } catch { /* ignore */ }
    }
  }, []);

  // Load existing notice or template for edit mode
  useEffect(() => {
    if (!id && !fromTemplateId) return;

    const loadData = async () => {
      if (id && isTemplateMode) {
        // Editing an existing template
        const result = await noticeTemplateApi.getTemplate(id);
        if (result.success && result.data) {
          populateForm(result.data);
        } else {
          setError(result.error ?? "Failed to load template.");
        }
      } else if (id) {
        // Editing an existing notice
        const result = await noticeApi.getNotice(id);
        if (result.success && result.data) {
          populateForm(result.data);
        } else {
          setError(result.error ?? "Failed to load notice.");
        }
      } else if (fromTemplateId) {
        // Creating a new notice from a template — pre-fill but clear code
        const result = await noticeTemplateApi.getTemplate(fromTemplateId);
        if (result.success && result.data) {
          populateForm(result.data, true);
        }
      }
      setLoading(false);
    };

    loadData().catch(() => { setError("Failed to load data."); setLoading(false); });
  }, [id, fromTemplateId, isTemplateMode, populateForm]);

  // Auto-populate org name & logo from Settings for new notices/templates
  useEffect(() => {
    if (isEditing || fromTemplateId) return; // only for brand-new forms
    try {
      const raw = localStorage.getItem("dpcms_settings_org");
      if (raw) {
        const org = JSON.parse(raw) as { orgName?: string; orgLogo?: string };
        if (org.orgName && !orgName) setOrgName(org.orgName);
        if (org.orgLogo && !logoUrl) setLogoUrl(org.orgLogo);
      }
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, fromTemplateId]);

  // Cover image upload
  const handleCoverUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCoverImage(reader.result as string);
    reader.readAsDataURL(file);
  }, []);

  const handleCoverDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files[0];
    if (!file?.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setCoverImage(reader.result as string);
    reader.readAsDataURL(file);
  }, []);

  // Logo upload
  const handleLogoUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(reader.result as string);
    reader.readAsDataURL(file);
  }, []);

  // Purpose management
  const togglePurpose = (purposeId: string) => {
    setLinkedPurposes((prev) => {
      const exists = prev.find((p) => p.purposeId === purposeId);
      if (exists) return prev.filter((p) => p.purposeId !== purposeId);
      return [...prev, { purposeId, isRequired: false, displayOrder: prev.length }];
    });
  };

  const toggleRequired = (purposeId: string) => {
    setLinkedPurposes((prev) =>
      prev.map((p) =>
        p.purposeId === purposeId ? { ...p, isRequired: !p.isRequired } : p,
      ),
    );
  };

  // Build common request payload
  const buildPayload = useCallback(() => {
    const brandingConfig: BrandingConfig = {
      logoUrl: logoUrl || null,
      primaryColor: primaryColor || null,
      fontFamily: null,
      iconName: selectedIcon,
      organizationName: orgName || null,
    };
    return {
      brandingConfig,
      createData: {
        code, title, content, language,
        productCode: productCode || undefined,
        journeyCode: journeyCode || undefined,
        brandingConfig,
        purposeConfig: JSON.stringify(linkedPurposes),
        fieldsConfig: customFields.length > 0 ? JSON.stringify(customFields) : undefined,
        coverImageUrl: coverImage || undefined,
      } as CreateNoticeRequest,
      updateData: {
        title, content, language,
        productCode: productCode || undefined,
        journeyCode: journeyCode || undefined,
        brandingConfig,
        purposeConfig: JSON.stringify(linkedPurposes),
        fieldsConfig: customFields.length > 0 ? JSON.stringify(customFields) : undefined,
        coverImageUrl: coverImage || undefined,
      } as UpdateNoticeRequest,
    };
  }, [code, title, content, language, productCode, journeyCode, logoUrl, primaryColor, selectedIcon, orgName, linkedPurposes, coverImage]);

  // Submit (create/update notice or template)
  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      if (!code.trim() || !title.trim() || !content.trim()) {
        setError("Code, Title, and Content are required.");
        return;
      }
      setSaving(true);
      const { createData, updateData } = buildPayload();
      try {
        if (isTemplateMode) {
          if (isEditing && id) {
            const result = await noticeTemplateApi.updateTemplate(id, updateData);
            if (!result.success) { setError(result.error ?? "Failed to update template."); setSaving(false); return; }
          } else {
            const result = await noticeTemplateApi.createTemplate(createData);
            if (!result.success) { setError(result.error ?? "Failed to create template."); setSaving(false); return; }
          }
          navigate("/notices/templates");
        } else {
          if (isEditing && id) {
            const result = await noticeApi.updateNotice(id, updateData);
            if (!result.success) { setError(result.error ?? "Failed to update notice."); setSaving(false); return; }
          } else {
            const result = await noticeApi.createNotice(createData);
            if (!result.success) { setError(result.error ?? "Failed to create notice."); setSaving(false); return; }
          }
          navigate("/notices");
        }
      } catch {
        setError("An unexpected error occurred.");
        setSaving(false);
      }
    },
    [code, title, content, buildPayload, isEditing, id, isTemplateMode, navigate],
  );

  // Save current form as a template (from notice creation)
  const handleSaveAsTemplate = useCallback(
    async () => {
      setError(null);
      if (!code.trim() || !title.trim() || !content.trim()) {
        setError("Code, Title, and Content are required to save as template.");
        return;
      }
      setSavingTemplate(true);
      const { createData } = buildPayload();
      try {
        const tplData: CreateNoticeRequest = {
          ...createData,
          code: `TPL_${createData.code}`,
          title: `${createData.title}`,
        };
        const result = await noticeTemplateApi.createTemplate(tplData);
        if (!result.success) {
          setError(result.error ?? "Failed to save as template.");
        } else {
          navigate("/notices/templates");
        }
      } catch {
        setError("An unexpected error occurred.");
      } finally {
        setSavingTemplate(false);
      }
    },
    [code, title, content, buildPayload, navigate],
  );

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading notice..." />
      </div>
    );
  }

  const langLabel = LANGUAGE_OPTIONS.find((l) => l.value === language)?.label ?? language;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title={
          isTemplateMode
            ? isEditing ? "Edit Template" : "Create Template"
            : fromTemplateId
              ? "Create Notice from Template"
              : isEditing ? "Edit Privacy Notice" : "Create Privacy Notice"
        }
        description={
          isTemplateMode
            ? isEditing ? `Editing template: ${code}` : "Create a reusable notice template."
            : fromTemplateId
              ? "Pre-filled from template. Change the code and customize."
              : isEditing ? `Editing: ${code}` : "Design your privacy notice with a live mobile preview."
        }
        actions={
          <Button variant="outline" onClick={() => navigate(isTemplateMode ? "/notices/templates" : "/notices")}>
            Cancel
          </Button>
        }
      />

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-5">
        {/* ═══════════════════ Builder Column ═══════════════════ */}
        <form onSubmit={handleSubmit} className="space-y-5 xl:col-span-3">

          {/* ── Cover Image ── */}
          <div
            className="group relative cursor-pointer overflow-hidden rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 transition-colors hover:border-primary/50 hover:bg-zinc-100/50"
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onDrop={handleCoverDrop}
            onClick={() => coverInputRef.current?.click()}
          >
            {coverImage ? (
              <div className="relative">
                <img src={coverImage} alt="Cover" className="w-full object-cover" style={{ height: 200 }} />
                <div
                  className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100"
                >
                  <span className="rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-zinc-700">
                    Change Cover
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setCoverImage(""); }}
                  className="absolute right-3 top-3 rounded-full bg-black/50 p-1.5 text-white transition-colors hover:bg-black/70"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-zinc-400">
                <div className="rounded-full bg-zinc-200/60 p-4">
                  <ImagePlus className="h-8 w-8" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-zinc-600">Add a cover image</p>
                  <p className="text-xs text-zinc-400">Click or drag and drop an image</p>
                </div>
              </div>
            )}
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleCoverUpload}
            />
          </div>

          {/* ── Organization Identity ── */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold text-zinc-700">Organization Identity</h3>
            <div className="flex items-start gap-5">
              {/* Logo Upload */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className="group relative flex cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 transition-colors hover:border-primary/50"
                  style={{ width: 80, height: 80 }}
                  onClick={() => logoInputRef.current?.click()}
                >
                  {logoUrl ? (
                    <>
                      <img
                        src={logoUrl}
                        alt="Logo"
                        className="h-full w-full object-contain p-2"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/40 group-hover:opacity-100">
                        <span className="text-xs font-medium text-white">Change</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-zinc-400">
                      <ImagePlus className="h-5 w-5" />
                      <span className="text-xs">Logo</span>
                    </div>
                  )}
                </div>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl("")}
                    className="text-xs text-zinc-400 hover:text-red-500"
                  >
                    Remove
                  </button>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </div>

              {/* Org Name */}
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g., Kerala State Co-operative Bank"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary/20"
                />
                <p className="mt-1.5 text-xs text-zinc-400">
                  Displayed in the consent form header alongside your logo.
                </p>
              </div>
            </div>
          </div>

          {/* ── Title Card (Google Forms style with accent bar) ── */}
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div style={{ height: 10, backgroundColor: primaryColor }} />
            <div className="p-6">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Untitled Privacy Notice"
                className="w-full border-0 border-b-2 border-transparent bg-transparent text-2xl font-bold text-zinc-900 placeholder-zinc-300 outline-none transition-colors focus:border-primary/40"
              />
              <div className="mt-5 grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Notice Code *</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    disabled={isEditing}
                    placeholder="PRIVACY_NOTICE_V1"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary/20"
                  >
                    {LANGUAGE_OPTIONS.map((l) => (
                      <option key={l.value} value={l.value}>{l.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Icon Picker */}
              <div className="mt-5">
                <label className="mb-2 block text-xs font-medium text-zinc-500">Notice Icon</label>
                <div className="flex flex-wrap gap-2">
                  {ICON_OPTIONS.map((opt) => {
                    const isSelected = selectedIcon === opt.name;
                    return (
                      <button
                        key={opt.name}
                        type="button"
                        onClick={() => setSelectedIcon(opt.name)}
                        className={`rounded-lg border p-2.5 transition-all ${
                          isSelected
                            ? "border-primary/50 bg-primary/10 text-primary shadow-sm"
                            : "border-zinc-200 text-zinc-400 hover:border-zinc-300 hover:text-zinc-600"
                        }`}
                        title={opt.label}
                      >
                        <opt.Icon className="h-5 w-5" />
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-zinc-400">
                  {ICON_OPTIONS.find((i) => i.name === selectedIcon)?.label ?? "Shield"}
                </p>
              </div>
            </div>
          </div>

          {/* ── Notice Content ── */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-700">Notice Content *</h3>
              <span className="text-xs text-zinc-400">Supports plain text. HTML tags allowed.</span>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write the privacy notice content here...&#10;&#10;Explain what data you collect, how it is processed, and the rights of the data principal under DPDP Act 2023."
              rows={14}
              className="w-full resize-y rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm leading-relaxed text-zinc-700 transition-colors placeholder:text-zinc-300 focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>

          {/* ── Data Processing Purposes ── */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-zinc-700">Data Processing Purposes</h3>
            <p className="mt-1 text-xs text-zinc-400">
              Link purposes to this notice. Mark as required if user must consent.
            </p>

            {purposesLoading ? (
              <p className="mt-4 text-sm text-zinc-400">Loading purposes...</p>
            ) : availablePurposes.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center">
                <p className="text-sm text-zinc-500">No purposes created yet.</p>
                <button
                  type="button"
                  onClick={() => navigate("/consent/purposes")}
                  className="mt-2 text-sm font-medium text-primary underline hover:no-underline"
                >
                  Create a purpose first
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {availablePurposes.map((purpose) => {
                  const linked = linkedPurposes.find((p) => p.purposeId === purpose.id);
                  const isLinked = Boolean(linked);
                  return (
                    <div
                      key={purpose.id}
                      className={`rounded-lg border p-4 transition-all ${
                        isLinked
                          ? "border-primary/30 bg-emerald-50/50 shadow-sm"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {isLinked && (
                          <GripVertical className="mt-0.5 h-4 w-4 flex-shrink-0 cursor-grab text-zinc-300" />
                        )}
                        <input
                          type="checkbox"
                          id={`p-${purpose.id}`}
                          checked={isLinked}
                          onChange={() => togglePurpose(purpose.id)}
                          className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-primary focus:ring-primary/20"
                        />
                        <label htmlFor={`p-${purpose.id}`} className="min-w-0 flex-1 cursor-pointer">
                          <span className="text-sm font-medium text-zinc-800">{purpose.name}</span>
                          <span className="ml-2 text-xs text-zinc-400">({purpose.code})</span>
                          {purpose.description && (
                            <p className="mt-0.5 text-xs text-zinc-500 line-clamp-2">
                              {purpose.description}
                            </p>
                          )}
                        </label>
                      </div>
                      {isLinked && (
                        <div className="ml-10 mt-3 flex items-center gap-2 rounded-md bg-white/80 px-3 py-2">
                          <input
                            type="checkbox"
                            id={`req-${purpose.id}`}
                            checked={linked?.isRequired ?? false}
                            onChange={() => toggleRequired(purpose.id)}
                            className="h-3.5 w-3.5 rounded border-zinc-300 text-red-500 focus:ring-red-400"
                          />
                          <label htmlFor={`req-${purpose.id}`} className="text-xs text-zinc-600">
                            Required &mdash; user must accept to proceed
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
                {linkedPurposes.length > 0 && (
                  <p className="pt-2 text-xs text-zinc-500">
                    {linkedPurposes.length} purpose{linkedPurposes.length !== 1 ? "s" : ""} linked
                    {" \u00b7 "}
                    {linkedPurposes.filter((p) => p.isRequired).length} required
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ── Settings & Branding (collapsible) ── */}
          <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
            <button
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              className="flex w-full items-center justify-between p-6 text-left"
            >
              <div>
                <h3 className="text-sm font-semibold text-zinc-700">Settings & Branding</h3>
                <p className="mt-0.5 text-xs text-zinc-400">Product, journey, logo, and color settings</p>
              </div>
              {showSettings ? (
                <ChevronUp className="h-5 w-5 text-zinc-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-zinc-400" />
              )}
            </button>
            {showSettings && (
              <div className="border-t border-zinc-100 px-6 pb-6 pt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-500">Product Code</label>
                    <input
                      type="text"
                      value={productCode}
                      onChange={(e) => setProductCode(e.target.value)}
                      placeholder="SAVINGS_ACCT"
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-500">Journey Code</label>
                    <input
                      type="text"
                      value={journeyCode}
                      onChange={(e) => setJourneyCode(e.target.value)}
                      placeholder="ONBOARDING"
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary/20"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="mb-1 block text-xs font-medium text-zinc-500">Brand Color</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-10 w-10 cursor-pointer rounded-lg border border-zinc-200"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-32 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary/20"
                    />
                    <div className="h-10 flex-1 rounded-lg" style={{ backgroundColor: primaryColor, opacity: 0.15 }} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Custom Data Collection Fields ── */}
          <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-700">Data Collection Fields</h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Add fields to collect information from data principals (name, email, etc.)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const newField: CustomField = {
                      id: crypto.randomUUID?.() ?? `f_${Date.now()}`,
                      label: "",
                      type: "text",
                      placeholder: "",
                      required: false,
                    };
                    setCustomFields((prev) => [...prev, newField]);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
                >
                  <span className="text-lg leading-none">+</span>
                  Add Field
                </button>
              </div>

              {customFields.length === 0 && (
                <div className="mt-4 rounded-lg border border-dashed border-zinc-200 bg-zinc-50/50 py-6 text-center text-xs text-zinc-400">
                  No custom fields added. Click "Add Field" to collect data from users.
                </div>
              )}

              {customFields.length > 0 && (
                <div className="mt-4 space-y-3">
                  {customFields.map((field, idx) => (
                    <div
                      key={field.id}
                      className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-500">
                          Field {idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setCustomFields((prev) => {
                                  const arr = [...prev];
                                  [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                  return arr;
                                });
                              }}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600"
                              title="Move up"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {idx < customFields.length - 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setCustomFields((prev) => {
                                  const arr = [...prev];
                                  [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                                  return arr;
                                });
                              }}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600"
                              title="Move down"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setCustomFields((prev) => prev.filter((f) => f.id !== field.id))}
                            className="rounded p-1 text-red-400 hover:bg-red-50 hover:text-red-600"
                            title="Remove field"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {/* Label */}
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-500">Label *</label>
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) =>
                              setCustomFields((prev) =>
                                prev.map((f) => f.id === field.id ? { ...f, label: e.target.value } : f),
                              )
                            }
                            placeholder="e.g., Full Name"
                            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                          />
                        </div>

                        {/* Type */}
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-500">Field Type</label>
                          <select
                            value={field.type}
                            onChange={(e) =>
                              setCustomFields((prev) =>
                                prev.map((f) => f.id === field.id ? { ...f, type: e.target.value as CustomFieldType } : f),
                              )
                            }
                            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                          >
                            <option value="text">Text</option>
                            <option value="number">Number</option>
                            <option value="email">Email</option>
                            <option value="phone">Phone</option>
                            <option value="date">Date</option>
                            <option value="textarea">Long Text</option>
                            <option value="select">Dropdown</option>
                          </select>
                        </div>

                        {/* Placeholder */}
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-500">Placeholder</label>
                          <input
                            type="text"
                            value={field.placeholder}
                            onChange={(e) =>
                              setCustomFields((prev) =>
                                prev.map((f) => f.id === field.id ? { ...f, placeholder: e.target.value } : f),
                              )
                            }
                            placeholder="e.g., Enter your full name"
                            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                          />
                        </div>

                        {/* Required toggle */}
                        <div className="flex items-end pb-1">
                          <label className="flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(e) =>
                                setCustomFields((prev) =>
                                  prev.map((f) => f.id === field.id ? { ...f, required: e.target.checked } : f),
                                )
                              }
                              className="h-4 w-4 rounded border-zinc-300"
                              style={{ accentColor: primaryColor }}
                            />
                            <span className="text-sm text-zinc-600">Required</span>
                          </label>
                        </div>
                      </div>

                      {/* Dropdown options */}
                      {field.type === "select" && (
                        <div className="mt-3">
                          <label className="mb-1 block text-xs font-medium text-zinc-500">
                            Options (one per line)
                          </label>
                          <textarea
                            value={(field.options ?? []).map((o) => o.label).join("\n")}
                            onChange={(e) => {
                              const lines = e.target.value.split("\n");
                              const options = lines.map((line) => ({
                                label: line,
                                value: line.toLowerCase().replace(/\s+/g, "_"),
                              }));
                              setCustomFields((prev) =>
                                prev.map((f) => f.id === field.id ? { ...f, options } : f),
                              );
                            }}
                            rows={3}
                            placeholder={"Option 1\nOption 2\nOption 3"}
                            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── Save Buttons ── */}
          <div className="flex gap-3 pb-8">
            <Button variant="outline" type="button" onClick={() => navigate(isTemplateMode ? "/notices/templates" : "/notices")}>
              Cancel
            </Button>

            {/* Save as Template — only show when creating/editing a notice (not in template mode) */}
            {!isTemplateMode && (
              <Button
                type="button"
                variant="outline"
                onClick={handleSaveAsTemplate}
                disabled={savingTemplate || saving}
                className="border-primary/30 text-primary hover:bg-primary/5"
              >
                {savingTemplate ? "Saving..." : "Save as Template"}
              </Button>
            )}

            <Button
              type="submit"
              className="flex-1 bg-primary hover:bg-primary/85"
              disabled={saving || savingTemplate}
            >
              {saving
                ? "Saving..."
                : isTemplateMode
                  ? isEditing ? "Update Template" : "Create Template"
                  : isEditing ? "Update Notice" : "Create Notice"
              }
            </Button>
          </div>
        </form>

        {/* ═══════════════════ Phone Mockup Preview ═══════════════════ */}
        <div className="xl:col-span-2">
          <div className="sticky" style={{ top: "5rem" }}>
            <div className="mb-4 flex items-center justify-center gap-2 text-sm font-medium text-zinc-400">
              <Smartphone className="h-4 w-4" />
              <span>Live Preview</span>
            </div>

            {/* iPhone Frame */}
            <div
              style={{
                margin: "0 auto",
                width: 300,
                height: 620,
                borderRadius: 44,
                border: "10px solid #1d1d1f",
                backgroundColor: "#f9fafb",
                position: "relative",
                overflow: "hidden",
                boxShadow: "0 25px 60px -12px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05)",
              }}
            >
              {/* Dynamic Island */}
              <div
                style={{
                  position: "absolute",
                  top: 10,
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: 90,
                  height: 24,
                  backgroundColor: "#1d1d1f",
                  borderRadius: 20,
                  zIndex: 10,
                }}
              />

              {/* Status Bar */}
              <div
                style={{
                  height: 54,
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  padding: "0 24px 6px",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#1d1d1f",
                }}
              >
                <span>9:41</span>
                <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                  {/* Signal bars */}
                  <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
                    <rect x="0" y="7" width="3" height="4" rx="0.5" fill="#1d1d1f" />
                    <rect x="4.5" y="5" width="3" height="6" rx="0.5" fill="#1d1d1f" />
                    <rect x="9" y="2" width="3" height="9" rx="0.5" fill="#1d1d1f" />
                    <rect x="13" y="0" width="3" height="11" rx="0.5" fill="#1d1d1f" />
                  </svg>
                  {/* Battery */}
                  <svg width="22" height="11" viewBox="0 0 22 11" fill="none">
                    <rect x="0.5" y="0.5" width="18" height="10" rx="2" stroke="#1d1d1f" strokeWidth="1" />
                    <rect x="19" y="3" width="2.5" height="5" rx="1" fill="#1d1d1f" opacity="0.4" />
                    <rect x="2" y="2" width="13" height="7" rx="1" fill="#34c759" />
                  </svg>
                </div>
              </div>

              {/* Screen Content */}
              <div
                style={{
                  height: "calc(100% - 54px - 24px)",
                  overflowY: "auto",
                  backgroundColor: "#ffffff",
                }}
              >
                {/* Cover Image */}
                {coverImage && (
                  <div style={{ width: "100%", height: 130, overflow: "hidden" }}>
                    <img
                      src={coverImage}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  </div>
                )}

                {/* Header */}
                <div style={{ padding: "14px 16px 0" }}>
                  {/* Org bar */}
                  {(logoUrl || orgName) && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 10,
                        paddingBottom: 10,
                        borderBottom: "1px solid #f4f4f5",
                      }}
                    >
                      {logoUrl && (
                        <img
                          src={logoUrl}
                          alt=""
                          style={{
                            width: 28,
                            height: 28,
                            objectFit: "contain",
                            borderRadius: 6,
                            flexShrink: 0,
                          }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = "none";
                          }}
                        />
                      )}
                      {orgName && (
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: "#3f3f46",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {orgName}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Notice title row */}
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        backgroundColor: `${primaryColor}18`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {(() => {
                        const opt = ICON_OPTIONS.find((i) => i.name === selectedIcon);
                        const IconComp = opt?.Icon ?? Shield;
                        return <IconComp style={{ width: 18, height: 18, color: primaryColor }} />;
                      })()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          color: "#18181b",
                          lineHeight: 1.3,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {title || "Untitled Notice"}
                      </div>
                      <div style={{ fontSize: 10, color: "#a1a1aa", marginTop: 2 }}>
                        Version 1 &middot; {langLabel}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Privacy Notice Section */}
                <div style={{ padding: "12px 16px 0" }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "#71717a",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      marginBottom: 6,
                    }}
                  >
                    Privacy Notice
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      lineHeight: 1.7,
                      color: "#52525b",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      maxHeight: 120,
                      overflow: "hidden",
                      maskImage: content.length > 200 ? "linear-gradient(to bottom, black 70%, transparent)" : undefined,
                      WebkitMaskImage: content.length > 200 ? "linear-gradient(to bottom, black 70%, transparent)" : undefined,
                    }}
                  >
                    {content || "Notice content will appear here..."}
                  </div>
                  {content.length > 200 && (
                    <div style={{ fontSize: 10, color: "#a1a1aa", marginTop: 4, textAlign: "center" }}>
                      Scroll down to read full notice
                    </div>
                  )}
                </div>

                {/* Purposes */}
                {linkedPurposes.length > 0 && (
                  <div style={{ padding: "14px 16px 0" }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "#71717a",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                        marginBottom: 8,
                      }}
                    >
                      Select Purposes
                    </div>
                    {linkedPurposes.map((lp) => {
                      const purpose = availablePurposes.find(
                        (p) => p.id === lp.purposeId,
                      );
                      if (!purpose) return null;
                      const isExpanded = expandedPurposes.has(purpose.id);
                      const hasDetail = Boolean(purpose.detailedDescription);
                      return (
                        <div
                          key={lp.purposeId}
                          style={{
                            padding: "8px 0",
                            borderBottom: "1px solid #f4f4f5",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                            <div
                              style={{
                                width: 15,
                                height: 15,
                                borderRadius: 3,
                                border: "1.5px solid #d4d4d8",
                                flexShrink: 0,
                                marginTop: 1,
                              }}
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontSize: 11,
                                  fontWeight: 500,
                                  color: "#18181b",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                  flexWrap: "wrap",
                                }}
                              >
                                {purpose.name}
                                {lp.isRequired && (
                                  <span
                                    style={{
                                      fontSize: 8,
                                      fontWeight: 700,
                                      color: "#dc2626",
                                      backgroundColor: "#fef2f2",
                                      border: "1px solid #fecaca",
                                      padding: "1px 5px",
                                      borderRadius: 4,
                                      textTransform: "uppercase",
                                      letterSpacing: "0.03em",
                                    }}
                                  >
                                    Required
                                  </span>
                                )}
                              </div>
                              {purpose.description && (
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: "#71717a",
                                    marginTop: 2,
                                    lineHeight: 1.4,
                                  }}
                                >
                                  {purpose.description}
                                </div>
                              )}
                              {/* "Read more" toggle for detailed description */}
                              {hasDetail && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedPurposes((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(purpose.id)) next.delete(purpose.id);
                                      else next.add(purpose.id);
                                      return next;
                                    })
                                  }
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 3,
                                    marginTop: 3,
                                    padding: 0,
                                    border: "none",
                                    background: "none",
                                    cursor: "pointer",
                                    fontSize: 9,
                                    fontWeight: 600,
                                    color: primaryColor,
                                  }}
                                >
                                  {isExpanded ? "▲ Hide details" : "▼ Read full purpose"}
                                </button>
                              )}
                            </div>
                          </div>
                          {/* Expanded detailed description */}
                          {hasDetail && isExpanded && (
                            <div
                              style={{
                                marginTop: 6,
                                marginLeft: 23,
                                padding: "8px 10px",
                                backgroundColor: "#fafafa",
                                borderRadius: 6,
                                border: "1px solid #f0f0f0",
                                fontSize: 9,
                                color: "#3f3f46",
                                lineHeight: 1.6,
                                whiteSpace: "pre-wrap",
                              }}
                            >
                              {purpose.detailedDescription}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Action Buttons */}
                <div
                  style={{
                    padding: "16px",
                    display: "flex",
                    gap: 8,
                    justifyContent: "flex-end",
                    marginTop: 8,
                  }}
                >
                  <button
                    type="button"
                    style={{
                      padding: "9px 18px",
                      fontSize: 12,
                      fontWeight: 500,
                      border: "1px solid #d4d4d8",
                      borderRadius: 10,
                      backgroundColor: "#fff",
                      color: "#52525b",
                      cursor: "default",
                    }}
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    style={{
                      padding: "9px 18px",
                      fontSize: 12,
                      fontWeight: 600,
                      border: "none",
                      borderRadius: 10,
                      backgroundColor: primaryColor,
                      color: "#fff",
                      cursor: "default",
                    }}
                  >
                    I Agree
                  </button>
                </div>
              </div>

              {/* Home Indicator */}
              <div
                style={{
                  position: "absolute",
                  bottom: 8,
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: 110,
                  height: 5,
                  backgroundColor: "#1d1d1f",
                  borderRadius: 3,
                }}
              />
            </div>

            {/* Device label */}
            <p className="mt-4 text-center text-xs text-zinc-400">
              Data Principal view &middot; Mobile
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
