"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";

const RegisterSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Please enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must contain at least one uppercase letter")
    .regex(/[0-9]/, "Must contain at least one number"),
  confirmPassword: z.string(),
  consentMarketing: z.boolean().optional(),
}).refine((d) => d.password === d.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type RegisterValues = z.infer<typeof RegisterSchema>;

export function RegisterForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      consentMarketing: false,
    },
  });

  async function onSubmit(values: RegisterValues) {
    setLoading(true);
    setServerError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { name: values.name },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/account`,
      },
    });

    if (error) {
      setServerError(error.message);
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  }

  if (success) {
    return (
      <div className="bg-green-950 border border-green-800 text-green-300 text-sm px-4 py-5 rounded-md text-center space-y-2">
        <p className="font-semibold text-base">Check your email! 📬</p>
        <p>We&apos;ve sent a verification link to your email address. Click it to activate your account.</p>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {(["name", "email", "password", "confirmPassword"] as const).map((field) => (
        <div key={field}>
          <label htmlFor={field} className="block text-sm font-medium text-zinc-300 mb-1 capitalize">
            {field === "confirmPassword" ? "Confirm Password" : field}
          </label>
          <input
            id={field}
            type={field.toLowerCase().includes("password") ? "password" : field === "email" ? "email" : "text"}
            autoComplete={
              field === "email" ? "email"
              : field === "name" ? "name"
              : field === "password" ? "new-password"
              : "new-password"
            }
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-md text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-white"
            {...form.register(field)}
          />
          {form.formState.errors[field] && (
            <p className="mt-1 text-sm text-red-400">{form.formState.errors[field]?.message}</p>
          )}
        </div>
      ))}

      {serverError && <p className="text-sm text-red-400">{serverError}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 bg-white text-black font-semibold rounded-md hover:bg-zinc-200 transition-colors disabled:opacity-50"
      >
        {loading ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
