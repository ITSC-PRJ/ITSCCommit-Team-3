"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Plus, RefreshCw } from "lucide-react";
import type { User } from "@/contracts/types";
import { createTask, getMe, getUsers, logout } from "@/components/api";
import { toDateKey, toVietnamDeadlineISO } from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { DeadlinePicker } from "@/components/DeadlinePicker";
import { ActionButton } from "@/components/ui/ActionButton";

function getTomorrowDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toDateKey(d);
}

export default function NewTaskPage() {
  const router = useRouter();
  const { addToast } = useTheme();

  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [deadlineDate, setDeadlineDate] = useState(getTomorrowDateKey);
  const [deadlineTime, setDeadlineTime] = useState("23:59");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const currentUser = await getMe();
      if (currentUser.role !== "admin") {
        router.replace("/");
        return;
      }
      setMe(currentUser);
      const list = await getUsers();
      setUsers(list);
      setAssignee((prev) => prev || list[0]?.username || "");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tải dữ liệu";
      if (/chưa đăng nhập|phiên đăng nhập|401/i.test(message)) {
        router.replace("/login");
        return;
      }
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError("Vui lòng nhập tên công việc");
      return;
    }
    if (!assignee) {
      setFormError("Vui lòng chọn người nhận công việc");
      return;
    }
    if (!deadlineDate) {
      setFormError("Vui lòng chọn ngày hạn chót");
      return;
    }

    const deadlineISO = toVietnamDeadlineISO(deadlineDate, deadlineTime);
    const deadlineMs = new Date(deadlineISO).getTime();
    if (Number.isNaN(deadlineMs) || deadlineMs <= Date.now()) {
      setFormError("Hạn chót phải nằm trong tương lai (giờ Việt Nam GMT+7)");
      return;
    }

    setSubmitting(true);
    try {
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
      router.push(`/tasks/${created.id}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Không thể tạo công việc");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center px-4">
        <div className="soft-card flex items-center gap-3 rounded-2xl px-6 py-4 text-sm text-ink-secondary">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--brand-accent)] border-t-transparent"
            aria-hidden="true"
          />
          <span>Đang tải...</span>
        </div>
      </div>
    );
  }

  if (loadError || !me) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center px-4">
        <div className="soft-card max-w-md space-y-4 rounded-2xl p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-[#e5484d]" strokeWidth={1.5} />
          <div className="space-y-1">
            <h1 className="text-lg font-medium text-ink-primary">Không thể mở trang tạo task</h1>
            <p className="text-sm text-ink-secondary">{loadError || "Đã xảy ra lỗi"}</p>
          </div>
          <div className="flex justify-center gap-2">
            <ActionButton variant="primary" onClick={() => void loadData()}>
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              Thử lại
            </ActionButton>
            <Link href="/">
              <ActionButton variant="secondary">Về trang chủ</ActionButton>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header user={me} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            Quay lại trang chủ
          </Link>
          <div>
            <h1 className="text-2xl font-medium text-ink-primary">Tạo công việc mới</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Giao việc cho thành viên kèm hạn chót theo múi giờ Việt Nam (GMT+7)
            </p>
          </div>
        </div>

        <section className="soft-card animate-fade-up rounded-2xl p-6">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label
                htmlFor="task-title"
                className="mb-2 block text-xs font-medium text-ink-secondary"
              >
                Tên công việc <span className="text-[#e5484d]">*</span>
              </label>
              <input
                id="task-title"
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

            <div>
              <label
                htmlFor="task-assignee"
                className="mb-2 block text-xs font-medium text-ink-secondary"
              >
                Người nhận <span className="text-[#e5484d]">*</span>
              </label>
              <select
                id="task-assignee"
                name="assignee"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                disabled={submitting || users.length === 0}
                required
              >
                {users.length === 0 ? (
                  <option value="">Chưa có thành viên nào</option>
                ) : (
                  users.map((u) => (
                    <option key={u.id} value={u.username}>
                      {u.displayName} (@{u.username})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <DeadlinePicker
                date={deadlineDate}
                time={deadlineTime}
                onDateChange={setDeadlineDate}
                onTimeChange={setDeadlineTime}
                disallowPast
              />
              <p className="mt-2 text-xs text-ink-muted">
                Sẽ lưu theo định dạng chuẩn GMT+7:{" "}
                <span className="font-mono tabular-nums text-ink-secondary">
                  {deadlineDate ? toVietnamDeadlineISO(deadlineDate, deadlineTime) : "—"}
                </span>
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2.5 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{formError}</span>
              </div>
            )}

            <div className="border-hairline flex items-center justify-end gap-2 border-t pt-4">
              <Link href="/">
                <ActionButton variant="ghost" disabled={submitting}>
                  Hủy
                </ActionButton>
              </Link>
              <ActionButton type="submit" variant="primary" loading={submitting}>
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                {submitting ? "Đang tạo..." : "Tạo task"}
              </ActionButton>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
