import type { ReactNode } from "react";

type BadgeTone = "green" | "red" | "blue" | "purple" | "amber" | "slate";

interface StatusBadgeProps {
  tone: BadgeTone;
  children: ReactNode;
}

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
