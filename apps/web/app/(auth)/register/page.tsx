import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = {
  title: "Create Account",
  robots: { index: false },
};

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <Link href="/" className="text-white text-2xl font-black tracking-widest">
            PRIME<span className="text-zinc-500">.</span>HOOD
          </Link>
          <h1 className="mt-6 text-xl font-semibold text-white">Create your account</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Join PRIME.HOOD and unlock your story.
          </p>
        </div>

        <RegisterForm />

        <p className="text-center text-sm text-zinc-500">
          Already have an account?{" "}
          <Link href="/login" className="text-white hover:underline">
            Sign in
          </Link>
        </p>

        <p className="text-center text-xs text-zinc-600">
          By creating an account you agree to our{" "}
          <Link href="/policies/terms" className="underline">Terms</Link> and{" "}
          <Link href="/policies/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}
