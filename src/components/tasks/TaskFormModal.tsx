'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Check, ListChecks } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/CrowButton';
import { Avatar } from '@/components/ui/Badge';
import { useAppStore } from '@/components/crowflow/store';
import { serializeChecklistMarkdown } from '@/components/crowflow/diff';
import { DeadlinePicker } from '@/components/projects/DeadlinePicker';
import {
  cn,
  toDateKey,
  toLocalDateInput,
  toVietnamDeadlineISO,
} from '@/components/crowflow/utils';
import type { Task } from '@/components/crowflow/types';

interface TaskFormFieldsProps {
  mode: 'create' | 'edit';
  fixedProjectId?: string;
  initialTask?: Task;
  onSuccess: (taskId?: string) => void;
  onCancel?: () => void;
}

export function TaskFormFields({
  mode,
  fixedProjectId,
  initialTask,
  onSuccess,
  onCancel,
}: TaskFormFieldsProps) {
  const { clubMembers: users, projects, isAdmin, createTask, updateTaskWithDiff } =
    useAppStore();

  const manageableProjects = useMemo(
    () => (isAdmin ? projects : []),
    [projects, isAdmin]
  );

  const initialDateParts = initialTask
    ? toLocalDateInput(initialTask.deadline)
    : {
        date: '',
        time: '20:00',
      };

  const [projectId, setProjectId] = useState(
    fixedProjectId ?? initialTask?.projectId ?? manageableProjects[0]?.id ?? ''
  );
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [date, setDate] = useState(initialDateParts.date);
  const [time, setTime] = useState(initialDateParts.time);
  const [checklistMd, setChecklistMd] = useState(
    initialTask
      ? serializeChecklistMarkdown(initialTask.checklist)
      : '- [ ] \n- [ ] '
  );
  const [assigneeIds, setAssigneeIds] = useState<string[]>(initialTask?.assigneeIds ?? []);
  const [memberQuery, setMemberQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!initialTask && !date) {
      setDate(toDateKey(new Date(Date.now() + 2 * 86400000)));
    }
  }, [initialTask, date]);

  useEffect(() => {
    if (fixedProjectId || initialTask) return;
    setProjectId((prev) =>
      prev && manageableProjects.some((p) => p.id === prev)
        ? prev
        : manageableProjects[0]?.id ?? ''
    );
  }, [fixedProjectId, initialTask, manageableProjects]);

  const initialChecklistMd = initialTask
    ? serializeChecklistMarkdown(initialTask.checklist)
    : '- [ ] \n- [ ] ';
  const isDirty = initialTask
    ? title !== initialTask.title ||
      description !== initialTask.description ||
      checklistMd !== initialChecklistMd ||
      assigneeIds.join(',') !== initialTask.assigneeIds.join(',')
    : Boolean(title.trim() || description.trim() || checklistMd !== '- [ ] \n- [ ] ' || assigneeIds.length > 0);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (initialTask) {
      const parts = toLocalDateInput(initialTask.deadline);
      setProjectId(initialTask.projectId);
      setTitle(initialTask.title);
      setDescription(initialTask.description);
      setDate(parts.date);
      setTime(parts.time);
      setChecklistMd(serializeChecklistMarkdown(initialTask.checklist));
      setAssigneeIds(initialTask.assigneeIds);
    }
  }, [initialTask]);

  const activeProjectId = fixedProjectId ?? projectId;
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId),
    [projects, activeProjectId]
  );

  // Task assignees are scoped strictly to the project's members (plus existing assignees when editing)
  const projectMembers = useMemo(() => {
    const allowedIds = new Set(activeProject?.memberIds ?? []);
    if (mode === 'edit' && initialTask) {
      initialTask.assigneeIds.forEach((id) => allowedIds.add(id));
    }
    return users.filter((u) => allowedIds.has(u.id));
  }, [users, activeProject, mode, initialTask]);

  useEffect(() => {
    if (mode !== 'create') return;
    const allowedIds = new Set(activeProject?.memberIds ?? []);
    setAssigneeIds((prev) => {
      const next = prev.filter((id) => allowedIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [mode, activeProject]);

  const filteredUsers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return projectMembers;
    return projectMembers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.position.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [projectMembers, memberQuery]);

  const allFilteredSelected =
    filteredUsers.length > 0 && filteredUsers.every((u) => assigneeIds.includes(u.id));

  const toggleSelectAllAssignees = () => {
    if (filteredUsers.length === 0) return;
    if (allFilteredSelected) {
      const removeSet = new Set(filteredUsers.map((u) => u.id));
      setAssigneeIds((prev) => prev.filter((id) => !removeSet.has(id)));
    } else {
      setAssigneeIds((prev) => Array.from(new Set([...prev, ...filteredUsers.map((u) => u.id)])));
    }
  };

  const previewLines = useMemo(() => {
    return checklistMd
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !/^[-*]\s*\[[ xX]\]\s*$/.test(l));
  }, [checklistMd]);

  const toggleAssignee = (id: string) => {
    setAssigneeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const appendChecklistLine = () => {
    setChecklistMd((prev) => (prev.trim() ? `${prev.trimEnd()}\n- [ ] ` : '- [ ] '));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fixedProjectId && !projectId) {
      setError('Vui lòng chọn dự án');
      return;
    }
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề task');
      return;
    }
    if (!date) {
      setError('Vui lòng chọn ngày deadline cho task');
      return;
    }
    const deadlineISO = toVietnamDeadlineISO(date, time || '20:00');
    const deadlineMs = new Date(deadlineISO).getTime();
    if (Number.isNaN(deadlineMs)) {
      setError('Deadline không hợp lệ');
      return;
    }
    if (mode === 'create' && deadlineMs <= Date.now()) {
      setError('Deadline phải nằm trong tương lai (giờ Việt Nam GMT+7)');
      return;
    }
    const primaryAssignee = users.find((u) => u.id === assigneeIds[0])?.username ?? '';

    if (mode === 'edit' && initialTask) {
      updateTaskWithDiff(initialTask.id, {
        title,
        description,
        deadline: deadlineISO,
        assignee: primaryAssignee,
        assigneeIds,
        checklistMarkdown: checklistMd,
      });
      onSuccess(initialTask.id);
      return;
    }

    const res = createTask({
      projectId: fixedProjectId ?? projectId,
      title,
      description,
      deadline: deadlineISO,
      assignee: primaryAssignee,
      assigneeIds,
      checklistMarkdown: checklistMd,
    });
    onSuccess(res.task?.id);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!fixedProjectId && mode === 'create' && (
        <div>
          <label htmlFor="task-project" className="mb-2 block text-xs font-medium text-ink-secondary">
            Dự án <span className="text-[#e5484d]">*</span>
          </label>
          <select
            id="task-project"
            name="projectId"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
          >
            {manageableProjects.map((p) => (
              <option key={p.id} value={p.id} className="bg-card text-ink-primary">
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="task-title" className="mb-2 block text-xs font-medium text-ink-secondary">
          Tiêu đề task <span className="text-[#e5484d]">*</span>
        </label>
        <input
          id="task-title"
          name="title"
          type="text"
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Thiết kế poster đếm ngược 3 ngày"
          className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
        />
      </div>

      <DeadlinePicker
        date={date}
        time={time}
        onDateChange={setDate}
        onTimeChange={setTime}
        disallowPast={mode === 'create'}
      />

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label htmlFor="task-desc" className="text-xs font-medium text-ink-secondary">
            Nội dung & yêu cầu
          </label>
          {mode === 'edit' && (
            <span className="text-xs text-[#15803d] dark:text-[#6fd3a2]">
              Nội dung mới sẽ tự tô xanh
            </span>
          )}
        </div>
        <textarea
          id="task-desc"
          name="description"
          autoComplete="off"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả mục tiêu, định dạng đầu ra, link tham khảo"
          className="input-field w-full rounded-lg px-3 py-2 text-sm resize-y"
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label htmlFor="task-checklist" className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <ListChecks className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
            Đầu việc
          </label>
          <button
            type="button"
            onClick={appendChecklistLine}
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Thêm dòng
          </button>
        </div>
        <textarea
          id="task-checklist"
          name="checklist"
          autoComplete="off"
          spellCheck={false}
          rows={4}
          value={checklistMd}
          onChange={(e) => setChecklistMd(e.target.value)}
          placeholder={'- [ ] Phác thảo wireframe\n- [ ] Kiểm thử trên mobile'}
          className="input-field w-full rounded-lg px-3 py-2 font-mono text-xs leading-relaxed resize-y"
        />
        <p className="mt-1 text-xs text-ink-muted">
          Dùng <code className="font-mono">- [ ]</code> (chưa xong) hoặc{' '}
          <code className="font-mono">- [x]</code> (đã xong) · Hiện có{' '}
          <strong className="text-ink-secondary tabular-nums">{previewLines.length}</strong> mục
        </p>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="task-member-search" className="text-xs font-medium text-ink-secondary">
            Thành viên tham gia
          </label>
          <div className="flex items-center gap-3">
            {filteredUsers.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllAssignees}
                className="text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                {allFilteredSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
              </button>
            )}
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              Đã chọn {assigneeIds.length}
            </span>
          </div>
        </div>
        {projectMembers.length > 0 && (
          <div className="relative mb-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              id="task-member-search"
              name="memberSearch"
              type="search"
              autoComplete="off"
              spellCheck={false}
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              placeholder="Tìm thành viên theo tên, username hoặc ban"
              className="input-field h-10 sm:h-9 w-full rounded-lg pl-9 pr-3 text-sm"
            />
          </div>
        )}
        <div className="max-h-44 overflow-y-auto overscroll-contain rounded-xl border border-hairline bg-raised/50 p-1 grid grid-cols-1 sm:grid-cols-2 gap-1">
          {filteredUsers.map((user) => {
            const selected = assigneeIds.includes(user.id);
            return (
              <button
                key={user.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleAssignee(user.id)}
                className={cn(
                  'flex min-h-12 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors border',
                  selected
                    ? 'active-step'
                    : 'border-transparent hover:bg-card text-ink-secondary'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar name={user.name} color={user.avatarColor} avatarUrl={user.avatarUrl} size="xs" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-ink-primary">{user.name}</p>
                    <p className="truncate text-xs text-ink-muted">
                      @{user.username} · {user.position}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'flex h-5 w-5 sm:h-4 sm:w-4 shrink-0 items-center justify-center rounded border',
                    selected
                      ? 'bg-accent border-accent text-white'
                      : 'border-[var(--border-strong)]'
                  )}
                >
                  {selected && <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />}
                </span>
              </button>
            );
          })}
          {projectMembers.length === 0 && (
            <p className="sm:col-span-2 px-3 py-4 text-center text-xs text-ink-muted">
              Dự án này chưa có thành viên tham gia. Hãy chọn thành viên khi tạo dự án.
            </p>
          )}
          {projectMembers.length > 0 && filteredUsers.length === 0 && (
            <p className="sm:col-span-2 px-3 py-4 text-center text-xs text-ink-muted">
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
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} className="flex-1 sm:flex-initial">
            Hủy
          </Button>
        )}
        <Button type="submit" variant="primary" className="flex-1 sm:flex-initial">
          {mode === 'edit' ? 'Lưu' : 'Tạo task'}
        </Button>
      </div>
    </form>
  );
} 

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  fixedProjectId?: string;
  initialTask?: Task;
}

export function TaskFormModal({
  open,
  onClose,
  mode,
  fixedProjectId,
  initialTask,
}: TaskFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'edit' ? 'Chỉnh sửa task' : 'Tạo task mới'}
      description={
        mode === 'edit'
          ? 'Nội dung chữ hoặc đầu việc mới thêm sẽ được tô xanh lá dịu'
          : undefined
      }
      size="lg"
    >
      <TaskFormFields
        mode={mode}
        fixedProjectId={fixedProjectId}
        initialTask={initialTask}
        onSuccess={() => onClose()}
        onCancel={onClose}
      />
    </Modal>
  );
}
