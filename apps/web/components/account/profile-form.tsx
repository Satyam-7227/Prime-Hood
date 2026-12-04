"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { profileUpdateSchema } from "@/lib/account/validation";

interface ProfileFormProps {
  initialProfile: {
    name: string | null;
    email: string;
    phone: string | null;
    created_at: string;
  };
}

export function ProfileForm({ initialProfile }: ProfileFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialProfile.name ?? "");
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorBanner(null);
    setSuccessBanner(null);
    setFieldErrors({});

    const parsed = profileUpdateSchema.safeParse({ name, phone });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : "_form";
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      setErrorBanner(parsed.error.issues[0]?.message ?? "Please check your inputs.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: parsed.data.name,
          phone: parsed.data.phone ?? "",
        }),
      });

      const payload = (await res.json()) as {
        error?: string;
        fieldErrors?: Record<string, string>;
        profile?: { name: string | null; phone: string | null };
      };

      if (!res.ok) {
        if (payload.fieldErrors) setFieldErrors(payload.fieldErrors);
        setErrorBanner(payload.error ?? "Unable to save profile.");
        return;
      }

      if (payload.profile) {
        setName(payload.profile.name ?? "");
        setPhone(payload.profile.phone ?? "");
      }
      setSuccessBanner("Your profile details have been saved.");
      router.refresh();
    } catch {
      setErrorBanner("Network error while saving profile. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-900/80 bg-red-950/40 px-4 py-3 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{errorBanner}</span>
        </div>
      )}

      {successBanner && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-900/80 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{successBanner}</span>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="profile-email"
            className="block text-xs font-medium uppercase tracking-[0.14em] text-zinc-400"
          >
            Email Address
          </label>
          <input
            id="profile-email"
            type="email"
            value={initialProfile.email}
            readOnly
            disabled
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm text-zinc-400 cursor-not-allowed"
          />
          <p className="text-xs text-zinc-500">
            Sign-in email is managed via your authentication credentials and cannot be changed here.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-name"
            className="block text-xs font-medium uppercase tracking-[0.14em] text-zinc-300"
          >
            Full Name
          </label>
          <input
            id="profile-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "profile-name-error" : undefined}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
            required
          />
          {fieldErrors.name && (
            <p id="profile-name-error" className="text-xs text-red-400">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-phone"
            className="block text-xs font-medium uppercase tracking-[0.14em] text-zinc-300"
          >
            Mobile Number (India)
          </label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? "profile-phone-error" : "profile-phone-hint"}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
          />
          {fieldErrors.phone ? (
            <p id="profile-phone-error" className="text-xs text-red-400">
              {fieldErrors.phone}
            </p>
          ) : (
            <p id="profile-phone-hint" className="text-xs text-zinc-500">
              Optional 10-digit mobile number used for order delivery updates.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/80 pt-5">
        <p className="text-xs text-zinc-500">
          Member since{" "}
          {new Date(initialProfile.created_at).toLocaleDateString("en-IN", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </p>
        <Button type="submit" isLoading={busy} size="md">
          Save Changes
        </Button>
      </div>
    </form>
  );
}
