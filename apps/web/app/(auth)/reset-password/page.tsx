import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Reset Password",
  robots: { index: false },
};

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <Link href="/" className="text-white text-2xl font-black tracking-widest">
            PRIME<span className="text-zinc-500">.</span>HOOD
          </Link>
          <h1 className="mt-6 text-xl font-semibold text-white">Reset password</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Enter your email and we&apos;ll send a recovery link.
          </p>
        </div>

        <ResetPasswordForm />

        <p className="text-center text-sm text-zinc-500">
          Remember your password?{" "}
          <Link href="/login" className="text-white hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
