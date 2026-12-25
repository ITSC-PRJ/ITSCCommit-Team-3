'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bot, Send, FileText, Bell, RefreshCw, CheckCheck } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { cn, formatRelativeTimeVN } from '@/components/crowflow/utils';
import { ProjectCodeChip } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';
import type { BotMessageType } from '@/components/crowflow/types';

const FILTER_OPTIONS: Array<{ id: 'all' | BotMessageType; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'zalo_command', label: 'Zalo Bot' },
  { id: 'report', label: 'Báo cáo' },
  { id: 'update', label: 'Cập nhật' },
  { id: 'system', label: 'Hệ thống' },
];

export function MessagesCenter() {
  const { messages, visibleProjects, isAdmin, currentUser, sendBotMessage, markAllMessagesRead } =
    useAppStore();
  const [filter, setFilter] = useState<'all' | BotMessageType>('all');
  const [draft, setDraft] = useState('');
  const [nowMs, setNowMs] = useState<number>(Date.now());

  useEffect(() => {
    setNowMs(Date.now());
  }, [messages.length]);

  const scopedMessages = useMemo(() => {
    if (!currentUser) return [];
    if (isAdmin) return messages;
    const allowedCodes = new Set(visibleProjects.map((p) => p.code.toUpperCase()));
    return messages.filter((m) => !m.projectCode || allowedCodes.has(m.projectCode.toUpperCase()));
  }, [messages, visibleProjects, isAdmin, currentUser]);

  const filtered = useMemo(() => {
    if (filter === 'all') return scopedMessages;
    return scopedMessages.filter((m) => m.type === filter);
  }, [scopedMessages, filter]);

  const unreadCount = useMemo(() => scopedMessages.filter((m) => m.unread).length, [scopedMessages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    sendBotMessage(draft);
    setDraft('');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Zalo Bot Command Simulator Bar */}
      <div className="soft-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-raised border border-hairline">
              <Bot className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
            </span>
            <div>
              <h2 className="text-sm font-medium text-ink-primary">
                Giả lập lệnh Zalo Bot
              </h2>
              <p className="text-xs text-ink-secondary">
                Gửi mã dự án như <code className="font-mono text-ink-primary">#ITSC-WEB01</code> để xem phản hồi tự động
              </p>
            </div>
          </div>
          {unreadCount > 0 && (
            <Button variant="secondary" size="sm" onClick={markAllMessagesRead}>
              <CheckCheck className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
              Đánh dấu đã đọc ({unreadCount})
            </Button>
          )}
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nhập mã dự án, VD: #ITSC-HACK26"
            className="input-field h-11 sm:h-10 flex-1 min-w-0 rounded-lg px-3 text-sm"
            aria-label="Gửi lệnh giả lập tới Zalo Bot"
          />
          <Button type="submit" variant="primary" size="md" className="h-11 sm:h-10 shrink-0">
            <Send className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">Gửi lệnh</span>
          </Button>
        </form>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setFilter(opt.id)}
            className={cn(
              'h-10 sm:h-8 rounded-lg border px-3 text-xs font-medium transition-colors',
              filter === opt.id
                ? 'active-step'
                : 'border-hairline bg-card text-ink-secondary hover:text-ink-primary'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Message Feed */}
      <div className="space-y-3">
        {filtered.map((msg) => {
          const Icon =
            msg.type === 'zalo_command'
              ? Bot
              : msg.type === 'report'
              ? FileText
              : msg.type === 'update'
              ? RefreshCw
              : Bell;
          return (
            <div
              key={msg.id}
              className={cn(
                'soft-card rounded-2xl p-4 flex items-start gap-3 transition-colors',
                msg.unread && 'border-[var(--accent-border)]'
              )}
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised border border-hairline">
                <Icon className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink-primary">
                    {msg.senderName}
                  </span>
                  <span className="rounded-md bg-raised border border-hairline px-2 py-0.5 text-xs text-ink-muted">
                    {msg.senderRoleLabel}
                  </span>
                  {msg.projectCode && <ProjectCodeChip code={msg.projectCode} />}
                  {msg.unread && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-accent"
                      aria-label="Chưa đọc"
                    />
                  )}
                  <span className="ml-auto text-xs text-ink-muted tabular-nums">
                    {formatRelativeTimeVN(msg.createdAt, nowMs)}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {msg.content}
                </p>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="soft-card rounded-2xl px-6 py-10 text-center text-sm text-ink-muted">
            Chưa có tin nhắn nào trong mục này
          </div>
        )}
      </div>
    </div>
  );
}
