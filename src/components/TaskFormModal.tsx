"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Plus, Save, Search } from "lucide-react";
import type { Task, TaskStatus, User } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { createTask, updateTask } from "@/components/api";
import {
  getUserUiPref,
  parseIsoToDateTimeParts,
  stripVietnameseTones,
  toDateKey,
  toVietnamDeadlineISO,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { DeadlinePicker } from "@/components/DeadlinePicker";
import { Avatar, RoleBadge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/ui/ActionButton";
import { Modal } from "@/components/ui/Modal";

const ALL_STATUSES: TaskStatus[] = ["Đã giao", "Đang làm", "Chờ kiểm tra", "Hoàn thành"];

function getTomorrowDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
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
        : { date: getTomorrowDateKey(), time: "23:59" },
    [initialTask]
  );

  const [title, setTitle] = useState(initialTask?.title ?? "");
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
      setTitle(initialTask.title);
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
      const hay = stripVietnameseTones(
        `${u.displayName} ${u.username} ${u.email}`.toLowerCase()
      );
      return hay.includes(q);
    });
  }, [users, memberQuery]);

  const selectedUser = users.find((u) => u.username === assignee);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Vui lòng nhập tên công việc");
      return;
    }
    if (!assignee) {
      setError("Vui lòng chọn người nhận công việc");
      return;
    }
    if (!date) {
      setError("Vui lòng chọn ngày hạn chót");
      return;
    }

    const deadlineISO = toVietnamDeadlineISO(date, time);
    const deadlineMs = new Date(deadlineISO).getTime();
    if (Number.isNaN(deadlineMs)) {
      setError("Hạn chót không hợp lệ");
      return;
    }
    if (mode === "create" && deadlineMs <= Date.now()) {
      setError("Hạn chót phải nằm trong tương lai (giờ Việt Nam GMT+7)");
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
        addToast({
          title: "Đã cập nhật công việc",
          description: `#${updated.id} — ${updated.title}`,
          variant: "success",
        });
        onSaved(updated);
      } else {
        const created = await createTask({
          title: cleanTitle,
          assignee,
          deadline: deadlineISO,
        });
        addToast({
          title: "Đã tạo công việc mới",
          description: `#${created.id} — ${created.title}`,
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
          placeholder="vd: Thiết kế poster sự kiện tháng 12"
          className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
          disabled={submitting}
          required
        />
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
            className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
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

      <div>
        <DeadlinePicker
          date={date}
          time={time}
          onDateChange={setDate}
          onTimeChange={setTime}
          disallowPast={mode === "create"}
        />
        <p className="mt-2 text-xs text-ink-muted">
          Lưu theo chuẩn GMT+7:{" "}
          <span className="font-mono tabular-nums text-ink-secondary">
            {date ? toVietnamDeadlineISO(date, time) : "—"}
          </span>
        </p>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label
            htmlFor={mode === "edit" ? "edit-member-search" : "task-member-search"}
            className="text-xs font-medium text-ink-secondary"
          >
            Người nhận <span className="text-[#e5484d]">*</span>
          </label>
          {selectedUser && (
            <span className="truncate text-xs text-ink-muted">
              Đã chọn:{" "}
              <strong className="font-medium text-ink-primary">
                {selectedUser.displayName}
              </strong>{" "}
              (@{selectedUser.username})
            </span>
          )}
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
                placeholder="Tìm thành viên theo tên hoặc username"
                className="input-field h-9 w-full rounded-lg pl-9 pr-3 text-sm"
                disabled={submitting}
              />
            </div>

            <div className="border-hairline bg-raised/50 max-h-48 space-y-1 overflow-y-auto rounded-xl border p-1">
              {filteredUsers.map((user) => {
                const selected = assignee === user.username;
                const prefs = getUserUiPref(user.username);
                return (
                  <button
                    key={user.id}
                    type="button"
                    disabled={submitting}
                    aria-pressed={selected}
                    onClick={() => setAssignee(user.username)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors",
                      selected
                        ? "active-step border-accent-token bg-accent-soft"
                        : "hover:bg-card-solid border-transparent text-ink-secondary"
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
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-medium text-ink-primary">
                            {user.displayName}
                          </p>
                          <RoleBadge role={user.role} />
                        </div>
                        <p className="truncate font-mono text-xs text-ink-muted">
                          @{user.username}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                        selected
                          ? "bg-accent-brand border-accent-token text-white dark:text-[#0c0816]"
                          : "border-strong-token bg-card-solid"
                      )}
                    >
                      {selected && <Check className="h-3 w-3" strokeWidth={2} />}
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
            className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
            disabled={submitting}
            required
          />
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2.5 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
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
          {mode === "edit" ? (
            <>
              <Save className="h-4 w-4" strokeWidth={1.5} />
              {submitting ? "Đang lưu..." : "Lưu"}
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              {submitting ? "Đang tạo..." : "Tạo task"}
            </>
          )}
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
          ? "Cập nhật tên, trạng thái, hạn chót hoặc người nhận công việc"
          : "Giao việc cho thành viên kèm hạn chót theo múi giờ Việt Nam (GMT+7)"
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
