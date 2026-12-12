import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  LogOut,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unlink
} from "lucide-react";
import type { AuthConfigResponse } from "@shared/auth";
import type { CareerStatsState } from "@shared/stats";
import { Modal } from "./Modal";
import type { GuestProfile } from "../../utils/profile";
import {
  applyAuthSessionToClient,
  fetchAuthConfig,
  sendPhoneOtp,
  syncAuthenticatedSnapshot,
  unlinkAccountProvider,
  verifyPhoneOtp
} from "../../services/authService";

interface AuthAccountModalProps {
  open: boolean;
  onClose: () => void;
  profile: GuestProfile;
  stats: CareerStatsState;
  coins: number;
  initialNotice?: string | null;
  onUpdateProfile: (next: GuestProfile) => void;
}

const COUNTRY_CODES = [
  { code: "+91", label: "IN +91" },
  { code: "+1", label: "US +1" },
  { code: "+44", label: "UK +44" },
  { code: "+61", label: "AU +61" },
  { code: "+971", label: "AE +971" },
  { code: "+65", label: "SG +65" },
  { code: "+49", label: "DE +49" }
];

function formatPhoneWithCountry(dialCode: string, rawDigits: string): string {
  const trimmed = rawDigits.trim().replace(/[\s\-().]/g, "");
  if (trimmed.startsWith("+")) return trimmed;
  return `${dialCode}${trimmed.replace(/^0+/, "")}`;
}

function maskPhone(p: string): string {
  if (p.length <= 7) return p;
  return `${p.slice(0, 4)}••••${p.slice(-4)}`;
}

export function AuthAccountModal({
  open,
  onClose,
  profile,
  stats,
  coins,
  initialNotice,
  onUpdateProfile
}: AuthAccountModalProps) {
  const [config, setConfig] = useState<AuthConfigResponse | null>(null);
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneInput, setPhoneInput] = useState("");
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialNotice ?? null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(initialNotice ?? null);
    setStatusMsg(null);
    void fetchAuthConfig().then(setConfig);
  }, [open, initialNotice]);

  const isSignedIn = Boolean(
    profile.authSessionToken &&
      (profile.linkedProviders?.phone || profile.linkedProviders?.googleEmail)
  );
  const hasPhone = Boolean(profile.linkedProviders?.phone);
  const hasGoogle = Boolean(profile.linkedProviders?.googleEmail);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const fullPhone = formatPhoneWithCountry(countryCode, phoneInput);
    if (!/^\+[1-9]\d{7,14}$/.test(fullPhone)) {
      setErrorMsg("Enter a valid mobile number (8-15 digits with country code).");
      return;
    }
    setBusy(true);
    try {
      const res = await sendPhoneOtp(fullPhone);
      if (!res.ok) {
        setErrorMsg(res.error ?? "Failed to send OTP.");
        return;
      }
      setOtpSentTo(fullPhone);
      setDevPreviewCode(res.devPreviewCode ?? null);
      setStatusMsg(
        res.devPreviewCode
          ? "Verification code ready below (Local Dev Mode)."
          : `Sent 6-digit verification code to ${maskPhone(fullPhone)}.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpSentTo) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const cleanOtp = otpCode.replace(/\D/g, "").slice(0, 6);
    if (cleanOtp.length !== 6) {
      setErrorMsg("Enter the 6-digit verification code.");
      return;
    }
    setBusy(true);
    try {
      const res = await verifyPhoneOtp(otpSentTo, cleanOtp, profile, coins);
      if (!res.ok) {
        setErrorMsg(res.error ?? "OTP verification failed.");
        return;
      }
      applyAuthSessionToClient(res, profile, onUpdateProfile);
      setOtpSentTo(null);
      setOtpCode("");
      setDevPreviewCode(null);
      setPhoneInput("");
      setStatusMsg(
        res.migratedFromPlayerId
          ? "Phone verified! All cloud & guest stats, coins, and friends merged safely."
          : "Phone linked! Your stats and coins are now backed up to this account."
      );
    } catch {
      setErrorMsg("Unable to verify OTP right now.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = () => {
    setErrorMsg(null);
    if (config && !config.googleEnabled) {
      setErrorMsg(
        "Google OAuth needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET set on the server before connecting."
      );
      return;
    }
    window.location.href = "/api/auth/google/start";
  };

  const handleSyncNow = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await syncAuthenticatedSnapshot(profile, stats, coins);
      setStatusMsg(
        res.ok
          ? "All career stats, match history, and coins synced to cloud."
          : "Cloud sync could not complete right now — your data remains safe locally."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnlink = async (provider: "phone" | "google") => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await unlinkAccountProvider(profile, provider);
      if (!res.ok) {
        setErrorMsg(res.error ?? "Unable to unlink provider.");
        return;
      }
      onUpdateProfile({
        ...profile,
        linkedProviders: res.linkedProviders
      });
      setStatusMsg(
        provider === "phone" ? "Phone login unlinked." : "Google login unlinked."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await syncAuthenticatedSnapshot(profile, stats, coins);
      onUpdateProfile({
        ...profile,
        authSessionToken: undefined,
        linkedProviders: undefined
      });
      setStatusMsg(
        "Signed out on this device after syncing your cloud save. Sign in with Phone or Google anytime to restore or sync across devices."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Account & Cloud Save">
      <div className="max-h-[78vh] space-y-3.5 overflow-y-auto pr-0.5 text-sm">
        {/* Lossless Guarantee Banner */}
        <div className="rounded-2xl border border-[#19E58B]/30 bg-[#19E58B]/10 p-3">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#19E58B]" />
            <div>
              <p className="text-xs font-extrabold text-[#19E58B]">
                Zero-Loss Stats Protection
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#D8C9EA]">
                Your current <strong className="text-white">{stats.totalGames}</strong> games,{" "}
                <strong className="text-white">{stats.totalWins}</strong> wins,{" "}
                <strong className="text-[#FFD43B]">{coins.toLocaleString()}</strong> coins,
                cosmetics &amp; friends stay 100% preserved and merge automatically on sign-in.
              </p>
            </div>
          </div>
        </div>

        {/* Connected Providers Summary */}
        {isSignedIn && (
          <div className="space-y-2 rounded-2xl border border-white/10 bg-[#170B2B] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                <Cloud className="h-3.5 w-3.5 text-[#BD83FF]" />
                Linked Account
              </span>
              <span className="font-mono text-[10px] text-[#C9B8E8]">
                ID: {profile.playerId.slice(0, 12)}
              </span>
            </div>

            {hasPhone && profile.linkedProviders?.phone && (
              <div className="flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5 text-xs">
                <span className="flex items-center gap-1.5 font-bold text-white">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#19E58B]" />
                  {maskPhone(profile.linkedProviders.phone)}
                </span>
                {hasGoogle && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleUnlink("phone")}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C9B8E8] hover:text-rose-300"
                  >
                    <Unlink className="h-3 w-3" />
                    Unlink
                  </button>
                )}
              </div>
            )}

            {hasGoogle && profile.linkedProviders?.googleEmail && (
              <div className="flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5 text-xs">
                <span className="flex items-center gap-1.5 truncate font-bold text-white">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#19E58B]" />
                  <span className="truncate">{profile.linkedProviders.googleEmail}</span>
                </span>
                {hasPhone && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleUnlink("google")}
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[#C9B8E8] hover:text-rose-300"
                  >
                    <Unlink className="h-3 w-3" />
                    Unlink
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSyncNow()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#942EFF] px-3 py-2 text-xs font-extrabold text-white hover:brightness-110 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                Sync Now
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignOut()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-extrabold text-[#D8C9EA] hover:bg-white/20 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Google OAuth Button */}
        {!hasGoogle && (
          <div className="space-y-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold text-slate-900 shadow transition hover:bg-slate-100 active:scale-[0.99] disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{isSignedIn ? "Link Google Account" : "Continue with Google"}</span>
            </button>
            {config && !config.googleEnabled && (
              <p className="text-center text-[10.5px] text-[#C9B8E8]/80">
                Set <code className="text-[#FFD43B]">GOOGLE_CLIENT_ID</code> &amp;{" "}
                <code className="text-[#FFD43B]">GOOGLE_CLIENT_SECRET</code> in Wrangler secrets to activate Google OAuth.
              </p>
            )}
          </div>
        )}

        {/* Phone Number OTP Flow */}
        {!hasPhone && (
          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#170B2B] p-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
              <Phone className="h-3.5 w-3.5" />
              <span>{isSignedIn ? "Link Phone Number" : "Sign In with Phone Number"}</span>
            </div>

            {!otpSentTo ? (
              <>
                <div className="flex gap-1.5">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="Country dial code"
                    className="rounded-xl border border-white/15 bg-[#2B124C] px-2 py-2 text-xs font-bold text-white outline-none"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="Phone number"
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#120624] px-3 py-2 text-sm font-bold text-white outline-none placeholder:text-[#C9B8E8]/40 focus:border-[#FFD43B]"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || !phoneInput.trim()}
                  onClick={() => void handleSendOtp()}
                  className="w-full rounded-xl bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] px-4 py-2 text-xs font-black text-[#170B2B] shadow disabled:opacity-50"
                >
                  {busy ? "Sending Code..." : "Send OTP Code"}
                </button>
              </>
            ) : (
              <>
                <p className="text-[11px] text-[#D8C9EA]">
                  Enter 6-digit code for <strong className="text-white">{otpSentTo}</strong>
                </p>
                {devPreviewCode && (
                  <div className="flex items-center justify-between rounded-xl border border-[#FFD43B]/40 bg-[#FFD43B]/15 px-3 py-1.5 text-[11px] font-bold text-[#FFD43B]">
                    <span className="flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5" />
                      Local Dev OTP:
                    </span>
                    <button
                      type="button"
                      onClick={() => setOtpCode(devPreviewCode)}
                      className="rounded-lg bg-[#FFD43B] px-2 py-0.5 font-mono text-xs font-black text-[#170B2B]"
                    >
                      {devPreviewCode} (Tap to fill)
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="6-digit OTP"
                  className="w-full rounded-xl border border-white/15 bg-[#120624] px-3 py-2 text-center font-mono text-base font-black tracking-[0.35em] text-white outline-none focus:border-[#19E58B]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setOtpSentTo(null);
                      setOtpCode("");
                      setDevPreviewCode(null);
                    }}
                    className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-[#D8C9EA] hover:bg-white/15"
                  >
                    Change Number
                  </button>
                  <button
                    type="button"
                    disabled={busy || otpCode.length !== 6}
                    onClick={() => void handleVerifyOtp()}
                    className="rounded-xl bg-[#19E58B] px-3 py-2 text-xs font-black text-[#05291C] disabled:opacity-50"
                  >
                    {busy ? "Verifying..." : "Verify & Save"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {errorMsg && (
          <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
            {errorMsg}
          </p>
        )}
        {statusMsg && (
          <p className="rounded-xl border border-[#19E58B]/35 bg-[#19E58B]/15 px-3 py-2 text-xs font-bold text-[#19E58B]">
            {statusMsg}
          </p>
        )}
      </div>
    </Modal>
  );
}
