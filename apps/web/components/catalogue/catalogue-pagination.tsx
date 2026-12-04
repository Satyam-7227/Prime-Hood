import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface CataloguePaginationProps {
  basePath: string;
  page: number;
  totalPages: number;
  preservedParams: Record<string, string | undefined>;
}

export function CataloguePagination({
  basePath,
  page,
  totalPages,
  preservedParams,
}: CataloguePaginationProps) {
  if (totalPages <= 1) return null;

  function buildHref(targetPage: number): string {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(preservedParams)) {
      if (v) params.set(k, v);
    }
    if (targetPage > 1) {
      params.set("page", String(targetPage));
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-center gap-1.5 pt-10"
    >
      <Link
        href={buildHref(Math.max(1, page - 1))}
        aria-disabled={page <= 1}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded border border-ph-border text-sm transition-colors",
          page <= 1
            ? "pointer-events-none opacity-35 text-ph-subtle"
            : "bg-ph-surface text-ph-muted hover:text-white hover:border-zinc-500"
        )}
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Link>

      {pages.map((p) => {
        const isCurrent = p === page;
        return (
          <Link
            key={p}
            href={buildHref(p)}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "inline-flex h-9 min-w-9 px-3 items-center justify-center rounded border text-xs font-medium transition-colors",
              isCurrent
                ? "border-white bg-white text-black font-semibold"
                : "border-ph-border bg-ph-surface text-ph-muted hover:text-white hover:border-zinc-500"
            )}
          >
            {p}
          </Link>
        );
      })}

      <Link
        href={buildHref(Math.min(totalPages, page + 1))}
        aria-disabled={page >= totalPages}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded border border-ph-border text-sm transition-colors",
          page >= totalPages
            ? "pointer-events-none opacity-35 text-ph-subtle"
            : "bg-ph-surface text-ph-muted hover:text-white hover:border-zinc-500"
        )}
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </nav>
  );
}
