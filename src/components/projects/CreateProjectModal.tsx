'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Check } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/CrowButton';
import { Avatar } from '@/components/ui/Badge';
import { DeadlinePicker } from './DeadlinePicker';
import { useAppStore } from '@/components/crowflow/store';
import { cn, generateProjectCode, toDateKey, toVietnamDeadlineISO } from '@/components/crowflow/utils';

interface CreateProjectModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateProjectModal({ open, onClose }: CreateProjectModalProps) {
  const { clubMembers: users, projects, createProject } = useAppStore();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('23:59');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && !date) {
      setDate(toDateKey(new Date(Date.now() + 3 * 86400000)));
    }
  }, [open, date]);

  const isDirty = Boolean(
    name.trim() || code.trim() || description.trim() || memberIds.length > 0
  );

  useEffect(() => {
    if (!open || !isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [open, isDirty]);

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
    setMemberIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const allFilteredSelected =
    filteredMembers.length > 0 && filteredMembers.every((u) => memberIds.includes(u.id));

  const toggleSelectAllMembers = () => {
    if (filteredMembers.length === 0) return;
    if (allFilteredSelected) {
      const removeSet = new Set(filteredMembers.map((u) => u.id));
      setMemberIds((prev) => prev.filter((id) => !removeSet.has(id)));
    } else {
      setMemberIds((prev) => Array.from(new Set([...prev, ...filteredMembers.map((u) => u.id)])));
    }
  };

  const handleAutoGenerate = () => {
    const existing = projects.map((p) => p.code);
    setCode(generateProjectCode(name || 'Du an moi', existing));
  };

  const resetForm = () => {
    setName('');
    setCode('');
    setDescription('');
    setDate(toDateKey(new Date(Date.now() + 3 * 86400000)));
    setTime('23:59');
    setMemberIds([]);
    setMemberSearch('');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Vui lòng nhập tên dự án');
      return;
    }
    const finalCode = (code.trim() || generateProjectCode(name, projects.map((p) => p.code))).toUpperCase();
    if (!date) {
      setError('Vui lòng chọn ngày deadline');
      return;
    }
    const deadlineISO = toVietnamDeadlineISO(date, time || '23:59');

    const res = createProject({
      name,
      code: finalCode,
      description,
      memberIds,
      deadline: deadlineISO,
      keywords: [],
    });
    if (!res.ok) {
      setError(res.error ?? 'Không thể tạo dự án');
      return;
    }
    resetForm();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tạo dự án mới"
      description="Khởi tạo dự án CLB ITSC kèm mã định danh cho Zalo Bot"
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="proj-name" className="mb-2 block text-xs font-medium text-ink-secondary">
            Tên dự án <span className="text-[#e5484d]">*</span>
          </label>
          <input
            id="proj-name"
            name="name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Thiết kế Landing Page ITSC Summit 2026"
            className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="proj-code" className="mb-2 block text-xs font-medium text-ink-secondary">
            Mã dự án (Zalo Bot) <span className="text-[#e5484d]">*</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              id="proj-code"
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
          date={date}
          time={time}
          onDateChange={setDate}
          onTimeChange={setTime}
        />

        <div>
          <label htmlFor="proj-desc" className="mb-2 block text-xs font-medium text-ink-secondary">
            Mô tả ngắn gọn
          </label>
          <textarea
            id="proj-desc"
            name="description"
            autoComplete="off"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mục tiêu, đầu ra chính hoặc lưu ý cho nhóm"
            className="input-field w-full rounded-lg px-3 py-2 text-sm resize-none"
          />
        </div>

        {/* Project participants (multi select) */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="proj-member-search" className="text-xs font-medium text-ink-secondary">
              Thành viên tham gia dự án
            </label>
            <div className="flex items-center gap-3">
              {filteredMembers.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllMembers}
                  className="text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  {allFilteredSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                </button>
              )}
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                Đã chọn: {memberIds.length}
              </span>
            </div>
          </div>
          <div className="relative mb-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              id="proj-member-search"
              name="proj-member-search"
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
                    <Avatar name={user.name} color={user.avatarColor} avatarUrl={user.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-primary">{user.name}</p>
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
                    {checked && <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />}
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
          <p role="alert" className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1 sm:flex-initial">
            Hủy
          </Button>
          <Button type="submit" variant="primary" className="flex-1 sm:flex-initial">
            Tạo dự án
          </Button>
        </div>
      </form>
    </Modal>
  );
}
