"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AlertTriangle, Check, CheckCircle2, CircleDashed, Clock, Copy, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Role, TaskStatus } from "@/contracts/types";
import { useTheme } from "@/components/ThemeContext";
import { isSafeHttpUrl } from "@/components/profilePrefs";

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
      <span className="bg-accent-soft border-accent-token text-accent-brand inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium">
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
      <span className="bg-accent-soft border-accent-token text-accent-brand inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium">
        Admin
      </span>
    );
  }
  return (
    <span className="border-hairline bg-raised text-ink-secondary inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium">
      Member
    </span>
  );
}

export function TaskCodeChip({
  id,
  code,
  className,
}: {
  id: number;
  code?: string;
  className?: string;
}) {
  const { addToast } = useTheme();
  const [copied, setCopied] = useState(false);
  const label = code?.trim() ? code.trim().toUpperCase() : `#${id}`;

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(label);
    } catch {
      // Clipboard fallback ignored gracefully
    }
    setCopied(true);
    addToast({
      title: `Đã sao chép mã ${label}`,
      variant: "success",
    });
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Sao chép mã ${label}`}
      aria-label={`Sao chép mã công việc ${label}`}
      className={cn(
        "keycap-code ease-calm inline-flex h-8 sm:h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 sm:px-2 font-mono text-xs font-medium tabular-nums text-ink-primary",
        "hover:border-strong-token transition-[background-color,border-color,transform] duration-150 active:scale-[0.98]",
        className
      )}
    >
      <span>{label}</span>
      {copied ? (
        <Check className="text-accent-brand h-3.5 w-3.5" strokeWidth={1.5} />
      ) : (
        <Copy className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} />
      )}
    </button>
  );
}

export function Avatar({
  name,
  color = "#5B5BD6",
  avatarUrl,
  size = "md",
  className,
}: {
  name: string;
  color?: string;
  avatarUrl?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length === 0
      ? "CF"
      : parts.length === 1
      ? parts[0].slice(0, 2).toUpperCase()
      : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();

  const sizeMap = {
    xs: { cls: "h-6 w-6 text-[11px]", px: 24 },
    sm: { cls: "h-7 w-7 text-[11px]", px: 28 },
    md: { cls: "h-9 w-9 text-xs", px: 36 },
    lg: { cls: "h-12 w-12 text-sm", px: 48 },
  };

  const validUrl = avatarUrl && isSafeHttpUrl(avatarUrl) && !imgFailed ? avatarUrl.trim() : "";

  if (validUrl) {
    return (
      <Image
        src={validUrl}
        alt={name}
        width={sizeMap[size].px}
        height={sizeMap[size].px}
        unoptimized
        onError={() => setImgFailed(true)}
        className={cn(
          "border-hairline shrink-0 rounded-full border object-cover",
          sizeMap[size].cls,
          className
        )}
      />
    );
  }

  return (
    <span
      title={name}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium text-white ring-1 ring-white/15",
        sizeMap[size].cls,
        className
      )}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  );
}
