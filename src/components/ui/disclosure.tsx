import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Accessible show/hide panel built on native <details>/<summary> — works without
 * client JavaScript and is keyboard/screen-reader friendly.
 */
export function Disclosure({
  summary,
  children,
  className,
  panelClassName,
  defaultOpen,
}: {
  summary: string;
  children: ReactNode;
  className?: string;
  panelClassName?: string;
  defaultOpen?: boolean;
}) {
  return (
    <details className={cn("group", className)} open={defaultOpen}>
      <summary
        className={cn(
          "inline-flex cursor-pointer list-none items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium hover:bg-[var(--color-surface)]",
          "[&::-webkit-details-marker]:hidden",
        )}
      >
        <span className="transition-transform group-open:rotate-90" aria-hidden>
          ▸
        </span>
        {summary}
      </summary>
      <div className={cn("mt-4", panelClassName)}>{children}</div>
    </details>
  );
}
