import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const StatusBadge = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <span
    className={cn("inline-block rounded-2xl px-2.5 py-1 text-xs font-medium", className)}
  >
    {children}
  </span>
);
