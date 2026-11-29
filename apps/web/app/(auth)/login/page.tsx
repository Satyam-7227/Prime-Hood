import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string; admin?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <Link href="/" className="text-white text-2xl font-black tracking-widest">
            PRIME<span className="text-zinc-500">.</span>HOOD
          </Link>
          <h1 className="mt-6 text-xl font-semibold text-white">
            {params.admin ? "Staff Login" : "Sign in"}
          </h1>
        </div>

        {params.error && (
          <div className="bg-red-950 border border-red-800 text-red-300 text-sm px-4 py-3 rounded-md">
            {decodeURIComponent(params.error)}
          </div>
        )}

        <LoginForm redirectTo={params.redirectTo} />

        <p className="text-center text-sm text-zinc-500">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-white hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
