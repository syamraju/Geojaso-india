import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { Phone, ArrowLeft, ShieldCheck } from "lucide-react";
import { portalApi } from "@/api/portal-api";
import { useDpAuth } from "./DpAuthProvider";

const COLOR = "#006B3F";

export function PortalLogin() {
  const navigate = useNavigate();
  const { setSession } = useDpAuth();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [phoneError, setPhoneError] = useState("");
  const [otpError, setOtpError] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setInterval(() => setResendTimer((v) => v - 1), 1000);
    return () => clearInterval(t);
  }, [resendTimer]);

  const sendOtp = useCallback(async () => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 10) { setPhoneError("Enter a valid 10-digit number"); return; }
    setPhoneError("");
    setSending(true);
    const res = await portalApi.requestOtp(digits);
    setSending(false);
    if (res.success && res.data) {
      setDevOtp(res.data.devOtp ?? null);
      setStep("otp");
      setResendTimer(30);
    } else {
      setPhoneError(res.error ?? "Could not send OTP");
    }
  }, [phone]);

  const handleOtpChange = (i: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[i] = value.slice(-1);
    setOtp(next);
    setOtpError("");
    if (value && i < 5) otpRefs.current[i + 1]?.focus();
  };

  const verify = useCallback(async () => {
    const entered = otp.join("");
    if (entered.length !== 6) { setOtpError("Enter all 6 digits"); return; }
    setVerifying(true);
    const digits = phone.replace(/\D/g, "");
    const res = await portalApi.verifyOtp(digits, entered);
    setVerifying(false);
    if (res.success && res.data) {
      setSession(res.data);
      navigate("/portal");
    } else {
      setOtpError(res.error ?? "Invalid OTP. Please try again.");
    }
  }, [otp, phone, setSession, navigate]);

  return (
    <div className="flex min-h-screen items-start justify-center px-4" style={{ backgroundColor: "#f8faf9", paddingTop: "11vh" }}>
      <div className="w-full max-w-sm">
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
          <div style={{ height: 6, backgroundColor: COLOR }} />
          <div className="p-8">
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="flex items-center justify-center rounded-2xl" style={{ width: 56, height: 56, backgroundColor: `${COLOR}15` }}>
                <ShieldCheck style={{ width: 28, height: 28, color: COLOR }} />
              </div>
              <p className="mt-1 text-sm font-semibold text-zinc-700">Kerala State Cooperative Bank</p>
              <p className="text-xs text-zinc-400">Privacy Self-Service Portal</p>
            </div>

            {step === "phone" ? (
              <>
                <div className="mt-6 text-center">
                  <h1 className="text-lg font-bold text-zinc-900">Sign in to manage your data</h1>
                  <p className="mt-1 text-sm text-zinc-500">Enter your registered mobile number to receive an OTP.</p>
                </div>
                <div className="mt-6">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-600">Mobile Number</label>
                  <div className="flex overflow-hidden rounded-lg border-2 border-zinc-200 focus-within:border-emerald-500/50">
                    <div className="flex items-center gap-1.5 border-r border-zinc-200 bg-zinc-50 px-3">
                      <span className="text-base">🇮🇳</span>
                      <span className="text-sm font-semibold text-zinc-700">+91</span>
                    </div>
                    <input
                      type="tel" inputMode="numeric" maxLength={10} value={phone} autoFocus
                      onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "")); setPhoneError(""); }}
                      onKeyDown={(e) => e.key === "Enter" && sendOtp()}
                      placeholder="98765 43210"
                      className="flex-1 px-3 py-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-300"
                    />
                  </div>
                  {phoneError && <p className="mt-1.5 text-xs text-red-500">{phoneError}</p>}
                </div>
                <button type="button" onClick={sendOtp} disabled={sending || phone.length < 10}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: COLOR }}>
                  {sending ? <span className="animate-pulse">Sending OTP…</span> : <><Phone className="h-4 w-4" /> Send OTP</>}
                </button>
                <p className="mt-4 text-center text-xs text-zinc-400">A 6-digit code will be sent via SMS.</p>
              </>
            ) : (
              <>
                <div className="mt-6 text-center">
                  <h1 className="text-lg font-bold text-zinc-900">Enter OTP</h1>
                  <p className="mt-1 text-sm text-zinc-500">Sent to <span className="font-semibold text-zinc-700">+91 {phone}</span></p>
                </div>
                <div className="mt-6 flex justify-center gap-2.5">
                  {otp.map((digit, i) => (
                    <input
                      key={i} ref={(el) => { otpRefs.current[i] = el; }}
                      type="text" inputMode="numeric" maxLength={1} value={digit} autoFocus={i === 0}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Backspace" && !otp[i] && i > 0) otpRefs.current[i - 1]?.focus(); }}
                      className="h-12 w-12 rounded-lg border-2 text-center text-lg font-bold text-zinc-900 outline-none"
                      style={{ borderColor: otpError ? "#ef4444" : digit ? COLOR : "#e4e4e7" }}
                    />
                  ))}
                </div>
                {otpError && <p className="mt-2 text-center text-xs text-red-500">{otpError}</p>}
                <button type="button" onClick={verify} disabled={verifying || otp.join("").length < 6}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: COLOR }}>
                  {verifying ? "Verifying…" : "Verify & Continue"}
                </button>
                <div className="mt-4 flex items-center justify-between text-xs">
                  <button type="button" onClick={() => { setStep("phone"); setOtp(["", "", "", "", "", ""]); setOtpError(""); }}
                    className="flex items-center gap-1 text-zinc-500 hover:text-zinc-700">
                    <ArrowLeft className="h-3 w-3" /> Change number
                  </button>
                  {resendTimer > 0 ? (
                    <span className="text-zinc-400">Resend in {resendTimer}s</span>
                  ) : (
                    <button type="button" onClick={() => { sendOtp(); setOtp(["", "", "", "", "", ""]); }} className="font-medium hover:underline" style={{ color: COLOR }}>Resend OTP</button>
                  )}
                </div>
                <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-700">
                  <strong>Demo Mode:</strong> use OTP <code className="mx-1 rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold">{devOtp ?? "123456"}</code>
                </div>
              </>
            )}
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-zinc-400">Protected under DPDP Act, 2023</p>
      </div>
    </div>
  );
}
