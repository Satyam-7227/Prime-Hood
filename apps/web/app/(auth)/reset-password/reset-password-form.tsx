"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";

const ResetSchema = z.object({
  email: z.string().email("Please enter a valid email"),
});

type ResetValues = z.infer<typeof ResetSchema>;

export function ResetPasswordForm() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const form = useForm<ResetValues>({
    resolver: zodResolver(ResetSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ResetValues) {
    setLoading(true);
    setServerError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/account/security`,
    });

    if (error) {
      setServerError(error.message);
      setLoading(false);
      return;
    }

    setSent(true);
    setLoading(false);
  }

  if (sent) {
    return (
      <div className="bg-green-950 border border-green-800 text-green-300 text-sm px-4 py-5 rounded-md text-center space-y-2">
        <p className="font-semibold text-base">Check your inbox</p>
        <p>
          If an account matches that email, we&apos;ve sent a password reset link.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-zinc-300 mb-1">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-md text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-white focus:border-transparent"
          placeholder="you@example.com"
          {...form.register("email")}
        />
        {form.formState.errors.email && (
          <p className="mt-1 text-sm text-red-400">{form.formState.errors.email.message}</p>
        )}
      </div>

      {serverError && <p className="text-sm text-red-400">{serverError}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 bg-white text-black font-semibold rounded-md hover:bg-zinc-200 transition-colors disabled:opacity-50"
      >
        {loading ? "Sending reset link…" : "Send reset link"}
      </button>
    </form>
  );
}
