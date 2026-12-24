import type { Task, TaskStatus } from "@/contracts/types";

export const CLUB_POSITIONS = [
  "Chủ nhiệm CLB",
  "Phó chủ nhiệm CLB",
  "Core Team",
  "Event & Logistics",
  "Content & Design",
  "Chuyên môn",
] as const;

export type ClubPosition = (typeof CLUB_POSITIONS)[number];

export const AVATAR_PRESETS = [
  "#5B5BD6",
  "#7C3AED",
  "#2563EB",
  "#0D9488",
  "#16A34A",
  "#E11D48",
] as const;

export interface UserUiPref {
  position: ClubPosition;
  avatarColor: string;
  avatarUrl?: string;
}

const PREFS_KEY = "crowflow_ui_prefs_v1";

function readAllPrefs(): Record<string, Partial<UserUiPref>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, Partial<UserUiPref>>) : {};
  } catch {
    return {};
  }
}

export function getUserUiPref(username: string): UserUiPref {
  const all = readAllPrefs();
  const saved = all[username.toLowerCase()];
  const validPosition = CLUB_POSITIONS.includes(saved?.position as ClubPosition)
    ? (saved!.position as ClubPosition)
    : "Chuyên môn";
  const validColor =
    saved?.avatarColor && /^#[0-9a-fA-F]{6}$/.test(saved.avatarColor)
      ? saved.avatarColor.toUpperCase()
      : AVATAR_PRESETS[0];
  const rawUrl = typeof saved?.avatarUrl === "string" ? saved.avatarUrl.trim() : "";
  const validUrl = rawUrl && isSafeHttpUrl(rawUrl) ? rawUrl : "";
  return { position: validPosition, avatarColor: validColor, avatarUrl: validUrl };
}

export function setUserUiPref(username: string, patch: Partial<UserUiPref>): UserUiPref {
  const current = getUserUiPref(username);
  const nextRawUrl =
    patch.avatarUrl !== undefined ? patch.avatarUrl.trim() : (current.avatarUrl ?? "");
  const nextUrl = nextRawUrl && isSafeHttpUrl(nextRawUrl) ? nextRawUrl : "";
  const next: UserUiPref = {
    position: patch.position && CLUB_POSITIONS.includes(patch.position) ? patch.position : current.position,
    avatarColor:
      patch.avatarColor && /^#[0-9a-fA-F]{6}$/.test(patch.avatarColor)
        ? patch.avatarColor.toUpperCase()
        : current.avatarColor,
    avatarUrl: nextUrl,
  };
  if (typeof window !== "undefined") {
    try {
      const all = readAllPrefs();
      all[username.toLowerCase()] = next;
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toVietnamDeadlineISO(date: string, time: string): string {
  const hhmm = /^\d{2}:\d{2}$/.test(time) ? time : "23:59";
  return `${date}T${hhmm}:00+07:00`;
}

export function parseIsoToDateTimeParts(iso: string): { date: string; time: string } {
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (match) {
    return { date: match[1], time: match[2] };
  }
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return { date: toDateKey(new Date()), time: "23:59" };
  }
  const vnParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(dt);
  const get = (type: string) => vnParts.find((p) => p.type === type)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

export function formatDeadlineVN(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
}

export function isTaskOverdue(task: Pick<Task, "deadline" | "status">, nowMs: number): boolean {
  if (task.status === "Hoàn thành") return false;
  const target = new Date(task.deadline).getTime();
  return !Number.isNaN(target) && target < nowMs;
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

export function stripVietnameseTones(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export type DeadlineUrgency = "completed" | "overdue" | "critical" | "warning" | "calm";

export function getDeadlineUrgency(
  deadlineISO: string,
  nowMs: number,
  isCompleted: boolean
): DeadlineUrgency {
  if (isCompleted) return "completed";
  const target = new Date(deadlineISO).getTime();
  if (Number.isNaN(target)) return "calm";
  const diff = target - nowMs;
  if (diff < 0) return "overdue";
  if (diff < 24 * 3600 * 1000) return "critical";
  if (diff < 72 * 3600 * 1000) return "warning";
  return "calm";
}

export function getTaskProgressPercent(status: TaskStatus): number {
  switch (status) {
    case "Hoàn thành":
      return 100;
    case "Chờ kiểm tra":
      return 80;
    case "Đang làm":
      return 40;
    default:
      return 0;
  }
}

export interface TaskUiMeta {
  code?: string;
  description?: string;
}

const TASK_META_KEY = "crowflow_task_meta_v1";

function readAllTaskMeta(): Record<string, TaskUiMeta> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TASK_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, TaskUiMeta>) : {};
  } catch {
    return {};
  }
}

export function getTaskUiMeta(taskId: number): TaskUiMeta {
  const all = readAllTaskMeta();
  return all[String(taskId)] ?? {};
}

export function setTaskUiMeta(taskId: number, meta: TaskUiMeta): TaskUiMeta {
  const next: TaskUiMeta = {
    code: meta.code?.trim().toUpperCase() || undefined,
    description: meta.description?.trim() || undefined,
  };
  if (typeof window !== "undefined") {
    try {
      const all = readAllTaskMeta();
      all[String(taskId)] = next;
      window.localStorage.setItem(TASK_META_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function generateTaskCode(title: string): string {
  const words = stripVietnameseTones(title)
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const prefix = words.length > 0 ? words.slice(0, 2).map((w) => w[0]).join("") : "TK";
  const num = String(Math.floor(10 + Math.random() * 89));
  return `CF-${prefix}${num}`;
}
