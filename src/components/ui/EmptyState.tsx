import React from "react";
import { CrowMascot } from "@/components/CrowMascot";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="soft-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div className="mb-4">
        <CrowMascot size={64} className="h-16 w-16" />
      </div>
      <h2 className="text-base font-medium text-ink-primary">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
