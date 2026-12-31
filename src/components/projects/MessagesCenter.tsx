'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  FileText,
  Bell,
  RefreshCw,
  CheckCheck,
  CalendarClock,
  Users,
  ArrowUpRight,
  Check,
  X,
  Pencil,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import {
  cn,
  formatDateTimeVN,
  formatRelativeTimeVN,
  isMessageUnreadForUser,
} from '@/components/crowflow/utils';
import { ProjectCodeChip } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';
import type { BotMessageType } from '@/components/crowflow/types';
import { EditZaloDraftModal } from './EditZaloDraftModal';

const FILTER_OPTIONS: Array<{ id: 'all' | BotMessageType; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'zalo_command', label: 'Zalo Bot' },
  { id: 'report', label: 'Báo cáo' },
  { id: 'update', label: 'Cập nhật' },
  { id: 'system', label: 'Hệ thống' },
];

export function MessagesCenter() {
  const {
    messages,
    projects,
    visibleProjects,
    clubMembers,
    isAdmin,
    currentUser,
    zaloSimStep,
    confirmZaloProject,
    rejectZaloProject,
    markAllMessagesRead,
  } = useAppStore();
  const [filter, setFilter] = useState<'all' | BotMessageType>('all');
  const [urlReady, setUrlReady] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('msgType');
    if (
      param === 'zalo_command' ||
      param === 'report' ||
      param === 'update' ||
      param === 'system'
    ) {
      setFilter(param);
    }
    setUrlReady(true);
  }, []);

  useEffect(() => {
    if (!urlReady) return;
    const params = new URLSearchParams(window.location.search);
    if (filter === 'all') params.delete('msgType');
    else params.set('msgType', filter);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [urlReady, filter]);

  useEffect(() => {
    setNowMs(Date.now());
  }, [messages.length]);

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of clubMembers) {
      map.set(member.id, member.name);
    }
    return map;
  }, [clubMembers]);

  const editingMessage = useMemo(() => {
    if (!editingMessageId) return null;
    const found = messages.find((m) => m.id === editingMessageId) ?? null;
    if (!found || found.zaloEvent?.confirmationStatus !== 'pending') return null;
    return found;
  }, [editingMessageId, messages]);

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

  const unreadCount = useMemo(
    () => scopedMessages.filter((m) => isMessageUnreadForUser(m, currentUser?.id)).length,
    [scopedMessages, currentUser?.id]
  );

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Filter pills & Mark all read */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="planner-segmented inline-flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full p-1">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={cn(
                'h-10 sm:h-8 rounded-full border border-transparent px-3.5 text-xs font-medium transition-colors',
                filter === opt.id
                  ? 'planner-pill-active'
                  : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={markAllMessagesRead}>
            <CheckCheck className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
            Đánh dấu đã đọc ({unreadCount})
          </Button>
        )}
      </div>

      {/* Live Zalo Bot processing status */}
      {zaloSimStep !== null && (
        <div
          role="status"
          aria-live="polite"
          className="soft-card rounded-2xl px-4 py-3 flex items-center gap-3 text-xs sm:text-sm text-ink-secondary border-[var(--accent-border)]"
        >
          <span
            className="h-4 w-4 shrink-0 rounded-full border-2 border-accent border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <span>
            {zaloSimStep === 'reading'
              ? 'Zalo Bot đang đọc tin nhắn mới từ Zalo…'
              : 'Zalo Bot đang trích xuất thông tin & gửi phiếu xác nhận cho Admin…'}
          </span>
        </div>
      )}

      {/* Message Feed */}
      <div className="space-y-3">
        {filtered.map((msg, idx) => {
          const Icon =
            msg.type === 'zalo_command'
              ? Bot
              : msg.type === 'report'
              ? FileText
              : msg.type === 'update'
              ? RefreshCw
              : Bell;
          const isUnread = isMessageUnreadForUser(msg, currentUser?.id);
          const zaloEvent = msg.zaloEvent;
          const isPending = zaloEvent?.confirmationStatus === 'pending';
          const isConfirmed = zaloEvent?.confirmationStatus === 'confirmed';
          const isRejected = zaloEvent?.confirmationStatus === 'rejected';
          const projectExists = Boolean(
            zaloEvent?.projectId && projects.some((p) => p.id === zaloEvent.projectId)
          );
          const memberNames =
            zaloEvent?.memberIds
              ?.map((id) => memberNameById.get(id))
              .filter((v): v is string => Boolean(v)) ?? [];

          return (
            <div
              key={msg.id}
              style={{ '--stagger': Math.min(idx, 5) } as React.CSSProperties}
              className={cn(
                'soft-card animate-stagger rounded-[22px] p-4 sm:p-5 flex items-start gap-3 transition-colors hover:border-[var(--border-strong)]',
                isUnread && 'border-[var(--accent-border)]'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors',
                  isUnread || isPending
                    ? 'border-[var(--accent-border)] bg-accent-soft text-accent'
                    : 'bg-raised border-hairline text-ink-muted'
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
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
                  {zaloEvent && (
                    <span
                      className={cn(
                        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium',
                        isConfirmed
                          ? 'bg-[#16a34a]/10 dark:bg-[#4cc38a]/14 border-[#16a34a]/25 dark:border-[#4cc38a]/30 text-[#15803d] dark:text-[#7edba9]'
                          : isRejected
                          ? 'bg-[#dc2626]/10 dark:bg-[#e5484d]/15 border-[#dc2626]/25 dark:border-[#e5484d]/30 text-[#b91c1c] dark:text-[#f29598]'
                          : 'bg-accent-soft border-[var(--accent-border)] text-accent'
                      )}
                    >
                      {isConfirmed
                        ? 'Đã xác nhận'
                        : isRejected
                        ? 'Đã hủy'
                        : 'Chờ Admin xác nhận'}
                    </span>
                  )}
                  {isPending && zaloEvent?.editedAt && (
                    <span className="rounded-md bg-raised border border-hairline px-2 py-0.5 text-xs text-ink-secondary">
                      Đã chỉnh sửa
                    </span>
                  )}
                  {isUnread && (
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

                {zaloEvent && (
                  <>
                    <div className="planner-dot-grid mt-3 rounded-2xl border border-hairline bg-raised/50 p-3.5 space-y-2">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-ink-primary break-words">
                          {zaloEvent.projectName}
                        </p>
                        {zaloEvent.projectDescription && (
                          <p className="text-xs text-ink-secondary break-words">
                            {zaloEvent.projectDescription}
                          </p>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted">
                        Đã đọc từ {zaloEvent.sourceChat} · {zaloEvent.zaloSenderName}
                      </p>
                      <blockquote className="border-l-2 border-accent pl-3 text-xs leading-relaxed text-ink-primary break-words">
                        {zaloEvent.rawZaloText}
                      </blockquote>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-ink-secondary tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarClock className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                          {formatDateTimeVN(zaloEvent.projectDeadline)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                          <span>
                            {zaloEvent.memberCount} thành viên
                            {memberNames.length > 0 ? ` (${memberNames.join(', ')})` : ''}
                          </span>
                        </span>
                        {isConfirmed && projectExists && (
                          <Link
                            href={`/projects/${zaloEvent.projectId}`}
                            className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                          >
                            Xem dự án
                            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
                      {isPending && isAdmin && (
                        <>
                          <span className="text-xs text-ink-secondary">
                            Duyệt bản nháp để đưa dự án vào danh sách?
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setEditingMessageId(msg.id)}
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                              Chỉnh sửa
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => confirmZaloProject(msg.id)}
                            >
                              <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                              Xác nhận
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => rejectZaloProject(msg.id)}
                            >
                              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                              Hủy dự án
                            </Button>
                          </div>
                        </>
                      )}

                      {isPending && !isAdmin && (
                        <span className="text-xs text-ink-muted">
                          Đang chờ Admin xác nhận bản nháp này.
                        </span>
                      )}

                      {isConfirmed && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#15803d] dark:text-[#7edba9]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                          <span>
                            {zaloEvent.confirmedBy ?? 'Admin'} đã xác nhận · Dự án đã vào danh sách &amp; Zalo Bot đã phản hồi về {zaloEvent.sourceChat}
                            {!projectExists ? ' (dự án đã bị xóa sau đó)' : ''}
                          </span>
                        </span>
                      )}

                      {isRejected && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#b91c1c] dark:text-[#f29598]">
                          <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                          <span>
                            {zaloEvent.confirmedBy ?? 'Admin'} đã hủy bản nháp · Zalo Bot đã báo hủy về {zaloEvent.sourceChat}
                          </span>
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="soft-card rounded-2xl px-6 py-10 text-center">
            <p className="text-sm text-ink-muted">Chưa có tin nhắn nào trong mục này</p>
            <p className="mt-1 text-xs text-ink-muted">
              Các yêu cầu tạo dự án từ Zalo sẽ được Zalo Bot đồng bộ tự động tại đây.
            </p>
          </div>
        )}
      </div>

      <EditZaloDraftModal
        message={editingMessage}
        onClose={() => setEditingMessageId(null)}
      />
    </div>
  );
}
