import type { Project, Task } from '@/components/crowflow/types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export interface ProgressStats {
  completed: number;
  total: number;
  percent: number;
}

export function calculateProjectProgress(projectId: string, tasks: Task[]): ProgressStats {
  const projectTasks = tasks.filter((t) => t.projectId === projectId);
  const total = projectTasks.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };
  const completed = projectTasks.filter((t) => t.status === 'Hoàn thành').length;
  const percent = Math.round((completed / total) * 100);
  return { completed, total, percent };
}

/**
 * 3-level default sorting:
 * 1. in_progress before completed
 * 2. earlier deadline first
 * 3. lower progress % first (tie-breaker when deadline matches)
 */
export function sortProjects(projects: Project[], tasks: Task[]): Project[] {
  const progressMap = new Map<string, number>();
  for (const project of projects) {
    progressMap.set(project.id, calculateProjectProgress(project.id, tasks).percent);
  }

  return [...projects].sort((a, b) => {
    const statusOrderA = a.status === 'in_progress' ? 0 : 1;
    const statusOrderB = b.status === 'in_progress' ? 0 : 1;
    if (statusOrderA !== statusOrderB) return statusOrderA - statusOrderB;

    const deadlineA = new Date(a.deadline).getTime();
    const deadlineB = new Date(b.deadline).getTime();
    if (deadlineA !== deadlineB) return deadlineA - deadlineB;

    const progA = progressMap.get(a.id) ?? 0;
    const progB = progressMap.get(b.id) ?? 0;
    return progA - progB;
  });
}

export type DeadlineUrgency = 'completed' | 'overdue' | 'critical' | 'warning' | 'calm';

export function getDeadlineUrgency(
  deadlineISO: string,
  nowMs: number,
  isCompleted: boolean
): DeadlineUrgency {
  if (isCompleted) return 'completed';
  const diffMs = new Date(deadlineISO).getTime() - nowMs;
  if (diffMs <= 0) return 'overdue';
  const hours = diffMs / (1000 * 60 * 60);
  if (hours <= 12) return 'critical';
  if (hours <= 48) return 'warning';
  return 'calm';
}

export function formatDateVN(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTimeVN(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const date = formatDateVN(iso);
  return `${time} · ${date}`;
}

export function formatRelativeTimeVN(iso: string, nowMs?: number): string {
  const d = new Date(iso).getTime();
  const base = nowMs ?? Date.now();
  const diffSec = Math.floor((base - d) / 1000);
  if (diffSec < 0) return 'Vừa xong';
  if (diffSec < 60) return `${diffSec} giây trước`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return formatDateVN(iso);
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function stripVietnameseTones(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function generateProjectCode(name: string, existingCodes: string[]): string {
  const cleaned = stripVietnameseTones(name)
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2 && w !== 'ITSC' && w !== 'CLB');
  let prefix = 'PRJ';
  if (words.length === 1) {
    prefix = words[0].slice(0, 4);
  } else if (words.length >= 2) {
    prefix = (words[0].slice(0, 2) + words[1].slice(0, 2)).slice(0, 4);
  }
  const existingSet = new Set(existingCodes.map((c) => c.toUpperCase()));
  for (let i = 1; i <= 99; i++) {
    const num = String(i).padStart(2, '0');
    const candidate = `ITSC-${prefix}${num}`;
    if (!existingSet.has(candidate)) return candidate;
  }
  return `ITSC-${prefix}${Math.floor(10 + Math.random() * 89)}`;
}

export function generateZaloCode(name: string): string {
  const clean = stripVietnameseTones(name)
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  const tag = (clean.slice(-4) || 'ITSC').padEnd(4, 'X');
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `CF-${tag}-${digits}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toLocalDateInput(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date(Date.now() + 86400000);
    return {
      date: toDateKey(fallback),
      time: '23:59',
    };
  }
  return {
    date: toDateKey(d),
    time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
  };
}

export function toVietnamDeadlineISO(date: string, time: string): string {
  const hhmm = /^\d{2}:\d{2}$/.test(time) ? time : '23:59';
  return `${date}T${hhmm}:00+07:00`;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
