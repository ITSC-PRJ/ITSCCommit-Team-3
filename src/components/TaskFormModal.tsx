"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, RefreshCw, Search } from "lucide-react";
import type { Task, TaskStatus, User } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { createTask, updateTask } from "@/components/api";
import {
  generateTaskCode,
  getTaskUiMeta,
  getUserUiPref,
  parseIsoToDateTimeParts,
  setTaskUiMeta,
  stripVietnameseTones,
  toDateKey,
  toVietnamDeadlineISO,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { DeadlinePicker } from "@/components/DeadlinePicker";
import { Avatar } from "@/components/ui/Badge";
import { ActionButton } from "@/components/ui/ActionButton";
import { Modal } from "@/components/ui/Modal";

const ALL_STATUSES: TaskStatus[] = ["Đã giao", "Đang làm", "Chờ kiểm tra", "Hoàn thành"];

function getDefaultDeadlineDateKey(): string {
  const d = new Date(Date.now() + 3 * 86400000);
  return toDateKey(d);
}

interface TaskFormFieldsProps {
  mode: "create" | "edit";
  users: User[];
  initialTask?: Task;
  onSaved: (task: Task) => void;
  onCancel?: () => void;
}

export function TaskFormFields({
  mode,
  users,
  initialTask,
  onSaved,
  onCancel,
}: TaskFormFieldsProps) {
  const { addToast } = useTheme();

  const initialParts = useMemo(
    () =>
      initialTask
        ? parseIsoToDateTimeParts(initialTask.deadline)
        : { date: getDefaultDeadlineDateKey(), time: "23:59" },
    [initialTask]
  );

  const [title, setTitle] = useState(initialTask?.title ?? "");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState(
    initialTask?.assignee ?? users[0]?.username ?? ""
  );
  const [memberQuery, setMemberQuery] = useState("");
  const [date, setDate] = useState(initialParts.date);
  const [time, setTime] = useState(initialParts.time);
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status ?? "Đã giao");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialTask) {
      const parts = parseIsoToDateTimeParts(initialTask.deadline);
      const meta = getTaskUiMeta(initialTask.id);
      setTitle(initialTask.title);
      setCode(meta.code ?? "");
      setDescription(meta.description ?? "");
      setAssignee(initialTask.assignee);
      setDate(parts.date);
      setTime(parts.time);
      setStatus(initialTask.status);
      setError("");
    } else if (!assignee && users.length > 0) {
      setAssignee(users[0].username);
    }
  }, [initialTask, users, assignee]);

  const filteredUsers = useMemo(() => {
    const q = stripVietnameseTones(memberQuery.trim().toLowerCase());
    if (!q) return users;
    return users.filter((u) => {
      const pref = getUserUiPref(u.username);
      const hay = stripVietnameseTones(
        `${u.displayName} ${u.username} ${pref.position} ${u.email}`.toLowerCase()
      );
      return hay.includes(q);
    });
  }, [users, memberQuery]);

  const handleAutoGenerate = () => {
    setCode(generateTaskCode(title || "Task moi"));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Vui lòng nhập tên công việc");
      return;
    }
    const finalCode = (code.trim() || generateTaskCode(cleanTitle)).toUpperCase();
    if (!date) {
      setError("Vui lòng chọn ngày deadline");
      return;
    }
    if (!assignee) {
      setError("Vui lòng chọn thành viên thực hiện");
      return;
    }

    const deadlineISO = toVietnamDeadlineISO(date, time);
    const deadlineMs = new Date(deadlineISO).getTime();
    if (Number.isNaN(deadlineMs)) {
      setError("Deadline không hợp lệ");
      return;
    }
    if (mode === "create" && deadlineMs <= Date.now()) {
      setError("Deadline phải nằm trong tương lai (giờ Việt Nam GMT+7)");
      return;
    }
    if (
      mode === "edit" &&
      initialTask &&
      status === "Chờ kiểm tra" &&
      !initialTask.submissionUrl.trim()
    ) {
      setError("Cần có link nộp trước khi chuyển sang Chờ kiểm tra");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "edit" && initialTask) {
        const updated = await updateTask(initialTask.id, {
          title: cleanTitle,
          assignee,
          deadline: deadlineISO,
          status,
        });
        setTaskUiMeta(updated.id, { code: finalCode, description });
        addToast({
          title: "Đã cập nhật công việc",
          description: `${finalCode} — ${updated.title}`,
          variant: "success",
        });
        onSaved(updated);
      } else {
        const created = await createTask({
          title: cleanTitle,
          assignee,
          deadline: deadlineISO,
        });
        setTaskUiMeta(created.id, { code: finalCode, description });
        addToast({
          title: "Đã tạo công việc mới",
          description: `${finalCode} — ${created.title}`,
          variant: "success",
        });
        onSaved(created);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "edit"
          ? "Không thể cập nhật công việc"
          : "Không thể tạo công việc"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label
          htmlFor={mode === "edit" ? "edit-task-title" : "task-title"}
          className="mb-2 block text-xs font-medium text-ink-secondary"
        >
          Tên công việc <span className="text-[#e5484d]">*</span>
        </label>
        <input
          id={mode === "edit" ? "edit-task-title" : "task-title"}
          name="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Thiết kế Landing Page sự kiện 2026"
          className="input-field h-10 w-full rounded-lg px-3 text-sm"
          disabled={submitting}
          required
        />
      </div>

      <div>
        <label
          htmlFor={mode === "edit" ? "edit-task-code" : "task-code"}
          className="mb-2 block text-xs font-medium text-ink-secondary"
        >
          Mã dự án / công việc <span className="text-[#e5484d]">*</span>
        </label>
        <div className="flex items-center gap-2">
          <input
            id={mode === "edit" ? "edit-task-code" : "task-code"}
            name="code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CF-WEB02"
            className="input-field h-10 flex-1 rounded-lg px-3 font-mono text-sm uppercase"
            disabled={submitting}
          />
          <ActionButton
            type="button"
            variant="secondary"
            size="md"
            onClick={handleAutoGenerate}
            disabled={submitting}
            className="h-10 shrink-0"
            title="Gợi ý tự sinh mã"
          >
            <RefreshCw className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
            Tự sinh
          </ActionButton>
        </div>
      </div>

      {mode === "edit" && (
        <div>
          <label
            htmlFor="edit-task-status"
            className="mb-2 block text-xs font-medium text-ink-secondary"
          >
            Trạng thái
          </label>
          <select
            id="edit-task-status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatus)}
            className="input-field h-10 w-full rounded-lg px-3 text-sm"
            disabled={submitting}
          >
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st} className="bg-card-solid text-ink-primary">
                {st}
              </option>
            ))}
          </select>
        </div>
      )}

      <DeadlinePicker
        date={date}
        time={time}
        onDateChange={setDate}
        onTimeChange={setTime}
        disallowPast={mode === "create"}
      />

      <div>
        <label
          htmlFor={mode === "edit" ? "edit-task-desc" : "task-desc"}
          className="mb-2 block text-xs font-medium text-ink-secondary"
        >
          Mô tả ngắn gọn
        </label>
        <textarea
          id={mode === "edit" ? "edit-task-desc" : "task-desc"}
          name="description"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mục tiêu, đầu ra chính hoặc lưu ý cho nhóm"
          className="input-field w-full resize-none rounded-lg px-3 py-2 text-sm"
          disabled={submitting}
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label
            htmlFor={mode === "edit" ? "edit-member-search" : "task-member-search"}
            className="text-xs font-medium text-ink-secondary"
          >
            Thành viên thực hiện <span className="text-[#e5484d]">*</span>
          </label>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            Đã chọn: {assignee ? 1 : 0}
          </span>
        </div>

        {users.length > 0 ? (
          <>
            <div className="relative mb-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
              />
              <input
                id={mode === "edit" ? "edit-member-search" : "task-member-search"}
                name="memberSearch"
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Tìm thành viên theo tên hoặc chức vụ"
                className="input-field h-9 w-full rounded-lg pl-9 pr-3 text-sm"
                disabled={submitting}
              />
            </div>

            <div className="border-hairline bg-raised/50 max-h-44 space-y-1 overflow-y-auto rounded-xl border p-1">
              {filteredUsers.map((user) => {
                const checked = assignee === user.username;
                const prefs = getUserUiPref(user.username);
                return (
                  <button
                    key={user.id}
                    type="button"
                    disabled={submitting}
                    aria-pressed={checked}
                    onClick={() => setAssignee(user.username)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors",
                      checked
                        ? "active-step"
                        : "hover:bg-card-solid border border-transparent text-ink-secondary"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar
                        name={user.displayName}
                        color={prefs.avatarColor}
                        avatarUrl={prefs.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-primary">
                          {user.displayName}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {prefs.position} · @{user.username}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                        checked
                          ? "bg-accent-brand border-accent-token text-white dark:text-[#0c0816]"
                          : "border-strong-token bg-card-solid"
                      )}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={2} />}
                    </span>
                  </button>
                );
              })}
              {filteredUsers.length === 0 && (
                <p className="px-3 py-3 text-center text-xs text-ink-muted">
                  Không tìm thấy thành viên phù hợp
                </p>
              )}
            </div>
          </>
        ) : (
          <input
            id={mode === "edit" ? "edit-assignee-fallback" : "task-assignee-fallback"}
            name="assignee"
            type="text"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            placeholder="Nhập username người nhận"
            className="input-field h-10 w-full rounded-lg px-3 text-sm"
            disabled={submitting}
            required
          />
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      <div className="border-hairline flex items-center justify-end gap-2 border-t pt-4">
        {onCancel && (
          <ActionButton type="button" variant="ghost" disabled={submitting} onClick={onCancel}>
            Hủy
          </ActionButton>
        )}
        <ActionButton type="submit" variant="primary" loading={submitting}>
          {mode === "edit"
            ? submitting
              ? "Đang lưu..."
              : "Lưu"
            : submitting
            ? "Đang tạo..."
            : "Tạo task"}
        </ActionButton>
      </div>
    </form>
  );
}

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  users: User[];
  initialTask?: Task;
  onSaved: (task: Task) => void;
}

export function TaskFormModal({
  open,
  onClose,
  mode,
  users,
  initialTask,
  onSaved,
}: TaskFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "edit" ? "Chỉnh sửa công việc" : "Tạo công việc mới"}
      description={
        mode === "edit"
          ? "Cập nhật tên, mã công việc, hạn chót hoặc thành viên thực hiện"
          : "Khởi tạo công việc kèm mã định danh và hạn chót theo giờ Việt Nam"
      }
      size="lg"
    >
      <TaskFormFields
        mode={mode}
        users={users}
        initialTask={initialTask}
        onSaved={(task) => {
          onSaved(task);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}
