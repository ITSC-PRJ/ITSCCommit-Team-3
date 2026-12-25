'use client';

import React from 'react';
import { Check } from 'lucide-react';
import type { ChecklistItem } from '@/components/crowflow/types';
import { cn } from '@/components/crowflow/utils';

interface TaskChecklistProps {
  items: ChecklistItem[];
  canToggle: boolean;
  onToggle: (itemId: string) => void;
}

export function TaskChecklist({ items, canToggle, onToggle }: TaskChecklistProps) {
  if (items.length === 0) return null;

  const doneCount = items.filter((i) => i.completed).length;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>Đầu việc chi tiết (checklist)</span>
        <span className="font-mono tabular-nums">
          {doneCount}/{items.length} hoàn thành
        </span>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              disabled={!canToggle}
              onClick={() => onToggle(item.id)}
              title={
                canToggle
                  ? 'Nhấn để đánh dấu hoàn thành'
                  : 'Chỉ thành viên được giao hoặc Admin mới có thể tick mục này'
              }
              className={cn(
                'flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150',
                item.isHighlighted
                  ? 'diff-highlight-row'
                  : 'bg-raised/60 border border-transparent hover:border-hairline',
                canToggle ? 'cursor-pointer hover:bg-raised' : 'cursor-default opacity-80'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                  item.completed
                    ? 'bg-accent border-accent text-white dark:text-[#0b0d14]'
                    : 'border-[var(--border-strong)] bg-card'
                )}
              >
                {item.completed && <Check className="h-3 w-3" strokeWidth={2} />}
              </span>
              <span
                className={cn(
                  'flex-1 leading-snug',
                  item.completed ? 'line-through text-ink-muted' : 'text-ink-primary'
                )}
              >
                {item.text}
              </span>
              {item.isHighlighted && (
                <span className="shrink-0 rounded bg-[#16a34a]/15 dark:bg-[#4cc38a]/20 px-2 py-0.5 text-xs font-medium text-[#15803d] dark:text-[#7edba9]">
                  Mới
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
