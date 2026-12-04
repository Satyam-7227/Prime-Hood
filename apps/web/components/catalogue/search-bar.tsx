"use client";

import { useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";

interface SearchBarProps {
  initialQuery: string;
}

export function SearchBar({ initialQuery }: SearchBarProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    startTransition(() => {
      router.push(
        trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search"
      );
    });
  }

  function handleClear() {
    setValue("");
    startTransition(() => {
      router.push("/search");
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Search PRIME.HOOD catalogue"
      className="flex flex-col sm:flex-row gap-3"
    >
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ph-subtle"
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search garments, hoodies, tees, or SKU…"
          aria-label="Search products"
          className="w-full h-11 pl-10 pr-10 bg-ph-surface border border-ph-border rounded text-sm text-white placeholder:text-ph-subtle focus:border-white focus:outline-none"
        />
        {value && (
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Clear search query"
              onClick={handleClear}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
        )}
      </div>

      <Button
        type="submit"
        variant="primary"
        size="md"
        isLoading={isPending}
        className="sm:w-32"
      >
        {isPending ? "Searching" : "Search"}
      </Button>
    </form>
  );
}
