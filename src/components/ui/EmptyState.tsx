import React from 'react';
import { CrowMascot } from './CrowMascot';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="soft-card rounded-2xl px-6 py-12 text-center flex flex-col items-center justify-center">
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-hairline bg-raised/70 shadow-[inset_0_1px_0_var(--inner-highlight)]">
        <CrowMascot size={64} className="h-16 w-16 pet-float" />
      </div>
      <h3 className="text-base font-medium text-ink-primary">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
