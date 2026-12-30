'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Check } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/CrowButton';
import { Avatar } from '@/components/ui/Badge';
import { DeadlinePicker } from './DeadlinePicker';
import { useAppStore, type ZaloProjectDraftPayload } from '@/components/crowflow/store';
import type { BotMessage } from '@/components/crowflow/types';
import {
  cn,
  generateProjectCode,
  toDateKey,
  toLocalDateInput,
  toVietnamDeadlineISO,
} from '@/components/crowflow/utils';

interface EditZaloDraftModalProps {
  message: BotMessage | null;
  onClose: () => void;
}

export function EditZaloDraftModal({ message, onClose }: EditZaloDraftModalProps) {
  const {
    clubMembers: users,
    projects,
    messages,
    updateZaloProjectDraft,
    confirmZaloProject,
  } = useAppStore();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('23:59');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const ev = message?.zaloEvent;
    if (!ev) return;
    setName(ev.projectName);
    setCode((ev.projectCode ?? message.projectCode ?? '').toUpperCase());
    setDescription(ev.projectDescription ?? '');
    const local = toLocalDateInput(ev.projectDeadline);
    setDate(local.date);
    setTime(local.time);
    setMemberIds(ev.memberIds ?? []);
    setMemberSearch('');
    setError('');
  }, [message]);

  const filteredMembers = useMemo(() => {
    const term = memberSearch.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(term) ||
        u.position.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term)
    );
  }, [users, memberSearch]);

  const toggleMember = (id: string) => {
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getExistingCodes = () => [
    ...projects.map((p) => p.code),
    ...messages
      .filter(
        (m) => m.id !== message?.id && m.zaloEvent?.confirmationStatus === 'pending'
      )
      .map((m) => m.zaloEvent?.projectCode ?? m.projectCode ?? '')
      .filter(Boolean),
  ];

  const handleAutoGenerate = () => {
    setCode(generateProjectCode(name || 'Du an moi', getExistingCodes()));
  };

  const buildPayload = (): ZaloProjectDraftPayload | null => {
    setError('');
    if (!name.trim()) {
      setError('Vui lòng nhập tên dự án');
      return null;
    }
    const finalCode = (
      code.trim() || generateProjectCode(name, getExistingCodes())
    ).toUpperCase();
    if (!date) {
      setError('Vui lòng chọn ngày deadline');
      return null;
    }
    const deadlineISO = toVietnamDeadlineISO(date, time || '23:59');
    if (new Date(deadlineISO).getTime() <= Date.now()) {
      setError('Deadline phải ở thời điểm trong tương lai');
      return null;
    }
    return {
      name: name.trim(),
      code: finalCode,
      description: description.trim(),
      deadline: deadlineISO,
      memberIds,
    };
  };

  const handleSaveDraft = () => {
    if (!message) return;
    const payload = buildPayload();
    if (!payload) return;
    const res = updateZaloProjectDraft(message.id, payload);
    if (!res.ok) {
      setError(res.error ?? 'Không thể lưu chỉnh sửa bản nháp');
      return;
    }
    onClose();
  };

  const handleSaveAndConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message) return;
    const payload = buildPayload();
    if (!payload) return;
    const res = confirmZaloProject(message.id, payload);
    if (!res.ok) {
      setError(res.error ?? 'Không thể xác nhận dự án');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={Boolean(message)}
      onClose={onClose}
      title="Chỉnh sửa bản nháp từ Zalo Bot"
      description="Kiểm tra và điều chỉnh thông tin trước khi đưa dự án vào danh sách"
      size="lg"
    >
      <form onSubmit={handleSaveAndConfirm} className="space-y-4">
        <div>
          <label
            htmlFor="zalo-draft-name"
            className="mb-2 block text-xs font-medium text-ink-secondary"
          >
            Tên dự án <span className="text-[#e5484d]">*</span>
          </label>
          <input
            id="zalo-draft-name"
            name="name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nhập tên dự án"
            className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="zalo-draft-code"
            className="mb-2 block text-xs font-medium text-ink-secondary"
          >
            Mã dự án (Zalo Bot) <span className="text-[#e5484d]">*</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              id="zalo-draft-code"
              name="code"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ITSC-WEB02"
              className="input-field h-11 sm:h-10 flex-1 min-w-0 rounded-lg px-3 font-mono text-sm uppercase"
            />
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleAutoGenerate}
              className="h-11 sm:h-10 shrink-0"
              title="Gợi ý tự sinh mã"
            >
              <RefreshCw className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
              Tự sinh
            </Button>
          </div>
        </div>

        <DeadlinePicker
          date={date || toDateKey(new Date(Date.now() + 3 * 86400000))}
          time={time}
          onDateChange={setDate}
          onTimeChange={setTime}
          disallowPast
        />

        <div>
          <label
            htmlFor="zalo-draft-desc"
            className="mb-2 block text-xs font-medium text-ink-secondary"
          >
            Mô tả ngắn gọn
          </label>
          <textarea
            id="zalo-draft-desc"
            name="description"
            autoComplete="off"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mục tiêu, đầu ra chính hoặc lưu ý cho nhóm"
            className="input-field w-full rounded-lg px-3 py-2 text-sm resize-none"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="zalo-draft-member-search"
              className="text-xs font-medium text-ink-secondary"
            >
              Thành viên tham gia dự án
            </label>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              Đã chọn: {memberIds.length}
            </span>
          </div>
          <div className="relative mb-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              id="zalo-draft-member-search"
              name="zalo-draft-member-search"
              type="search"
              autoComplete="off"
              spellCheck={false}
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Tìm thành viên tham gia theo tên hoặc ban"
              className="input-field h-10 sm:h-9 w-full rounded-lg pl-9 pr-3 text-sm"
            />
          </div>
          <div className="max-h-44 overflow-y-auto rounded-xl border border-hairline bg-raised/50 p-1 space-y-1">
            {filteredMembers.map((user) => {
              const checked = memberIds.includes(user.id);
              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => toggleMember(user.id)}
                  aria-pressed={checked}
                  className={cn(
                    'flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors',
                    checked
                      ? 'active-step'
                      : 'border border-transparent hover:bg-card text-ink-secondary'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar
                      name={user.name}
                      color={user.avatarColor}
                      avatarUrl={user.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-primary">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-ink-muted">{user.position}</p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'flex h-5 w-5 sm:h-4 sm:w-4 shrink-0 items-center justify-center rounded border transition-colors',
                      checked
                        ? 'bg-accent border-accent text-white dark:text-[#0c0816]'
                        : 'border-[var(--border-strong)] bg-card'
                    )}
                  >
                    {checked && (
                      <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}
            {filteredMembers.length === 0 && (
              <p className="px-3 py-3 text-center text-xs text-ink-muted">
                Không tìm thấy thành viên phù hợp
              </p>
            )}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-hairline pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button type="button" variant="secondary" onClick={handleSaveDraft}>
            Lưu chỉnh sửa
          </Button>
          <Button type="submit" variant="primary">
            Lưu &amp; Xác nhận
          </Button>
        </div>
      </form>
    </Modal>
  );
}
