"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface VerifiedFactor {
  id: string;
  friendly_name?: string;
  status: string;
}

export function SecuritySettings({
  initialFactors,
  mfaEnrollPrompt,
  mfaChallengePrompt,
  redirectTo,
}: {
  initialFactors: VerifiedFactor[];
  mfaEnrollPrompt: boolean;
  mfaChallengePrompt: boolean;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [factors, setFactors] = useState<VerifiedFactor[]>(initialFactors);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [enrollingFactorId, setEnrollingFactorId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [challengeFactorId, setChallengeFactorId] = useState<string | null>(
    initialFactors[0]?.id ?? null
  );

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refreshFactors() {
    const supabase = createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    const verified = (data?.totp ?? []).map((f) => ({
      id: f.id,
      friendly_name: f.friendly_name,
      status: f.status,
    }));
    setFactors(verified);
    if (verified.length > 0) {
      setChallengeFactorId(verified[0].id);
    }
  }

  async function handleEnrollMfa() {
    setBusy(true);
    setError(null);
    setMessage(null);
    const supabase = createClient();
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "PRIME.HOOD Authenticator",
    });
    setBusy(false);

    if (enrollError || !data) {
      setError(enrollError?.message ?? "Failed to start MFA setup.");
      return;
    }

    setEnrollingFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret);
  }

  async function handleVerifyTotp(e: React.FormEvent) {
    e.preventDefault();
    const factorId = enrollingFactorId ?? challengeFactorId;
    if (!factorId) return;

    setBusy(true);
    setError(null);
    setMessage(null);

    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: totpCode.trim(),
    });
    setBusy(false);

    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    setQrCode(null);
    setSecret(null);
    setEnrollingFactorId(null);
    setTotpCode("");
    setMessage("Two-factor authentication verified.");
    await refreshFactors();

    if (redirectTo && redirectTo.startsWith("/")) {
      router.push(redirectTo);
      router.refresh();
    }
  }

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { error: pwError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setBusy(false);

    if (pwError) {
      setError(pwError.message);
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    setMessage("Password updated successfully.");
  }

  return (
    <div className="space-y-8">
      {(mfaEnrollPrompt || mfaChallengePrompt) && (
        <div className="bg-yellow-950 border border-yellow-800 text-yellow-200 text-sm px-4 py-3 rounded-md">
          {mfaChallengePrompt
            ? "Staff admin access requires verifying your 6-digit authenticator code (AAL2)."
            : "Privileged staff roles (owner, admin, finance) must enable TOTP two-factor authentication before accessing Admin."}
        </div>
      )}

      {message && (
        <div className="bg-green-950 border border-green-800 text-green-300 text-sm px-4 py-3 rounded-md">
          {message}
        </div>
      )}
      {error && (
        <div className="bg-red-950 border border-red-800 text-red-300 text-sm px-4 py-3 rounded-md">
          {error}
        </div>
      )}

      {/* Two-Factor Authentication */}
      <section className="bg-[#09090B] border border-zinc-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-white">Two-Factor Authentication (TOTP)</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Mandatory for privileged staff accounts (owner, admin, finance).
            </p>
          </div>
          {factors.length > 0 && (
            <span className="text-xs px-2.5 py-1 rounded bg-green-900 text-green-300 font-medium">
              Enabled
            </span>
          )}
        </div>

        {factors.length === 0 && !qrCode && (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnrollMfa}
            className="px-4 py-2 bg-white text-black text-sm font-semibold rounded-md hover:bg-zinc-200 transition-colors disabled:opacity-50"
          >
            Enable Authenticator App (TOTP)
          </button>
        )}

        {qrCode && (
          <form onSubmit={handleVerifyTotp} className="space-y-4 border-t border-zinc-800 pt-4">
            <p className="text-sm text-zinc-300">
              Scan this QR code with Google Authenticator, 1Password, or Authy, then enter the 6-digit code below.
            </p>
            <div className="bg-white p-3 rounded-md w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrCode} alt="TOTP QR Code" className="w-44 h-44" />
            </div>
            {secret && (
              <p className="text-xs text-zinc-500 font-mono">
                Manual key: {secret}
              </p>
            )}
            <div className="flex gap-3 max-w-xs">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-md text-white text-center tracking-widest font-mono"
                required
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-white text-black text-sm font-semibold rounded-md hover:bg-zinc-200 disabled:opacity-50"
              >
                Verify
              </button>
            </div>
          </form>
        )}

        {factors.length > 0 && (mfaChallengePrompt || redirectTo) && !qrCode && (
          <form onSubmit={handleVerifyTotp} className="space-y-3 border-t border-zinc-800 pt-4">
            <p className="text-sm text-zinc-300">
              Enter your current 6-digit authenticator code to elevate your session:
            </p>
            <div className="flex gap-3 max-w-xs">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-md text-white text-center tracking-widest font-mono"
                required
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-white text-black text-sm font-semibold rounded-md hover:bg-zinc-200 disabled:opacity-50"
              >
                Verify
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Change Password */}
      <section className="bg-[#09090B] border border-zinc-800 rounded-2xl p-6">
        <h2 className="font-semibold text-white mb-4">Change Password</h2>
        <form onSubmit={handlePasswordUpdate} className="space-y-4 max-w-sm">
          <div>
            <label htmlFor="newPassword" className="block text-sm text-zinc-300 mb-1">
              New Password
            </label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-md text-white"
              minLength={8}
              required
            />
          </div>
          <div>
            <label htmlFor="confirmPassword" className="block text-sm text-zinc-300 mb-1">
              Confirm New Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-md text-white"
              minLength={8}
              required
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 bg-white text-black text-sm font-semibold rounded-md hover:bg-zinc-200 disabled:opacity-50"
          >
            Update Password
          </button>
        </form>
      </section>
    </div>
  );
}
