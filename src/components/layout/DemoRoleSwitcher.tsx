'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Shield, User as UserIcon, ChevronDown, ChevronUp } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { cn } from '@/components/crowflow/utils';
import type { DemoRolePreset } from '@/components/crowflow/types';

const ROLE_OPTIONS: Array<{
  id: DemoRolePreset;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'admin', label: 'Admin', icon: Shield },
  { id: 'member', label: 'Member', icon: UserIcon },
];

export function DemoRoleSwitcher() {
  const { currentUser, isAdmin, switchDemoRole } = useAppStore();
  const [collapsed, setCollapsed] = useState(true);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (collapsed) return;
    const onPointerDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setCollapsed(true);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCollapsed(true);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [collapsed]);

  if (!currentUser) return null;

  const activePreset: DemoRolePreset = isAdmin ? 'admin' : 'member';
  const activeLabel = activePreset === 'admin' ? 'Admin' : 'Member';

  if (collapsed) {
    return (
      <div className="fixed bottom-24 lg:bottom-5 right-4 z-30">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-expanded={false}
          aria-label={`Demo: ${activeLabel} — Mở thanh chuyển đổi vai trò`}
          className="floating-panel inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium text-ink-primary hover:border-[var(--border-strong)] transition-colors"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
          <span>Demo: {activeLabel}</span>
          <ChevronUp className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
        </button>
      </div>
    );
  }

  return (
    <aside
      ref={panelRef}
      aria-label="Thanh chuyển đổi vai trò kiểm thử Demo"
      className="fixed bottom-24 lg:bottom-5 right-4 z-30 floating-panel rounded-xl bg-card p-2 max-w-[calc(100vw-2rem)]"
    >
      <div className="flex items-center justify-between gap-3 px-2 pb-2">
        <div className="min-w-0">
          <p className="text-xs text-ink-muted">Chế độ xem Demo</p>
          <p className="truncate text-xs font-medium text-ink-primary">
            {currentUser.name}
            <span className="font-normal text-ink-secondary"> · {currentUser.position}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Thu gọn thanh chuyển đổi vai trò"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-raised hover:text-ink-primary transition-colors"
        >
          <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-raised border border-hairline p-1">
        {ROLE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = activePreset === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => switchDemoRole(opt.id)}
              className={cn(
                'inline-flex h-9 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium transition-colors duration-150',
                active
                  ? 'btn-primary'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
