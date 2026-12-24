"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownWideNarrow,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import type { Task, TaskStatus, User } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { getMe, getTasks, getUsers, logout } from "@/components/api";
import {
  isTaskOverdue,
  stripVietnameseTones,
  toDateKey,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { CrowFlowWordmark } from "@/components/CrowFlowWordmark";
import { TaskCard } from "@/components/TaskCard";
import { CalendarFilter, type DateFilterValue } from "@/components/CalendarFilter";
import { TaskFormModal } from "@/components/TaskFormModal";
import { ActionButton } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";

type StatBucket = "all" | "active" | "completed" | "overdue";
type StatusFilter = "all" | TaskStatus;

interface StatItem {
  id: StatBucket;
  label: string;
  count: number;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const STATUS_PILLS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "Tất cả" },
  { id: "Đã giao", label: "Đã giao" },
  { id: "Đang làm", label: "Đang làm" },
  { id: "Chờ kiểm tra", label: "Chờ kiểm tra" },
  { id: "Hoàn thành", label: "Hoàn thành" },
];

export default function HomePage() {
  const router = useRouter();
  const { addToast } = useTheme();

  const [me, setMe] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [userMap, setUserMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [statBucket, setStatBucket] = useState<StatBucket>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({
    mode: "single",
    start: null,
    end: null,
    preset: null,
  });
  const [createOpen, setCreateOpen] = useState(false);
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
          const list = await getUsers();
          setUsers(list);
          const map: Record<string, string> = {};
          for (const u of list) {
            map[u.username] = u.displayName;
          }
          setUserMap(map);
        } catch {
          setUsers([currentUser]);
          setUserMap({ [currentUser.username]: currentUser.displayName });
        }
      } else {
        setUsers([]);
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
    let active = 0;
    let done = 0;
    let overdue = 0;
    for (const t of tasks) {
      if (t.status === "Hoàn thành") {
        done += 1;
      } else {
        active += 1;
        if (nowMs > 0 && isTaskOverdue(t, nowMs)) overdue += 1;
      }
    }
    return { total: tasks.length, active, done, overdue };
  }, [tasks, nowMs]);

  const stats: StatItem[] = useMemo(
    () => [
      { id: "all", label: "Tất cả", count: counts.total, Icon: LayoutGrid },
      { id: "active", label: "Đang làm", count: counts.active, Icon: Clock },
      { id: "completed", label: "Hoàn thành", count: counts.done, Icon: CheckCircle2 },
      { id: "overdue", label: "Quá hạn", count: counts.overdue, Icon: AlertTriangle },
    ],
    [counts]
  );

  const visibleTasks = useMemo(() => {
    const normalizedQuery = stripVietnameseTones(query.trim().toLowerCase());

    const filtered = tasks.filter((t) => {
      if (statBucket === "active" && t.status === "Hoàn thành") return false;
      if (statBucket === "completed" && t.status !== "Hoàn thành") return false;
      if (statBucket === "overdue" && (nowMs === 0 || !isTaskOverdue(t, nowMs))) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;

      if (normalizedQuery) {
        const displayName = userMap[t.assignee] ?? "";
        const haystack = stripVietnameseTones(
          [`#${t.id}`, String(t.id), t.title, t.assignee, displayName, t.status]
            .join(" ")
            .toLowerCase()
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }

      if (dateFilter.preset === "overdue") {
        return nowMs > 0 && isTaskOverdue(t, nowMs);
      }

      if (dateFilter.start) {
        const taskDate = new Date(t.deadline);
        if (Number.isNaN(taskDate.getTime())) return false;
        const taskKey = toDateKey(taskDate);
        if (dateFilter.mode === "range" && dateFilter.end) {
          if (taskKey < dateFilter.start || taskKey > dateFilter.end) return false;
        } else {
          if (taskKey !== dateFilter.start) return false;
        }
      }

      return true;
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
  }, [tasks, statBucket, statusFilter, query, dateFilter, nowMs, userMap]);

  const hasFilters = Boolean(
    query.trim() ||
      statBucket !== "all" ||
      statusFilter !== "all" ||
      dateFilter.start ||
      dateFilter.preset
  );

  const clearAllFilters = () => {
    setQuery("");
    setStatBucket("all");
    setStatusFilter("all");
    setDateFilter({ mode: dateFilter.mode, start: null, end: null, preset: null });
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
            <h1 className="flex flex-wrap items-baseline gap-2.5 text-2xl font-medium text-ink-primary">
              <span>Trang chủ</span>
              <CrowFlowWordmark className="text-3xl leading-tight" />
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              {me.role === "admin"
                ? "Theo dõi tiến độ, duyệt bài và giao công việc theo deadline gần nhất"
                : "Theo dõi công việc được giao và gửi báo cáo đúng hạn"}
            </p>
          </div>

          {me.role === "admin" && (
            <ActionButton
              variant="primary"
              size="md"
              onClick={() => setCreateOpen(true)}
              className="shrink-0"
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              Tạo task
            </ActionButton>
          )}
        </section>

        {/* Tactile Clickable Filter Stat Buttons (4-column rhythm matching original) */}
        <section
          aria-label="Thống kê và lọc nhanh công việc"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {stats.map((stat) => {
            const Icon = stat.Icon;
            const selected = statBucket === stat.id;
            return (
              <button
                key={stat.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setStatBucket(stat.id);
                  setStatusFilter("all");
                }}
                className={cn(
                  "soft-card ease-calm group flex cursor-pointer select-none items-center justify-between gap-1.5 rounded-xl px-2.5 py-2.5 text-left sm:gap-3 sm:px-4 sm:py-3",
                  "transition-[transform,border-color,background-color,box-shadow] duration-150",
                  "hover:border-strong-token hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] active:shadow-none",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
                  selected
                    ? "border-[var(--brand-accent-border)] bg-accent-soft shadow-[0_2px_0_var(--brand-accent-border),inset_0_1px_0_var(--inner-highlight)]"
                    : "hover:bg-raised/60 shadow-[0_2px_0_var(--border-strong),inset_0_1px_0_var(--inner-highlight)]"
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                  <span
                    className={cn(
                      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 sm:h-9 sm:w-9",
                      selected
                        ? "bg-accent-brand border-accent-token text-white dark:text-[#0c0816]"
                        : "bg-raised border-hairline text-ink-secondary group-hover:text-ink-primary"
                    )}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <span
                    className={cn(
                      "whitespace-nowrap text-xs font-medium sm:text-sm",
                      selected ? "text-accent-brand" : "text-ink-primary"
                    )}
                  >
                    {stat.label}
                  </span>
                </span>
                <span
                  className={cn(
                    "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md border px-1.5 font-mono text-xs font-medium tabular-nums transition-colors duration-150 sm:h-7 sm:min-w-7 sm:px-2 sm:text-sm",
                    selected
                      ? "bg-card-solid border-[var(--brand-accent-border)] text-accent-brand"
                      : "bg-raised border-hairline text-ink-secondary group-hover:text-ink-primary"
                  )}
                >
                  {stat.count}
                </span>
              </button>
            );
          })}
        </section>

        {/* Search & Calendar Toolbar */}
        <section className="relative z-30 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
            />
            <input
              id="task-search"
              name="taskSearch"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên công việc, mã # hoặc người nhận"
              aria-label="Tìm kiếm công việc"
              className="input-field h-10 w-full rounded-lg pl-9 pr-9 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <CalendarFilter tasks={tasks} value={dateFilter} onChange={setDateFilter} />
        </section>

        <div className="flex flex-col gap-3 text-xs text-ink-muted lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2">
              <ArrowDownWideNarrow className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                Hiển thị{" "}
                <strong className="font-medium tabular-nums text-ink-primary">
                  {visibleTasks.length}
                </strong>{" "}
                công việc · Ưu tiên deadline gấp
              </span>
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-ink-secondary underline underline-offset-4 hover:text-ink-primary"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Lọc theo trạng thái chi tiết"
            className="flex flex-wrap items-center gap-1.5"
          >
            {STATUS_PILLS.map((pill) => {
              const selected = statusFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setStatusFilter(pill.id);
                    if (pill.id !== "all") setStatBucket("all");
                  }}
                  className={cn(
                    "h-8 rounded-lg border px-3 text-xs font-medium transition-colors",
                    selected
                      ? "active-step"
                      : "border-hairline bg-card-solid text-ink-secondary hover:text-ink-primary"
                  )}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {visibleTasks.length > 0 ? (
          <section
            aria-label="Danh sách công việc"
            className="grid grid-cols-1 gap-4 pt-3 md:grid-cols-2 lg:grid-cols-3"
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
        ) : (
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
                : "Thử xóa từ khóa hoặc chọn khoảng ngày khác"
            }
            action={
              tasks.length === 0 && me.role === "admin" ? (
                <ActionButton variant="primary" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" strokeWidth={1.5} />
                  Tạo task đầu tiên
                </ActionButton>
              ) : hasFilters ? (
                <ActionButton variant="secondary" onClick={clearAllFilters}>
                  Xóa bộ lọc
                </ActionButton>
              ) : undefined
            }
          />
        )}
      </main>

      {me.role === "admin" && (
        <TaskFormModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          mode="create"
          users={users}
          onSaved={(created) => {
            setTasks((prev) => [created, ...prev]);
          }}
        />
      )}
    </div>
  );
}
