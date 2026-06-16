"use client";

import { SunIcon as Sunburst } from "lucide-react";
import { useState } from "react";

interface FullScreenLoginProps {
  readonly onLogin: (email: string, password: string) => Promise<void>;
  readonly loading?: boolean;
  readonly error?: string | null;
}

export function FullScreenLogin({ onLogin, loading, error }: FullScreenLoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let valid = true;

    if (!validateEmail(email)) {
      setEmailError("Please enter a valid email address.");
      valid = false;
    } else {
      setEmailError("");
    }

    if (password.length < 1) {
      setPasswordError("Password is required.");
      valid = false;
    } else {
      setPasswordError("");
    }

    if (valid) {
      await onLogin(email, password);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center overflow-hidden p-4">
      <div className="w-full relative max-w-5xl overflow-hidden flex flex-col md:flex-row shadow-xl rounded-2xl">
        {/* Left panel — decorative */}
        <div className="w-full h-full z-[2] absolute bg-gradient-to-t from-transparent to-black pointer-events-none md:w-1/2" />
        <div className="flex absolute z-[2] overflow-hidden backdrop-blur-2xl pointer-events-none">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-[40rem] z-[2] w-[4rem] bg-gradient-to-r from-transparent via-black/70 to-white/10 opacity-30 overflow-hidden"
            />
          ))}
        </div>
        <div className="w-[15rem] h-[15rem] bg-orange-500 absolute z-[1] rounded-full bottom-0 pointer-events-none" />
        <div className="w-[8rem] h-[5rem] bg-white absolute z-[1] rounded-full bottom-0 pointer-events-none" />

        <div className="bg-black text-white p-8 md:p-12 md:w-1/2 relative rounded-bl-3xl overflow-hidden min-h-[200px] flex items-end">
          <h1 className="text-2xl md:text-3xl font-medium leading-tight z-10 tracking-tight relative">
            Data Privacy & Consent Management System
          </h1>
        </div>

        {/* Right panel — login form */}
        <div className="p-8 md:p-12 md:w-1/2 flex flex-col bg-secondary z-[99] text-secondary-foreground">
          <div className="flex flex-col items-start mb-8">
            <div className="text-orange-500 mb-4">
              <Sunburst className="h-10 w-10" />
            </div>
            <h2 className="text-3xl font-medium mb-2 tracking-tight">
              Welcome Back
            </h2>
            <p className="text-left opacity-80">
              Sign in to DPCMS Admin Portal
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="email" className="block text-sm mb-2">
                Email address
              </label>
              <input
                type="email"
                id="email"
                placeholder="admin@dpcms.dev"
                className={`text-sm w-full py-2.5 px-3 border rounded-lg focus:outline-none focus:ring-1 bg-white text-black focus:ring-orange-500 transition-colors ${
                  emailError ? "border-red-500" : "border-gray-300"
                }`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                aria-invalid={!!emailError}
                aria-describedby="email-error"
              />
              {emailError && (
                <p id="email-error" className="text-red-500 text-xs mt-1">
                  {emailError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm mb-2">
                Password
              </label>
              <input
                type="password"
                id="password"
                placeholder="Enter your password"
                className={`text-sm w-full py-2.5 px-3 border rounded-lg focus:outline-none focus:ring-1 bg-white text-black focus:ring-orange-500 transition-colors ${
                  passwordError ? "border-red-500" : "border-gray-300"
                }`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                aria-invalid={!!passwordError}
                aria-describedby="password-error"
              />
              {passwordError && (
                <p id="password-error" className="text-red-500 text-xs mt-1">
                  {passwordError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium py-2.5 px-4 rounded-lg transition-colors"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-8 text-center text-xs opacity-50">
            DPCMS &mdash; DPDP Act Compliance Platform
          </p>
        </div>
      </div>
    </div>
  );
}
