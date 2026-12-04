"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  addressInputSchema,
  INDIAN_STATES,
} from "@/lib/account/validation";

export interface SavedAddress {
  id: string;
  recipient: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  created_at: string;
}

interface AddressFormValues {
  recipient: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  is_default: boolean;
}

const EMPTY_FORM: AddressFormValues = {
  recipient: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "Karnataka",
  postal_code: "",
  is_default: false,
};

function sortAddresses(items: SavedAddress[]): SavedAddress[] {
  return [...items].sort((a, b) => {
    if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
    return b.created_at.localeCompare(a.created_at);
  });
}

export function AddressManager({
  initialAddresses,
}: {
  initialAddresses: SavedAddress[];
}) {
  const router = useRouter();
  const [addresses, setAddresses] = useState<SavedAddress[]>(() =>
    sortAddresses(initialAddresses)
  );
  const [mode, setMode] = useState<"closed" | "add" | { editId: string }>(
    "closed"
  );
  const [form, setForm] = useState<AddressFormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function openAddForm() {
    setForm({
      ...EMPTY_FORM,
      is_default: addresses.length === 0,
    });
    setFieldErrors({});
    setErrorMsg(null);
    setStatusMsg(null);
    setConfirmDeleteId(null);
    setMode("add");
  }

  function openEditForm(addr: SavedAddress) {
    setForm({
      recipient: addr.recipient,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? "",
      city: addr.city,
      state: addr.state,
      postal_code: addr.postal_code,
      is_default: addr.is_default,
    });
    setFieldErrors({});
    setErrorMsg(null);
    setStatusMsg(null);
    setConfirmDeleteId(null);
    setMode({ editId: addr.id });
  }

  function closeForm() {
    setMode("closed");
    setFieldErrors({});
    setErrorMsg(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setErrorMsg(null);
    setStatusMsg(null);

    const parsed = addressInputSchema.safeParse({
      ...form,
      country: "IN",
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : "_form";
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      setErrorMsg(parsed.error.issues[0]?.message ?? "Please review the address form.");
      return;
    }

    setBusy(true);
    try {
      const isEditing = typeof mode === "object";
      const url = isEditing
        ? `/api/account/addresses/${mode.editId}`
        : "/api/account/addresses";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await res.json()) as {
        error?: string;
        fieldErrors?: Record<string, string>;
        address?: SavedAddress;
      };

      if (!res.ok || !payload.address) {
        if (payload.fieldErrors) setFieldErrors(payload.fieldErrors);
        setErrorMsg(payload.error ?? "Unable to save address.");
        return;
      }

      const saved = payload.address;
      setAddresses((prev) => {
        const cleaned = prev.map((item) =>
          saved.is_default ? { ...item, is_default: false } : item
        );
        const exists = cleaned.some((item) => item.id === saved.id);
        const nextList = exists
          ? cleaned.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...cleaned];
        return sortAddresses(nextList);
      });

      setMode("closed");
      setStatusMsg(isEditing ? "Address updated." : "Address added to your book.");
      router.refresh();
    } catch {
      setErrorMsg("Network error while saving address. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefault(id: string) {
    setBusyCardId(id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/account/addresses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_default: true }),
      });

      const payload = (await res.json()) as {
        error?: string;
        address?: SavedAddress;
      };

      if (!res.ok || !payload.address) {
        setErrorMsg(payload.error ?? "Could not change default address.");
        return;
      }

      setAddresses((prev) =>
        sortAddresses(
          prev.map((item) => ({
            ...item,
            is_default: item.id === id,
          }))
        )
      );
      setStatusMsg("Default delivery address updated.");
      router.refresh();
    } catch {
      setErrorMsg("Network error while updating default address.");
    } finally {
      setBusyCardId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyCardId(id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/account/addresses/${id}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as { error?: string; deletedId?: string };

      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not remove address.");
        return;
      }

      // Refresh from server to reflect any automatic default-address promotion cleanly.
      const listRes = await fetch("/api/account/addresses");
      if (listRes.ok) {
        const listData = (await listRes.json()) as { addresses?: SavedAddress[] };
        if (listData.addresses) {
          setAddresses(sortAddresses(listData.addresses));
        }
      } else {
        setAddresses((prev) => prev.filter((item) => item.id !== id));
      }

      setConfirmDeleteId(null);
      if (typeof mode === "object" && mode.editId === id) {
        setMode("closed");
      }
      setStatusMsg("Address removed.");
      router.refresh();
    } catch {
      setErrorMsg("Network error while removing address.");
    } finally {
      setBusyCardId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Delivery Book
          </p>
          <h2 className="mt-1 font-sans text-xl font-semibold text-white sm:text-2xl">
            Saved Addresses
          </h2>
        </div>

        {mode === "closed" && (
          <Button type="button" onClick={openAddForm} size="sm">
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Add New Address
          </Button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-900/80 bg-red-950/40 px-4 py-3 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-900/80 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Inline Add / Edit Drawer */}
      {mode !== "closed" && (
        <section
          aria-label={mode === "add" ? "Add a new shipping address" : "Edit shipping address"}
          className="rounded-2xl border border-zinc-700/90 bg-[#09090B] p-6"
        >
          <div className="mb-5 flex items-center justify-between border-b border-zinc-800 pb-4">
            <h3 className="text-base font-semibold text-white">
              {mode === "add" ? "New Shipping Address" : "Edit Shipping Address"}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close address form"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="addr-recipient"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-300"
                >
                  Recipient Name *
                </label>
                <input
                  id="addr-recipient"
                  type="text"
                  autoComplete="name"
                  value={form.recipient}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, recipient: e.target.value }))
                  }
                  placeholder="Full name for delivery"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
                  required
                />
                {fieldErrors.recipient && (
                  <p className="text-xs text-red-400">{fieldErrors.recipient}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="addr-phone"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-300"
                >
                  Mobile Number *
                </label>
                <input
                  id="addr-phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
                  required
                />
                {fieldErrors.phone && (
                  <p className="text-xs text-red-400">{fieldErrors.phone}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="addr-line1"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-300"
                >
                  Address Line 1 *
                </label>
                <input
                  id="addr-line1"
                  type="text"
                  autoComplete="address-line1"
                  value={form.line1}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, line1: e.target.value }))
                  }
                  placeholder="House / Flat / Building, Street"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
                  required
                />
                {fieldErrors.line1 && (
                  <p className="text-xs text-red-400">{fieldErrors.line1}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="addr-line2"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-400"
                >
                  Apartment, Landmark (Optional)
                </label>
                <input
                  id="addr-line2"
                  type="text"
                  autoComplete="address-line2"
                  value={form.line2}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, line2: e.target.value }))
                  }
                  placeholder="Sector, Floor, or Nearby Landmark"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
                />
                {fieldErrors.line2 && (
                  <p className="text-xs text-red-400">{fieldErrors.line2}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="addr-city"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-300"
                >
                  City / District *
                </label>
                <input
                  id="addr-city"
                  type="text"
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  placeholder="Bengaluru"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
                  required
                />
                {fieldErrors.city && (
                  <p className="text-xs text-red-400">{fieldErrors.city}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="addr-state"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-300"
                >
                  State / Union Territory *
                </label>
                <select
                  id="addr-state"
                  value={form.state}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, state: e.target.value }))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#F59E0B] focus:outline-none"
                  required
                >
                  {INDIAN_STATES.map((stateName) => (
                    <option key={stateName} value={stateName}>
                      {stateName}
                    </option>
                  ))}
                </select>
                {fieldErrors.state && (
                  <p className="text-xs text-red-400">{fieldErrors.state}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="addr-pin"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-300"
                >
                  PIN Code *
                </label>
                <input
                  id="addr-pin"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="postal-code"
                  value={form.postal_code}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      postal_code: e.target.value.replace(/\D/g, "").slice(0, 6),
                    }))
                  }
                  placeholder="560001"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
                  required
                />
                {fieldErrors.postal_code && (
                  <p className="text-xs text-red-400">{fieldErrors.postal_code}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="addr-country"
                  className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-400"
                >
                  Country
                </label>
                <input
                  id="addr-country"
                  type="text"
                  value="India (IN)"
                  disabled
                  readOnly
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm text-zinc-400 cursor-not-allowed"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-sm text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, is_default: e.target.checked }))
                }
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 accent-[#F59E0B]"
              />
              <span>Set as default shipping address</span>
            </label>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zinc-800 pt-4">
              <Button type="button" variant="ghost" onClick={closeForm}>
                Cancel
              </Button>
              <Button type="submit" isLoading={busy}>
                {mode === "add" ? "Save Address" : "Update Address"}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Address Cards */}
      {addresses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#09090B] px-6 py-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-[#121214] text-zinc-400">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-base font-medium text-white">No saved addresses yet</h3>
          <p className="mx-auto max-w-md text-sm text-zinc-400">
            Save your shipping destination across India for faster checkout on upcoming PRIME.HOOD drops.
          </p>
          {mode === "closed" && (
            <div className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={openAddForm}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Add Your First Address
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => {
            const isCardBusy = busyCardId === addr.id;
            const isConfirmingDelete = confirmDeleteId === addr.id;
            return (
              <article
                key={addr.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-[#09090B] p-5 transition-colors hover:border-zinc-700/80"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold text-white">
                      {addr.recipient}
                    </h3>
                    {addr.is_default && (
                      <Badge variant="limited" size="sm">
                        Default
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-0.5 text-sm text-zinc-400 leading-relaxed">
                    <p>{addr.line1}</p>
                    {addr.line2 && <p>{addr.line2}</p>}
                    <p>
                      {addr.city}, {addr.state} —{" "}
                      <span className="font-mono text-zinc-300">
                        {addr.postal_code}
                      </span>
                    </p>
                    <p className="pt-1 text-xs text-zinc-500">
                      Phone: {addr.phone}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-zinc-800/80 pt-3.5">
                  <button
                    type="button"
                    disabled={isCardBusy}
                    onClick={() => openEditForm(addr)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#121214] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white disabled:opacity-50"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>

                  {!addr.is_default && (
                    <button
                      type="button"
                      disabled={isCardBusy}
                      onClick={() => handleSetDefault(addr.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#121214] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-[#F59E0B]/60 hover:text-[#F59E0B] disabled:opacity-50"
                    >
                      <Star className="h-3 w-3" aria-hidden="true" />
                      <span>Set Default</span>
                    </button>
                  )}

                  <div className="ml-auto flex items-center gap-1.5">
                    {isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          disabled={isCardBusy}
                          onClick={() => handleDelete(addr.id)}
                          className="rounded-lg bg-red-950/80 border border-red-800 px-2.5 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-900/80 disabled:opacity-50"
                        >
                          {isCardBusy ? "Removing..." : "Confirm"}
                        </button>
                        <button
                          type="button"
                          disabled={isCardBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg px-2 py-1.5 text-xs text-zinc-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isCardBusy}
                        onClick={() => setConfirmDeleteId(addr.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-zinc-500 hover:text-red-400 disabled:opacity-50"
                        aria-label={`Delete address for ${addr.recipient}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
