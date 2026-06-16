import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router";
import { noticeApi } from "@/api/notice-api";
import { purposeApi, consentApi } from "@/api/consent-api";
import { noticeConsentApi } from "@/api/notice-consent-api";
import { firebaseAuth, IS_CONFIGURED as FIREBASE_READY } from "@/lib/firebase";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from "firebase/auth";
import type { NoticePurposeConfig, BrandingConfig, CustomField } from "@/types/notice";
import type { ConsentPurpose } from "@/types/consent";
import {
  Shield, ShieldCheck, Lock, Key, Fingerprint, Eye, FileText,
  UserCheck, Building2, Scale, Globe, BookOpen,
  Phone, ArrowLeft, CheckCircle2, XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/* ─── Constants ─── */

type Step = "phone" | "otp" | "consent" | "success" | "declined";

const MOCK_OTP = "123456";

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

const ICON_MAP: Record<string, LucideIcon> = {
  "shield": Shield, "shield-check": ShieldCheck, "lock": Lock, "key": Key,
  "fingerprint": Fingerprint, "eye": Eye, "file-text": FileText,
  "user-check": UserCheck, "building": Building2, "scale": Scale,
  "globe": Globe, "book-open": BookOpen,
};

/* ─── Component ─── */

export function ConsentPublicPage() {
  const [searchParams] = useSearchParams();
  const noticeId = searchParams.get("noticeId");

  // Step state
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [phoneError, setPhoneError] = useState("");
  const [otpError, setOtpError] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  // Notice data
  const [notice, setNotice] = useState<{
    id: string; code: string; title: string; content: string; coverImageUrl?: string | null;
  } | null>(null);
  const [branding, setBranding] = useState<BrandingConfig | null>(null);
  const [purposes, setPurposes] = useState<(ConsentPurpose & { isRequired: boolean })[]>([]);
  const [selectedPurposes, setSelectedPurposes] = useState<Record<string, boolean>>({});
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // ── Load notice ──
  useEffect(() => {
    if (!noticeId) { setError("No notice specified."); setLoading(false); return; }

    const load = async () => {
      const res = await noticeApi.getNotices();
      if (!res.success || !res.data) { setError("Failed to load notice."); setLoading(false); return; }

      const found = res.data.find((n) => n.code === noticeId || n.id === noticeId);
      if (!found) { setError("Notice not found."); setLoading(false); return; }

      setNotice({ id: found.id, code: found.code, title: found.title, content: found.content, coverImageUrl: found.coverImageUrl });
      if (found.brandingConfig) {
        try { setBranding(JSON.parse(found.brandingConfig)); } catch { /* ignore */ }
      }

      if (found.purposeConfig) {
        try {
          const configs = JSON.parse(found.purposeConfig) as NoticePurposeConfig[];
          const pRes = await purposeApi.getPurposes();
          if (pRes.success && pRes.data) {
            const linked = configs
              .map((c) => {
                const p = pRes.data!.content.find((x) => x.id === c.purposeId);
                return p ? { ...p, isRequired: c.isRequired } : null;
              })
              .filter(Boolean) as (ConsentPurpose & { isRequired: boolean })[];
            setPurposes(linked);
            const init: Record<string, boolean> = {};
            for (const p of linked) init[p.id] = false;
            setSelectedPurposes(init);
          }
        } catch { /* ignore */ }
      }
      if (found.fieldsConfig) {
        try {
          const fields = JSON.parse(found.fieldsConfig) as CustomField[];
          setCustomFields(fields);
          const init: Record<string, string> = {};
          for (const f of fields) init[f.id] = "";
          setFieldValues(init);
        } catch { /* ignore */ }
      }
      setLoading(false);
    };
    load();
  }, [noticeId]);

  // ── Clean up recaptcha container on unmount ──
  useEffect(() => {
    return () => {
      try { window.recaptchaVerifier?.clear(); } catch { /* ignore */ }
      window.recaptchaVerifier = undefined;
      recaptchaContainerRef.current?.remove();
      recaptchaContainerRef.current = null;
    };
  }, []);

  // ── Resend countdown ──
  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setInterval(() => setResendTimer((v) => v - 1), 1000);
    return () => clearInterval(t);
  }, [resendTimer]);

  const color = branding?.primaryColor ?? "#006B3F";
  const IconComp = ICON_MAP[branding?.iconName ?? "shield"] ?? Shield;

  /**
   * Creates a fresh RecaptchaVerifier each time to avoid
   * "reCAPTCHA has already been rendered in this element" errors.
   */
  const getRecaptchaVerifier = useCallback(() => {
    if (!firebaseAuth) return null;

    // Clear any existing verifier
    try { window.recaptchaVerifier?.clear(); } catch { /* ignore */ }
    window.recaptchaVerifier = undefined;

    // Remove old container and create a fresh one
    recaptchaContainerRef.current?.remove();
    const container = document.createElement("div");
    container.id = `recaptcha-${Date.now()}`;
    container.style.cssText = "position:fixed;bottom:0;left:0;z-index:-1;";
    document.body.appendChild(container);
    recaptchaContainerRef.current = container;

    const verifier = new RecaptchaVerifier(firebaseAuth, container, { size: "invisible" });
    window.recaptchaVerifier = verifier;
    return verifier;
  }, []);

  // ── Phone handlers ──
  const handleSendOtp = useCallback(async () => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 10) { setPhoneError("Enter a valid 10-digit number"); return; }
    setPhoneError("");
    setSending(true);

    if (FIREBASE_READY && firebaseAuth) {
      try {
        const verifier = getRecaptchaVerifier();
        if (!verifier) throw new Error("Failed to create reCAPTCHA verifier");
        // Explicitly render reCAPTCHA before sending OTP
        await verifier.render();
        const result = await signInWithPhoneNumber(
          firebaseAuth,
          `+91${digits}`,
          verifier,
        );
        setConfirmation(result);
        setStep("otp");
        setResendTimer(30);
      } catch (err) {
        const msg = (err as Error).message || "Something went wrong";
        setPhoneError(msg.replace("Firebase: ", ""));
      }
    } else {
      // Mock mode
      await new Promise((r) => setTimeout(r, 1000));
      setStep("otp");
      setResendTimer(30);
    }

    setSending(false);
  }, [phone, getRecaptchaVerifier]);

  // ── OTP handlers ──
  const handleOtpChange = (i: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[i] = value.slice(-1);
    setOtp(next);
    setOtpError("");
    if (value && i < 5) otpRefs.current[i + 1]?.focus();
  };

  const handleOtpKey = (i: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) otpRefs.current[i - 1]?.focus();
  };

  const handleVerify = useCallback(async () => {
    const entered = otp.join("");
    if (entered.length !== 6) { setOtpError("Enter all 6 digits"); return; }
    setVerifying(true);

    if (FIREBASE_READY && confirmation) {
      try {
        await confirmation.confirm(entered);
        setStep("consent");
      } catch {
        setOtpError("Invalid OTP. Please try again.");
      }
    } else {
      // Mock mode
      await new Promise((r) => setTimeout(r, 800));
      if (entered !== MOCK_OTP) {
        setOtpError("Invalid OTP. Use 123456 for testing.");
        setVerifying(false);
        return;
      }
      setStep("consent");
    }

    setVerifying(false);
  }, [otp, confirmation]);

  // ── Consent handlers ──
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const t = e.currentTarget;
    if (t.scrollHeight - t.scrollTop - t.clientHeight < 20) setHasScrolled(true);
  };

  const togglePurpose = (id: string) => {
    setSelectedPurposes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const requiredAll = purposes.filter((p) => p.isRequired).every((p) => selectedPurposes[p.id]);
  const hasAny = Object.values(selectedPurposes).some(Boolean);
  const uncheckedReq = purposes.filter((p) => p.isRequired && !selectedPurposes[p.id]).length;

  const handleGrant = useCallback(async () => {
    setSubmitting(true);
    try {
      const selected = Object.entries(selectedPurposes)
        .filter(([, checked]) => checked)
        .map(([id]) => id);

      // Build collected data with field labels as keys
      const collectedData: Record<string, string> = {};
      for (const field of customFields) {
        const val = (fieldValues[field.id] ?? "").trim();
        if (val) collectedData[field.label] = val;
      }

      await consentApi.grantConsent({
        phone: phone.replace(/\D/g, ""),
        purposes: purposes.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          isRequired: p.isRequired,
        })),
        selectedPurposeIds: selected,
        noticeId: noticeId ?? "",
        collectedData: Object.keys(collectedData).length > 0 ? collectedData : undefined,
      });

      // Log to notice consent logs for admin dashboard tracking
      const acceptedPurposes = purposes
        .filter((p) => selected.includes(p.id))
        .map((p) => ({ id: p.id, name: p.name }));
      const rejectedPurposes = purposes
        .filter((p) => !selected.includes(p.id))
        .map((p) => ({ id: p.id, name: p.name }));

      await noticeConsentApi.addLog({
        noticeId: notice?.id ?? noticeId ?? "",
        noticeTitle: notice?.title ?? "Unknown Notice",
        noticeCode: notice?.code ?? noticeId ?? "",
        dpPhone: phone.replace(/\D/g, ""),
        consentGiven: true,
        acceptedPurposes,
        rejectedPurposes,
        collectedData: Object.keys(collectedData).length > 0 ? collectedData : undefined,
      });

      setStep("success");
    } catch {
      setError("Failed to save consent. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }, [selectedPurposes, purposes, phone, noticeId, customFields, fieldValues]);

  // ── Shared header ──
  const renderHeader = () => (
    <div className="flex flex-col items-center gap-3 text-center">
      {branding?.logoUrl && (
        <img
          src={branding.logoUrl}
          alt=""
          style={{ height: 44, objectFit: "contain" }}
          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
        />
      )}
      {branding?.organizationName && (
        <p className="text-sm font-semibold text-zinc-700">{branding.organizationName}</p>
      )}
      {!branding?.logoUrl && !branding?.organizationName && (
        <div
          className="flex items-center justify-center rounded-2xl"
          style={{ width: 56, height: 56, backgroundColor: `${color}15` }}
        >
          <IconComp style={{ width: 28, height: 28, color }} />
        </div>
      )}
    </div>
  );

  /* ═══════════════ RENDER ═══════════════ */

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ backgroundColor: "#f8faf9" }}>
        <div className="animate-pulse text-sm text-zinc-500">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4" style={{ backgroundColor: "#f8faf9" }}>
        <div className="w-full max-w-sm rounded-2xl border border-red-200 bg-white p-8 text-center shadow-lg">
          <XCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      </div>
    );
  }

  /* ── Step: Phone ── */
  if (step === "phone") {
    return (
      <div className="flex min-h-screen items-start justify-center px-4" style={{ backgroundColor: "#f8faf9", paddingTop: "12vh" }}>
        <div className="w-full max-w-sm">
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
            <div style={{ height: 6, backgroundColor: color }} />
            <div className="p-8">
              {renderHeader()}

              <div className="mt-6 text-center">
                <h1 className="text-lg font-bold text-zinc-900">Verify Your Identity</h1>
                <p className="mt-1 text-sm text-zinc-500">
                  Enter your phone number to receive a one-time password.
                </p>
              </div>

              <div className="mt-6">
                <label className="mb-1.5 block text-xs font-medium text-zinc-600">Mobile Number</label>
                <div className="flex overflow-hidden rounded-lg border-2 border-zinc-200 transition-colors focus-within:border-primary/50">
                  <div className="flex items-center gap-1.5 border-r border-zinc-200 bg-zinc-50 px-3">
                    <span className="text-base">🇮🇳</span>
                    <span className="text-sm font-semibold text-zinc-700">+91</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "")); setPhoneError(""); }}
                    onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
                    placeholder="98765 43210"
                    autoFocus
                    className="flex-1 px-3 py-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-300"
                  />
                </div>
                {phoneError && <p className="mt-1.5 text-xs text-red-500">{phoneError}</p>}
              </div>

              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sending || phone.length < 10}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
                style={{ backgroundColor: color }}
              >
                {sending ? (
                  <span className="animate-pulse">Sending OTP...</span>
                ) : (
                  <>
                    <Phone className="h-4 w-4" />
                    Send OTP
                  </>
                )}
              </button>

              <p className="mt-4 text-center text-xs text-zinc-400">
                A 6-digit code will be sent to your number via SMS.
              </p>
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-zinc-400">
            Protected under DPDP Act, 2023
          </p>
        </div>
      </div>
    );
  }

  /* ── Step: OTP ── */
  if (step === "otp") {
    return (
      <div className="flex min-h-screen items-start justify-center px-4" style={{ backgroundColor: "#f8faf9", paddingTop: "12vh" }}>
        <div className="w-full max-w-sm">
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
            <div style={{ height: 6, backgroundColor: color }} />
            <div className="p-8">
              {renderHeader()}

              <div className="mt-6 text-center">
                <h1 className="text-lg font-bold text-zinc-900">Enter OTP</h1>
                <p className="mt-1 text-sm text-zinc-500">
                  Sent to <span className="font-semibold text-zinc-700">+91 {phone}</span>
                </p>
              </div>

              {/* OTP Boxes */}
              <div className="mt-6 flex justify-center gap-2.5">
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => { otpRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKey(i, e)}
                    autoFocus={i === 0}
                    className="h-12 w-12 rounded-lg border-2 text-center text-lg font-bold text-zinc-900 outline-none transition-colors focus:border-primary/60"
                    style={{ borderColor: otpError ? "#ef4444" : digit ? color : "#e4e4e7" }}
                  />
                ))}
              </div>
              {otpError && <p className="mt-2 text-center text-xs text-red-500">{otpError}</p>}

              <button
                type="button"
                onClick={handleVerify}
                disabled={verifying || otp.join("").length < 6}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
                style={{ backgroundColor: color }}
              >
                {verifying ? "Verifying..." : "Verify & Continue"}
              </button>

              <div className="mt-4 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => { setStep("phone"); setOtp(["", "", "", "", "", ""]); setOtpError(""); }}
                  className="flex items-center gap-1 text-zinc-500 hover:text-zinc-700"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Change number
                </button>
                {resendTimer > 0 ? (
                  <span className="text-zinc-400">Resend in {resendTimer}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => { handleSendOtp(); setOtp(["", "", "", "", "", ""]); }}
                    className="font-medium hover:underline"
                    style={{ color }}
                  >
                    Resend OTP
                  </button>
                )}
              </div>

              {!FIREBASE_READY && (
                <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-700">
                  <strong>Demo Mode:</strong> Use OTP <code className="mx-1 rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold">123456</code>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── Step: Success ── */
  if (step === "success") {
    return (
      <div className="flex min-h-screen items-start justify-center px-4" style={{ backgroundColor: "#f8faf9", paddingTop: "15vh" }}>
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full" style={{ backgroundColor: `${color}15` }}>
            <CheckCircle2 className="h-8 w-8" style={{ color }} />
          </div>
          <h1 className="text-xl font-bold text-zinc-900">Consent Granted</h1>
          <p className="mt-2 text-sm text-zinc-500">
            Your consent has been recorded successfully. You can manage your consents at any time.
          </p>
          <p className="mt-4 text-xs text-zinc-400">You may close this page.</p>
        </div>
      </div>
    );
  }

  /* ── Step: Declined ── */
  if (step === "declined") {
    return (
      <div className="flex min-h-screen items-start justify-center px-4" style={{ backgroundColor: "#f8faf9", paddingTop: "15vh" }}>
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
            <XCircle className="h-8 w-8 text-zinc-400" />
          </div>
          <h1 className="text-xl font-bold text-zinc-900">Consent Declined</h1>
          <p className="mt-2 text-sm text-zinc-500">
            You have chosen not to provide consent. Some services may be limited.
          </p>
          <p className="mt-4 text-xs text-zinc-400">You may close this page.</p>
        </div>
      </div>
    );
  }

  /* ── Step: Consent Form ── */
  return (
    <div className="min-h-screen px-4 py-8" style={{ backgroundColor: "#f8faf9" }}>
      <div className="mx-auto max-w-2xl">

        {/* Org Header */}
        {(branding?.logoUrl || branding?.organizationName) && (
          <div className="mb-4 flex items-center justify-center gap-3">
            {branding.logoUrl && (
              <img src={branding.logoUrl} alt="" style={{ height: 32, objectFit: "contain" }}
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
            )}
            {branding.organizationName && (
              <span className="text-sm font-semibold text-zinc-600">{branding.organizationName}</span>
            )}
          </div>
        )}

        {/* Cover Image */}
        {notice?.coverImageUrl && (
          <div className="mb-4 overflow-hidden rounded-xl shadow-sm" style={{ maxHeight: 200 }}>
            <img src={notice.coverImageUrl} alt="" className="w-full object-cover" style={{ maxHeight: 200 }} />
          </div>
        )}

        {/* Notice Header */}
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div style={{ height: 8, backgroundColor: color }} />
          <div className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${color}15` }}>
                <IconComp style={{ width: 22, height: 22, color }} />
              </div>
              <div>
                <h1 className="text-lg font-bold text-zinc-900">{notice?.title ?? "Privacy Notice"}</h1>
                <p className="text-xs text-zinc-400">
                  Verified as +91 {phone}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Notice Content */}
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-100 px-6 py-4">
            <h2 className="text-sm font-semibold text-zinc-900">Privacy Notice</h2>
            <p className="mt-0.5 text-xs text-zinc-500">Please read carefully before providing consent.</p>
          </div>
          <div className="overflow-y-auto px-6 py-4" style={{ maxHeight: 320 }} onScroll={handleScroll}>
            <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed text-zinc-700">
              {notice?.content ?? ""}
            </div>
          </div>
          {!hasScrolled && notice?.content && notice.content.length > 300 && (
            <div className="border-t border-zinc-100 px-6 py-2 text-center text-xs text-zinc-400">
              Scroll down to read the full notice
            </div>
          )}
        </div>

        {/* Purposes */}
        {purposes.length > 0 && (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-zinc-900">Select Data Processing Purposes</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Review and select the purposes you consent to.
            </p>
            <div className="mt-4 divide-y divide-zinc-100">
              {purposes.map((purpose) => (
                <div key={purpose.id} className="flex items-start gap-3 py-3">
                  <input
                    type="checkbox"
                    id={`cp-${purpose.id}`}
                    checked={selectedPurposes[purpose.id] ?? false}
                    onChange={() => togglePurpose(purpose.id)}
                    className="mt-1 h-4 w-4 rounded border-zinc-300"
                    style={{ accentColor: color }}
                  />
                  <label htmlFor={`cp-${purpose.id}`} className="min-w-0 cursor-pointer">
                    <span className="text-sm font-medium text-zinc-900">
                      {purpose.name}
                      {purpose.isRequired && (
                        <span className="ml-1.5 inline-flex items-center rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-600">
                          Required
                        </span>
                      )}
                    </span>
                    {purpose.description && (
                      <p className="mt-0.5 text-xs text-zinc-500">{purpose.description}</p>
                    )}
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Custom Data Collection Fields */}
        {customFields.length > 0 && (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-zinc-900">Your Information</h2>
            <p className="mt-1 text-xs text-zinc-500">Please provide the following details.</p>
            <div className="mt-4 space-y-4">
              {customFields.map((field) => (
                <div key={field.id}>
                  <label htmlFor={`cf-${field.id}`} className="mb-1 block text-sm font-medium text-zinc-700">
                    {field.label}
                    {field.required && <span className="ml-1 text-red-500">*</span>}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      id={`cf-${field.id}`}
                      value={fieldValues[field.id] ?? ""}
                      onChange={(e) => setFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      placeholder={field.placeholder}
                      rows={3}
                      className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
                    />
                  ) : field.type === "select" ? (
                    <select
                      id={`cf-${field.id}`}
                      value={fieldValues[field.id] ?? ""}
                      onChange={(e) => setFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      className="w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
                    >
                      <option value="">{field.placeholder || "Select..."}</option>
                      {(field.options ?? []).map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`cf-${field.id}`}
                      type={field.type === "phone" ? "tel" : field.type}
                      inputMode={field.type === "number" ? "numeric" : field.type === "phone" ? "tel" : field.type === "email" ? "email" : undefined}
                      value={fieldValues[field.id] ?? ""}
                      onChange={(e) => setFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Validation */}
        {!requiredAll && uncheckedReq > 0 && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Please select all <strong>{uncheckedReq} required</strong> purpose{uncheckedReq !== 1 ? "s" : ""} to proceed.
          </div>
        )}
        {(() => {
          const missingFields = customFields.filter((f) => f.required && !(fieldValues[f.id] ?? "").trim());
          return missingFields.length > 0 ? (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Please fill all <strong>{missingFields.length} required</strong> field{missingFields.length !== 1 ? "s" : ""}: {missingFields.map((f) => f.label).join(", ")}.
            </div>
          ) : null;
        })()}

        {/* Actions */}
        <div className="mt-4 flex justify-end gap-3 pb-8">
          <button
            type="button"
            onClick={async () => {
              // Log the decline to notice consent logs
              await noticeConsentApi.addLog({
                noticeId: notice?.id ?? noticeId ?? "",
                noticeTitle: notice?.title ?? "Unknown Notice",
                noticeCode: notice?.code ?? noticeId ?? "",
                dpPhone: phone.replace(/\D/g, ""),
                consentGiven: false,
                acceptedPurposes: [],
                rejectedPurposes: purposes.map((p) => ({ id: p.id, name: p.name })),
              });
              setStep("declined");
            }}
            disabled={submitting}
            className="rounded-lg border border-zinc-300 bg-white px-6 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={handleGrant}
            disabled={submitting || !hasAny || !requiredAll || customFields.some((f) => f.required && !(fieldValues[f.id] ?? "").trim())}
            className="rounded-lg px-6 py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-40"
            style={{ backgroundColor: color }}
          >
            {submitting ? "Processing..." : "I Agree"}
          </button>
        </div>
      </div>
    </div>
  );
}
