'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Plus,
  Search,
  X,
  ArrowDownWideNarrow,
  LayoutGrid,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import {
  cn,
  sortProjects,
  stripVietnameseTones,
  toDateKey,
} from '@/components/crowflow/utils';
import { Button } from '@/components/ui/CrowButton';
import { CrowFlowWordmark } from '@/components/ui/CrowFlowWordmark';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProjectCard } from './ProjectCard';
import { CalendarFilter, type DateFilterValue } from './CalendarFilter';
import { CreateProjectModal } from './CreateProjectModal';
import { MessagesCenter } from './MessagesCenter';

interface ProjectsDashboardProps {
  mode?: 'dashboard' | 'events';
}

export function ProjectsDashboard({ mode = 'dashboard' }: ProjectsDashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    visibleProjects: projects,
    tasks: allTasks,
    currentUser,
    isAdmin,
  } = useAppStore();

  const tabParam = searchParams.get('tab');
  const activeTab: 'all' | 'active' | 'overdue' | 'completed' | 'messages' =
    mode === 'events'
      ? 'all'
      : tabParam === 'active'
      ? 'active'
      : tabParam === 'overdue'
      ? 'overdue'
      : tabParam === 'completed'
      ? 'completed'
      : tabParam === 'messages'
      ? 'messages'
      : 'all';

  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({
    mode: 'single',
    start: null,
    end: null,
    preset: null,
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const counts = useMemo(() => {
    const activeCount = projects.filter((p) => p.status === 'in_progress').length;
    const completedCount = projects.filter((p) => p.status === 'completed').length;
    const overdueCount = projects.filter(
      (p) => p.status === 'in_progress' && new Date(p.deadline).getTime() < nowMs
    ).length;
    return { allCount: projects.length, activeCount, completedCount, overdueCount };
  }, [projects, nowMs]);

  const filteredProjects = useMemo(() => {
    const normalizedQuery = stripVietnameseTones(query.trim().toLowerCase());

    const base =
      mode === 'events' || activeTab === 'all'
        ? projects
        : activeTab === 'overdue'
        ? projects.filter(
            (p) => p.status === 'in_progress' && new Date(p.deadline).getTime() < nowMs
          )
        : projects.filter((p) =>
            activeTab === 'completed'
              ? p.status === 'completed'
              : p.status === 'in_progress'
          );

    const matched = base.filter((project) => {
      if (normalizedQuery) {
        const haystack = stripVietnameseTones(
          [project.name, project.code, project.description, ...project.keywords]
            .join(' ')
            .toLowerCase()
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }

      if (dateFilter.preset === 'overdue') {
        return (
          project.status === 'in_progress' &&
          new Date(project.deadline).getTime() < nowMs
        );
      }

      if (dateFilter.start) {
        const projectKey = toDateKey(new Date(project.deadline));
        if (dateFilter.mode === 'range' && dateFilter.end) {
          if (projectKey < dateFilter.start || projectKey > dateFilter.end) return false;
        } else {
          if (projectKey !== dateFilter.start) return false;
        }
      }

      return true;
    });

    return sortProjects(matched, allTasks);
  }, [projects, allTasks, activeTab, mode, query, dateFilter, nowMs]);

  const hasFilters = Boolean(query.trim() || dateFilter.start || dateFilter.preset);

  const clearAllFilters = () => {
    setQuery('');
    setDateFilter({ mode: dateFilter.mode, start: null, end: null, preset: null });
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-ink-primary">
            {mode === 'events'
              ? 'Sự kiện & dự án ITSC'
              : activeTab === 'overdue'
              ? 'Dự án quá hạn'
              : activeTab === 'completed'
              ? 'Dự án đã hoàn thành'
              : activeTab === 'messages'
              ? 'Tin nhắn & nhật ký Zalo Bot'
              : activeTab === 'active'
              ? 'Dự án đang thực hiện'
              : (
                <>
                  Trang chủ <CrowFlowWordmark className="text-3xl leading-tight" />
                </>
              )}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {mode === 'events'
              ? 'Chọn sự kiện để theo dõi task theo mã dự án'
              : activeTab === 'overdue'
              ? 'Các dự án đang thực hiện đã vượt quá hạn chót cần ưu tiên xử lý'
              : activeTab === 'messages'
              ? 'Thông báo cập nhật task và thử nghiệm cú pháp mã dự án'
              : 'Ưu tiên theo trạng thái, deadline gần nhất và tiến độ thấp hơn'}
          </p>
        </div>

        {isAdmin && activeTab !== 'messages' && (
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Tạo dự án
          </Button>
        )}
      </div>

      {/* Clickable Filter Stat Buttons */}
      {activeTab !== 'messages' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {(
            [
              { id: 'all', label: 'Tất cả', count: counts.allCount, href: '/', Icon: LayoutGrid },
              { id: 'active', label: 'Đang làm', count: counts.activeCount, href: '/?tab=active', Icon: Clock },
              { id: 'completed', label: 'Hoàn thành', count: counts.completedCount, href: '/?tab=completed', Icon: CheckCircle2 },
              { id: 'overdue', label: 'Quá hạn', count: counts.overdueCount, href: '/?tab=overdue', Icon: AlertTriangle },
            ] as const
          ).map((stat) => {
            const selected = activeTab === stat.id;
            const targetHref = mode === 'events' ? '/events' : stat.href;
            const Icon = stat.Icon;
            return (
              <button
                key={stat.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  if (mode === 'events') return;
                  router.push(targetHref);
                }}
                className={cn(
                  'soft-card group flex min-h-[52px] items-center justify-between gap-1.5 sm:gap-3 rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 text-left select-none',
                  'transition-[transform,border-color,background-color,box-shadow] duration-150 ease-calm',
                  mode === 'dashboard' &&
                    'cursor-pointer hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:translate-y-0 active:scale-[0.98] active:shadow-none',
                  selected
                    ? 'border-[var(--accent-border)] bg-accent-soft shadow-[0_2px_0_var(--accent-border),inset_0_1px_0_var(--inner-highlight)]'
                    : 'shadow-[0_2px_0_var(--border-strong),inset_0_1px_0_var(--inner-highlight)] hover:bg-raised/60'
                )}
              >
                <span className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'inline-flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150',
                      selected
                        ? 'bg-accent border-accent text-white dark:text-[#140c24]'
                        : 'bg-raised border-hairline text-ink-secondary group-hover:text-ink-primary'
                    )}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <span
                    className={cn(
                      'whitespace-nowrap text-xs sm:text-sm font-medium',
                      selected ? 'text-accent' : 'text-ink-primary'
                    )}
                  >
                    {stat.label}
                  </span>
                </span>
                <span
                  className={cn(
                    'inline-flex h-6 sm:h-7 min-w-6 sm:min-w-7 shrink-0 items-center justify-center rounded-md border px-1.5 sm:px-2 font-mono text-xs sm:text-sm font-medium tabular-nums transition-colors duration-150',
                    selected
                      ? 'bg-card border-[var(--accent-border)] text-accent'
                      : 'bg-raised border-hairline text-ink-secondary group-hover:text-ink-primary'
                  )}
                >
                  {stat.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'messages' ? (
        <MessagesCenter />
      ) : (
        <>
          {/* Search & Calendar Toolbar */}
          <div className="relative z-30 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                strokeWidth={1.5}
              />
              <input
                id="project-search"
                name="project-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên dự án hoặc mã dự án"
                aria-label="Tìm kiếm dự án"
                className={cn(
                  'input-field h-11 sm:h-10 w-full rounded-lg pl-9 text-sm',
                  query ? 'pr-11 sm:pr-9' : 'pr-3'
                )}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 sm:h-6 sm:w-6 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <CalendarFilter
              projects={projects}
              value={dateFilter}
              onChange={setDateFilter}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-2">
              <ArrowDownWideNarrow className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                Hiển thị <strong className="font-medium text-ink-primary tabular-nums">{filteredProjects.length}</strong> dự án · Ưu tiên deadline gấp & tiến độ thấp
              </span>
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-ink-secondary hover:text-ink-primary underline underline-offset-4"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>

          {filteredProjects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  tasks={allTasks}
                  href={
                    mode === 'events'
                      ? `/events/${encodeURIComponent(project.code)}`
                      : `/projects/${project.id}`
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title={
                !currentUser
                  ? 'Vui lòng đăng nhập để xem dự án'
                  : hasFilters
                  ? 'Không tìm thấy dự án phù hợp'
                  : 'Chưa có dự án được phân công'
              }
              description={
                !currentUser
                  ? 'Đăng nhập hoặc tạo tài khoản để xem các dự án và task của bạn'
                  : hasFilters
                  ? 'Thử xóa từ khóa hoặc chọn khoảng ngày khác'
                  : 'Bạn sẽ thấy các dự án tại đây ngay khi được Admin phân công task'
              }
              action={
                !currentUser ? (
                  <Button variant="primary" onClick={() => router.push('/login')}>
                    Đăng nhập
                  </Button>
                ) : hasFilters ? (
                  <Button variant="secondary" onClick={clearAllFilters}>
                    Xóa bộ lọc
                  </Button>
                ) : isAdmin ? (
                  <Button variant="primary" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" strokeWidth={1.5} />
                    Tạo dự án đầu tiên
                  </Button>
                ) : undefined
              }
            />
          )}
        </>
      )}

      {isAdmin && (
        <CreateProjectModal open={createOpen} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}
