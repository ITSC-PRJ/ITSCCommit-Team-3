import React from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, Clock, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Role, TaskStatus } from "@/contracts/types";

export function TaskStatusBadge({
  status,
  overdue = false,
}: {
  status: TaskStatus;
  overdue?: boolean;
}) {
  if (overdue && status !== "Hoàn thành") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#dc2626]/35 bg-[#dc2626]/12 px-2 py-1 text-xs font-medium text-[#991b1b] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/16 dark:text-[#fca5a5]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Quá hạn
      </span>
    );
  }

  if (status === "Hoàn thành") {
    return (
      <span className="border-strong-token bg-raised text-ink-primary inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium">
        <CheckCircle2 className="text-accent-brand h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Hoàn thành
      </span>
    );
  }

  if (status === "Chờ kiểm tra") {
    return (
      <span className="bg-accent-brand border-accent-token inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium text-white dark:text-[#0c0816]">
        <Eye className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Chờ kiểm tra
      </span>
    );
  }

  if (status === "Đang làm") {
    return (
      <span className="bg-accent-soft border-accent-token text-accent-brand inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium">
        <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Đang làm
      </span>
    );
  }

  return (
    <span className="border-hairline bg-raised text-ink-secondary inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium">
      <CircleDashed className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      Đã giao
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  if (role === "admin") {
    return (
      <span className="bg-accent-soft border-accent-token text-accent-brand inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium">
        Admin
      </span>
    );
  }
  return (
    <span className="border-hairline bg-raised text-ink-secondary inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium">
      Member
    </span>
  );
}

export function Avatar({
  name,
  color = "#5B5BD6",
  size = "md",
  className,
}: {
  name: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length === 0
      ? "CF"
      : parts.length === 1
      ? parts[0].slice(0, 2).toUpperCase()
      : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();

  const sizeMap = {
    xs: "h-6 w-6 text-[11px]",
    sm: "h-7 w-7 text-[11px]",
    md: "h-9 w-9 text-xs",
    lg: "h-12 w-12 text-sm",
  };

  return (
    <span
      title={name}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium text-white ring-1 ring-white/15",
        sizeMap[size],
        className
      )}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  );
}
