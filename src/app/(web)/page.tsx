"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  Eye,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import type { Task, TaskStatus, User } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { getMe, getTasks, getUsers, logout } from "@/components/api";
import { isTaskOverdue } from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { CrowFlowWordmark } from "@/components/CrowFlowWordmark";
import { TaskCard } from "@/components/TaskCard";
import { ActionButton } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";

type StatusFilter = "all" | TaskStatus;

interface StatItem {
  id: StatusFilter;
  label: string;
  count: number;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

export default function HomePage() {
  const router = useRouter();
  const { addToast } = useTheme();

  const [me, setMe] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [userMap, setUserMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const currentUser = await getMe();
      setMe(currentUser);

      const taskList = await getTasks();
      setTasks(taskList);

      if (currentUser.role === "admin") {
        try {
          const users = await getUsers();
          const map: Record<string, string> = {};
          for (const u of users) {
            map[u.username] = u.displayName;
          }
          setUserMap(map);
        } catch {
          setUserMap({ [currentUser.username]: currentUser.displayName });
        }
      } else {
        setUserMap({ [currentUser.username]: currentUser.displayName });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tải dữ liệu";
      if (/chưa đăng nhập|phiên đăng nhập|401/i.test(message)) {
        router.replace("/login");
        return;
      }
      setError(message);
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
      addToast({ title: "Đã đăng xuất", variant: "info" });
    } catch (err) {
      addToast({
        title: "Không thể đăng xuất",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        variant: "error",
      });
    } finally {
      router.push("/login");
    }
  };

  const counts = useMemo(() => {
    let assigned = 0;
    let inProgress = 0;
    let waiting = 0;
    let done = 0;
    let overdue = 0;
    for (const t of tasks) {
      if (t.status === "Đã giao") assigned += 1;
      else if (t.status === "Đang làm") inProgress += 1;
      else if (t.status === "Chờ kiểm tra") waiting += 1;
      else if (t.status === "Hoàn thành") done += 1;
      if (nowMs > 0 && isTaskOverdue(t, nowMs)) overdue += 1;
    }
    return { total: tasks.length, assigned, inProgress, waiting, done, overdue };
  }, [tasks, nowMs]);

  const stats: StatItem[] = useMemo(
    () => [
      { id: "all", label: "Tất cả", count: counts.total, icon: LayoutGrid },
      { id: "Đã giao", label: "Đã giao", count: counts.assigned, icon: CircleDashed },
      { id: "Đang làm", label: "Đang làm", count: counts.inProgress, icon: Clock },
      { id: "Chờ kiểm tra", label: "Chờ kiểm tra", count: counts.waiting, icon: Eye },
      { id: "Hoàn thành", label: "Hoàn thành", count: counts.done, icon: CheckCircle2 },
    ],
    [counts]
  );

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = tasks.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (overdueOnly && (nowMs === 0 || !isTaskOverdue(t, nowMs))) return false;
      if (!q) return true;
      const displayName = (userMap[t.assignee] ?? "").toLowerCase();
      return (
        String(t.id).includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.assignee.toLowerCase().includes(q) ||
        displayName.includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const aDone = a.status === "Hoàn thành" ? 1 : 0;
      const bDone = b.status === "Hoàn thành" ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;

      const aOverdue = nowMs > 0 && isTaskOverdue(a, nowMs) ? 0 : 1;
      const bOverdue = nowMs > 0 && isTaskOverdue(b, nowMs) ? 0 : 1;
      if (aOverdue !== bOverdue) return aOverdue - bOverdue;

      const aTime = new Date(a.deadline).getTime();
      const bTime = new Date(b.deadline).getTime();
      if (Number.isNaN(aTime) && Number.isNaN(bTime)) return a.id - b.id;
      if (Number.isNaN(aTime)) return 1;
      if (Number.isNaN(bTime)) return -1;
      return aTime - bTime;
    });
  }, [tasks, statusFilter, overdueOnly, query, nowMs, userMap]);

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

  if (error || !me) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center px-4">
        <div className="soft-card max-w-md space-y-4 rounded-2xl p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-[#e5484d]" strokeWidth={1.5} />
          <div className="space-y-1">
            <h1 className="text-lg font-medium text-ink-primary">Không thể tải trang chủ</h1>
            <p className="text-sm text-ink-secondary">{error || "Đã xảy ra lỗi không xác định"}</p>
          </div>
          <div className="flex justify-center gap-2">
            <ActionButton variant="primary" onClick={() => void loadData()}>
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              Thử lại
            </ActionButton>
            <Link href="/login">
              <ActionButton variant="secondary">Về đăng nhập</ActionButton>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header user={me} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <section className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex flex-wrap items-baseline gap-2.5 text-2xl font-medium text-ink-primary sm:text-3xl">
              <span>Trang chủ</span>
              <CrowFlowWordmark className="text-2xl sm:text-3xl" />
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              {me.role === "admin"
                ? "Theo dõi tiến độ, duyệt bài và giao công việc cho thành viên"
                : "Theo dõi công việc được giao và gửi báo cáo đúng hạn"}
            </p>
          </div>

          {me.role === "admin" && (
            <Link href="/tasks/new" className="shrink-0">
              <ActionButton variant="primary" size="lg" className="w-full sm:w-auto">
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                Tạo task
              </ActionButton>
            </Link>
          )}
        </section>

        <section
          aria-label="Bộ lọc trạng thái công việc"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
        >
          {stats.map((stat) => {
            const Icon = stat.icon;
            const active = statusFilter === stat.id && !overdueOnly;
            return (
              <button
                key={stat.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatusFilter(stat.id);
                  setOverdueOnly(false);
                }}
                className={cn(
                  "soft-card ease-calm group flex cursor-pointer items-center justify-between gap-2 rounded-2xl p-3 text-left transition-[border-color,background-color,transform] duration-150 sm:p-4",
                  "hover:-translate-y-0.5 active:scale-[0.98]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
                  active
                    ? "border-accent-token bg-accent-soft"
                    : "hover:border-strong-token"
                )}
              >
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors sm:h-9 sm:w-9",
                      active
                        ? "bg-accent-brand border-accent-token text-white dark:text-[#0c0816]"
                        : "border-hairline bg-raised text-ink-secondary group-hover:text-ink-primary"
                    )}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <span
                    className={cn(
                      "text-xs font-medium leading-tight sm:text-sm",
                      active ? "text-accent-brand" : "text-ink-secondary group-hover:text-ink-primary"
                    )}
                  >
                    {stat.label}
                  </span>
                </div>
                <span
                  className={cn(
                    "shrink-0 font-mono text-lg font-medium tabular-nums sm:text-xl",
                    active ? "text-accent-brand" : "text-ink-primary"
                  )}
                >
                  {stat.count}
                </span>
              </button>
            );
          })}
        </section>

        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
            />
            <input
              id="task-search"
              name="taskSearch"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo mã, tên task hoặc người nhận..."
              aria-label="Tìm kiếm công việc"
              className="input-field h-10 w-full rounded-xl pl-9 pr-9 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {counts.overdue > 0 && (
              <button
                type="button"
                aria-pressed={overdueOnly}
                onClick={() => {
                  setOverdueOnly((prev) => !prev);
                  setStatusFilter("all");
                }}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-medium transition-colors",
                  overdueOnly
                    ? "border-[#dc2626]/50 bg-[#dc2626]/15 text-[#991b1b] dark:border-[#e5484d]/50 dark:bg-[#e5484d]/20 dark:text-[#fca5a5]"
                    : "border-hairline bg-card-solid text-ink-secondary hover:border-[#dc2626]/40 hover:text-[#b91c1c] dark:hover:text-[#fca5a5]"
                )}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Chỉ xem quá hạn</span>
                <span className="font-mono tabular-nums">({counts.overdue})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadData()}
              aria-label="Tải lại danh sách công việc"
              title="Làm mới"
              className="border-hairline bg-card-solid hover:border-strong-token inline-flex h-10 w-10 items-center justify-center rounded-xl border text-ink-secondary transition-colors hover:text-ink-primary"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </section>

        {visibleTasks.length === 0 ? (
          <EmptyState
            title={
              tasks.length === 0
                ? "Chưa có công việc nào"
                : "Không tìm thấy công việc phù hợp"
            }
            description={
              tasks.length === 0
                ? me.role === "admin"
                  ? "Tạo công việc đầu tiên để bắt đầu phân công cho thành viên"
                  : "Hiện chưa có công việc nào được giao cho bạn"
                : "Thử thay đổi từ khóa tìm kiếm hoặc chọn lại bộ lọc trạng thái"
            }
            action={
              tasks.length === 0 && me.role === "admin" ? (
                <Link href="/tasks/new">
                  <ActionButton variant="primary">
                    <Plus className="h-4 w-4" strokeWidth={1.5} />
                    Tạo task đầu tiên
                  </ActionButton>
                </Link>
              ) : (
                (query || statusFilter !== "all" || overdueOnly) && (
                  <ActionButton
                    variant="secondary"
                    onClick={() => {
                      setQuery("");
                      setStatusFilter("all");
                      setOverdueOnly(false);
                    }}
                  >
                    Xóa bộ lọc
                  </ActionButton>
                )
              )
            }
          />
        ) : (
          <section
            aria-label="Danh sách công việc"
            className="grid grid-cols-1 gap-5 pt-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {visibleTasks.map((task) => (
              <div key={task.id} data-scroll-reveal>
                <TaskCard
                  task={task}
                  assigneeDisplayName={userMap[task.assignee]}
                  nowMs={nowMs}
                />
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
