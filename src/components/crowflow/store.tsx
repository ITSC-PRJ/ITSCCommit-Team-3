'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type {
  BotMessage,
  ClubPosition,
  PersistedState,
  Project,
  ProjectStatus,
  ReportStatus,
  SystemRole,
  Task,
  TaskReport,
  TaskStatus,
  ThemeMode,
  ToastItem,
  User,
  ZaloBotEventMeta,
} from '@/components/crowflow/types';
import { createInitialSeed } from './mock-data';
import { applyTaskEditWithHighlights, parseChecklistMarkdown, type TaskEditPayload } from './diff';
import {
  calculateProjectProgress,
  formatDateVN,
  generateProjectCode,
  generateZaloCode,
  isMessageUnreadForUser,
  isTaskCompletedAndExpired,
  summarizeActiveProjectsWarning,
  toDateKey,
  toVietnamDeadlineISO,
  uid,
} from './utils';

export type ZaloSimStep = null | 'reading' | 'creating';

export interface ZaloProjectDraftPayload {
  name: string;
  code: string;
  description: string;
  deadline: string;
  memberIds: string[];
}

interface ZaloProjectScenario {
  name: string;
  sourceChat: string;
  daysAhead: number;
  time: string;
  memberUsernames: string[];
  buildRawText: (dateVN: string) => string;
}

const ZALO_PROJECT_SCENARIOS: ZaloProjectScenario[] = [
  {
    name: 'Workshop AI & Next.js cho tân sinh viên',
    sourceChat: 'Nhóm Zalo CLB ITSC',
    daysAhead: 7,
    time: '21:00',
    memberUsernames: ['kien', 'hoang'],
    buildRawText: (dateVN) =>
      `@CrowFlow tạo dự án Workshop AI & Next.js cho tân sinh viên, hạn ${dateVN} 21:00, giao Kiên và Hoàng phụ trách nội dung & kỹ thuật.`,
  },
  {
    name: 'Truyền thông ITSC Hackathon 2027',
    sourceChat: 'Nhóm Zalo CLB ITSC',
    daysAhead: 12,
    time: '23:59',
    memberUsernames: ['dung.tv', 'hoang'],
    buildRawText: (dateVN) =>
      `@CrowFlow mở dự án Truyền thông ITSC Hackathon 2027, deadline ${dateVN} 23:59, thêm Dung và Hoàng lên kế hoạch bài đăng.`,
  },
  {
    name: 'Thiết kế bộ nhận diện CLB mùa xuân',
    sourceChat: 'Nhóm Zalo Ban Truyền thông',
    daysAhead: 16,
    time: '20:00',
    memberUsernames: ['dung.tv', 'kien'],
    buildRawText: (dateVN) =>
      `@CrowFlow khởi tạo dự án Thiết kế bộ nhận diện CLB mùa xuân, hạn ${dateVN} 20:00, phân công Dung và Kiên phối hợp thực hiện.`,
  },
  {
    name: 'Hệ thống điểm danh QR sự kiện CLB',
    sourceChat: 'Nhóm Zalo Ban Kỹ thuật',
    daysAhead: 21,
    time: '23:59',
    memberUsernames: ['hoang', 'kien'],
    buildRawText: (dateVN) =>
      `@CrowFlow tạo dự án Hệ thống điểm danh QR sự kiện CLB, deadline ${dateVN} 23:59, giao Hoàng và Kiên triển khai.`,
  },
];

const STORAGE_KEY = 'crowflow_itsc_state_v3';
const MAX_MESSAGES = 100;

function trimMessages(messages: BotMessage[]): BotMessage[] {
  if (messages.length <= MAX_MESSAGES) return messages;
  const pending = messages.filter((m) => m.zaloEvent?.confirmationStatus === 'pending');
  const pendingIds = new Set(pending.map((m) => m.id));
  const others = messages.filter((m) => !pendingIds.has(m.id));
  const keepOthersCount = Math.max(0, MAX_MESSAGES - pending.length);
  const keepSet = new Set([
    ...pending.map((m) => m.id),
    ...others.slice(0, keepOthersCount).map((m) => m.id),
  ]);
  return messages.filter((m) => keepSet.has(m.id));
}

const AVATAR_COLORS = [
  '#5B5BD6',
  '#4E4EC4',
  '#6E6EE0',
  '#43389E',
  '#6366F1',
  '#5A6280',
];

interface AppContextValue {
  hydrated: boolean;
  users: User[];
  projects: Project[];
  tasks: Task[];
  reports: TaskReport[];
  messages: BotMessage[];
  currentUser: User | null;
  theme: ThemeMode;
  lastSheetsSyncAt: string;
  toasts: ToastItem[];
  isAdmin: boolean;
  clubMembers: User[];
  visibleProjects: Project[];
  visibleTasks: Task[];
  canManageProject: (projectId: string) => boolean;
  canViewProject: (projectId: string) => boolean;
  canViewTask: (task: Task, project?: Project) => boolean;
  canToggleChecklist: (task: Task, project?: Project) => boolean;
  canClearHighlight: (task: Task, project?: Project) => boolean;
  toggleTheme: (e?: React.MouseEvent<HTMLElement>) => void;
  setTheme: (theme: ThemeMode) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  login: (identifier: string, password: string) => { ok: boolean; error?: string };
  register: (payload: {
    username: string;
    name: string;
    email: string;
    password: string;
    position: ClubPosition;
  }) => { ok: boolean; error?: string };
  logout: () => void;
  createProject: (payload: {
    name: string;
    code: string;
    description: string;
    memberIds?: string[];
    deadline: string;
    keywords: string[];
  }) => { ok: boolean; error?: string; project?: Project };
  updateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  deleteProject: (projectId: string) => void;
  deleteProjects: (projectIds: string[]) => void;
  createTask: (payload: {
    projectId: string;
    title: string;
    description: string;
    deadline: string;
    assignee?: string;
    assigneeIds: string[];
    checklistMarkdown: string;
  }) => { ok: boolean; task?: Task };
  updateTaskWithDiff: (taskId: string, updates: TaskEditPayload) => void;
  deleteTask: (taskId: string) => void;
  purgeExpiredCompletedTasks: () => number;
  clearTaskHighlight: (taskId: string) => void;
  toggleChecklistItem: (taskId: string, itemId: string) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => { ok: boolean; error?: string };
  submitReport: (payload: {
    projectId: string;
    taskId: string;
    link?: string;
    fileName?: string;
    fileSize?: number;
    message: string;
  }) => { ok: boolean; error?: string };
  updateReportStatus: (reportId: string, status: ReportStatus) => void;
  removeMember: (userId: string) => { ok: boolean; error?: string };
  updateUserRole: (userId: string, role: SystemRole) => { ok: boolean; error?: string };
  updateUserPosition: (userId: string, position: ClubPosition) => void;
  updateProfile: (payload: {
    name: string;
    email: string;
    position: ClubPosition;
    avatarColor: string;
    avatarUrl?: string;
  }) => { ok: boolean; error?: string };
  changePassword: (currentPassword: string, newPassword: string) => { ok: boolean; error?: string };
  regenerateZaloCode: () => void;
  toggleZaloLink: () => void;
  syncGoogleSheets: () => void;
  sendBotMessage: (content: string) => void;
  zaloSimStep: ZaloSimStep;
  simulateZaloIncomingProject: () => void;
  updateZaloProjectDraft: (
    messageId: string,
    payload: ZaloProjectDraftPayload
  ) => { ok: boolean; error?: string };
  confirmZaloProject: (
    messageId: string,
    overrides?: ZaloProjectDraftPayload
  ) => { ok: boolean; error?: string; project?: Project };
  rejectZaloProject: (messageId: string) => void;
  markAllMessagesRead: () => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_SSR_STATE: PersistedState = {
  users: [],
  projects: [],
  tasks: [],
  reports: [],
  messages: [],
  currentUserId: null,
  theme: 'dark',
  lastSheetsSyncAt: '',
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(EMPTY_SSR_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [zaloSimStep, setZaloSimStep] = useState<ZaloSimStep>(null);
  const stateRef = useRef<PersistedState>(state);
  stateRef.current = state;
  const zaloScenarioIdxRef = useRef(0);
  const zaloTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = zaloTimersRef.current;
    return () => {
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
      timers.length = 0;
    };
  }, []);

  // Hydrate strictly on the client to prevent SSR hydration mismatch
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.projects)) {
          const legacyStatusMap: Record<string, TaskStatus> = {
            todo: 'Đã giao',
            in_progress: 'Đang làm',
            completed: 'Hoàn thành',
          };
          const normalizedUsers = parsed.users.map((u) => ({
            ...u,
            username:
              u.username?.trim().toLowerCase() ||
              u.email.split('@')[0]?.replace(/[^a-z0-9._-]/gi, '').toLowerCase() ||
              u.id,
            displayName: u.displayName?.trim() || u.name,
          }));
          const normalizedTasks = Array.isArray(parsed.tasks)
            ? parsed.tasks.map((t) => ({
                ...t,
                status: legacyStatusMap[t.status as string] ?? t.status,
                checklist: Array.isArray(t.checklist) ? t.checklist : [],
                assigneeIds: Array.isArray(t.assigneeIds) ? t.assigneeIds : [],
              }))
            : [];
          setState({
            ...parsed,
            users: normalizedUsers,
            tasks: normalizedTasks,
            messages: Array.isArray(parsed.messages) ? trimMessages(parsed.messages) : [],
          });
          setHydrated(true);
          return;
        }
      }
    } catch {
      // Fallback to fresh seed if localStorage is unavailable or corrupted
    }
    const seed = createInitialSeed();
    setState(seed);
    setHydrated(true);
  }, []);

  // Persist to localStorage after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  // Apply theme class to document element
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme, hydrated]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-1), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const currentUser = useMemo(() => {
    if (!state.currentUserId) return null;
    return state.users.find((u) => u.id === state.currentUserId) ?? null;
  }, [state.users, state.currentUserId]);

  const isAdmin = currentUser?.role === 'admin';

  const clubMembers = state.users;

  const canManageProject = useCallback(
    () => Boolean(currentUser && currentUser.role === 'admin'),
    [currentUser]
  );

  const canViewProject = useCallback(
    (projectId: string) => {
      if (!currentUser) return false;
      if (currentUser.role === 'admin') return true;
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) return false;
      if (project.memberIds?.includes(currentUser.id)) return true;
      return state.tasks.some(
        (t) => t.projectId === projectId && t.assigneeIds.includes(currentUser.id)
      );
    },
    [currentUser, state.projects, state.tasks]
  );

  const canViewTask = useCallback(
    (task: Task) => {
      if (!currentUser) return false;
      if (currentUser.role === 'admin') return true;
      return task.assigneeIds.includes(currentUser.id);
    },
    [currentUser]
  );

  const canToggleChecklist = useCallback(
    (task: Task) => canViewTask(task),
    [canViewTask]
  );

  const canClearHighlight = useCallback(
    (task: Task) => canViewTask(task),
    [canViewTask]
  );

  const visibleProjects = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return state.projects;
    return state.projects.filter(
      (p) =>
        Boolean(p.memberIds?.includes(currentUser.id)) ||
        state.tasks.some((t) => t.projectId === p.id && t.assigneeIds.includes(currentUser.id))
    );
  }, [currentUser, state.projects, state.tasks]);

  const visibleTasks = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return state.tasks;
    return state.tasks.filter((t) => t.assigneeIds.includes(currentUser.id));
  }, [currentUser, state.tasks]);

  const toggleTheme = useCallback(
    (e?: React.MouseEvent<HTMLElement>) => {
      const nextTheme: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
      const applyTheme = () => {
        document.documentElement.classList.toggle('dark', nextTheme === 'dark');
        setState((prev) => ({ ...prev, theme: nextTheme }));
      };

      const startVT = (
        document as Document & {
          startViewTransition?: (cb: () => void) => { finished: Promise<void> };
        }
      ).startViewTransition;

      if (
        !startVT ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        applyTheme();
        return;
      }

      const rect = e?.currentTarget?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : e?.clientX ?? window.innerWidth / 2;
      const y = rect ? rect.top + rect.height / 2 : e?.clientY ?? 0;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.style.setProperty('--theme-x', `${x}px`);
      document.documentElement.style.setProperty('--theme-y', `${y}px`);
      document.documentElement.style.setProperty('--theme-r', `${endRadius}px`);

      startVT.call(document, () => {
        flushSync(applyTheme);
      });
    },
    [state.theme]
  );

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const login = useCallback(
    (identifier: string, password: string) => {
      const normalized = identifier.trim().toLowerCase();
      const found = state.users.find(
        (u) =>
          u.username.toLowerCase() === normalized || u.email.toLowerCase() === normalized
      );
      if (!found) {
        return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' };
      }
      if (found.password !== password) {
        return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' };
      }
      setState((prev) => ({ ...prev, currentUserId: found.id }));
      addToast({
        title: 'Đăng nhập thành công',
        description: `Đang làm việc dưới tài khoản ${found.displayName || found.name}.`,
        variant: 'success',
      });
      return { ok: true };
    },
    [state.users, addToast]
  );

  const register = useCallback(
    (payload: {
      username: string;
      name: string;
      email: string;
      password: string;
      position: ClubPosition;
    }) => {
      const username = payload.username.trim().toLowerCase();
      const email = payload.email.trim().toLowerCase();
      const cleanName = payload.name.normalize('NFC').trim();
      if (!username || !email || !payload.password || !cleanName) {
        return {
          ok: false,
          error: 'Vui lòng nhập đầy đủ tên đăng nhập, email, mật khẩu và tên hiển thị.',
        };
      }
      if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
        return {
          ok: false,
          error:
            'Tên đăng nhập gồm 3–32 ký tự chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.',
        };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, error: 'Email không đúng định dạng.' };
      }
      if (cleanName.length > 50) {
        return { ok: false, error: 'Tên hiển thị tối đa 50 ký tự.' };
      }
      if (payload.password.length < 8) {
        return { ok: false, error: 'Mật khẩu phải có từ 8 ký tự trở lên.' };
      }
      if (payload.password.length > 128) {
        return { ok: false, error: 'Mật khẩu tối đa 128 ký tự.' };
      }
      if (state.users.some((u) => u.username.toLowerCase() === username)) {
        return { ok: false, error: 'Tên đăng nhập đã tồn tại.' };
      }
      if (state.users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false, error: 'Email đã được đăng ký.' };
      }
      if (
        state.users.some(
          (u) =>
            (u.displayName || u.name).normalize('NFC').trim().toLowerCase() ===
            cleanName.toLowerCase()
        )
      ) {
        return { ok: false, error: 'Tên hiển thị đã tồn tại.' };
      }
      const newUser: User = {
        id: uid('u'),
        username,
        displayName: cleanName,
        name: cleanName,
        email,
        password: payload.password,
        position: payload.position,
        role: 'member',
        avatarColor: AVATAR_COLORS[state.users.length % AVATAR_COLORS.length],
        zaloCode: generateZaloCode(cleanName),
        zaloLinked: false,
        joinedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
      }));
      addToast({
        title: 'Đăng ký thành công',
        description: 'Bạn có thể đăng nhập bằng tài khoản vừa tạo.',
        variant: 'success',
      });
      return { ok: true };
    },
    [state.users, addToast]
  );

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, currentUserId: null }));
    if (typeof fetch !== 'undefined') {
      void fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    }
    addToast({ title: 'Đã đăng xuất khỏi CrowFlow', variant: 'info' });
  }, [addToast]);

  const createProject = useCallback(
    (payload: {
      name: string;
      code: string;
      description: string;
      memberIds?: string[];
      deadline: string;
      keywords: string[];
    }) => {
      const code = payload.code.trim().toUpperCase();
      if (state.projects.some((p) => p.code.toUpperCase() === code)) {
        return { ok: false, error: `Mã dự án ${code} đã tồn tại.` };
      }
      const uniqueMembers = Array.from(new Set(payload.memberIds ?? []));
      const project: Project = {
        id: uid('proj'),
        code,
        name: payload.name.trim(),
        description: payload.description.trim() || 'Dự án nội bộ CLB ITSC được điều phối qua CrowFlow.',
        memberIds: uniqueMembers,
        deadline: payload.deadline,
        status: 'in_progress',
        keywords: payload.keywords,
        createdAt: new Date().toISOString(),
      };
      const logMessage: BotMessage = {
        id: uid('msg'),
        projectCode: code,
        senderName: 'Zalo Bot CrowFlow',
        senderRoleLabel: 'Tự động',
        content: `Đã khởi tạo dự án mới ${code} — "${project.name}"${uniqueMembers.length > 0 ? ` (${uniqueMembers.length} thành viên)` : ''}.`,
        type: 'system',
        createdAt: new Date().toISOString(),
        unread: true,
      };
      setState((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
        messages: trimMessages([logMessage, ...prev.messages]),
      }));
      addToast({
        title: 'Đã tạo dự án mới',
        description: `${project.code} · ${project.name}`,
        variant: 'success',
      });
      return { ok: true, project };
    },
    [state.projects, state.users, addToast]
  );

  const updateProjectStatus = useCallback(
    (projectId: string, status: ProjectStatus) => {
      const proj = state.projects.find((p) => p.id === projectId);
      if (!proj) return;
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
      }));
      addToast({
        title: status === 'completed' ? 'Đã đánh dấu hoàn thành' : 'Đã mở lại dự án',
        description: proj.code,
        variant: 'success',
      });
    },
    [state.projects, addToast]
  );

  const deleteProjects = useCallback(
    (projectIds: string[]) => {
      const idSet = new Set(projectIds);
      if (idSet.size === 0) return;

      const latest = stateRef.current;
      const targets = latest.projects.filter((p) => idSet.has(p.id));
      if (targets.length === 0) return;

      const summary = summarizeActiveProjectsWarning(targets, latest.tasks);
      const codes = targets.map((p) => p.code).join(', ');
      const taskDetails: string[] = [];
      if (summary.assignedTasksCount > 0) taskDetails.push(`${summary.assignedTasksCount} task Đã giao`);
      if (summary.workingTasksCount > 0) taskDetails.push(`${summary.workingTasksCount} task Đang làm`);

      const statusNote = summary.hasActiveWarning
        ? ` Lưu ý: ${summary.inProgressCount > 0 ? `gồm ${summary.inProgressCount} dự án đang làm` : 'gồm dự án còn việc chưa hoàn thành'}${taskDetails.length > 0 ? ` (${taskDetails.join(', ')})` : ''}.`
        : '';

      const logMessage: BotMessage = {
        id: uid('msg'),
        projectCode: targets.length === 1 ? targets[0].code : undefined,
        senderName: currentUser?.name ?? 'Admin',
        senderRoleLabel: 'Hệ thống',
        content:
          targets.length === 1
            ? `Đã xóa dự án ${targets[0].code} — "${targets[0].name}" cùng toàn bộ task và báo cáo liên quan.${statusNote}`
            : `Đã xóa ${targets.length} dự án (${codes}) cùng toàn bộ task và báo cáo liên quan.${statusNote}`,
        type: 'system',
        createdAt: new Date().toISOString(),
        unread: true,
      };

      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => !idSet.has(p.id)),
        tasks: prev.tasks.filter((t) => !idSet.has(t.projectId)),
        reports: prev.reports.filter((r) => !idSet.has(r.projectId)),
        messages: trimMessages([logMessage, ...prev.messages]),
      }));

      if (summary.hasActiveWarning) {
        addToast({
          title:
            targets.length === 1
              ? 'Đã xóa dự án đang thực hiện'
              : `Đã xóa ${targets.length} dự án (có dự án đang thực hiện)`,
          description: `${codes}${taskDetails.length > 0 ? ` · ${taskDetails.join(', ')}` : ''}`,
          variant: 'info',
        });
      } else {
        addToast({
          title: targets.length === 1 ? 'Đã xóa dự án' : `Đã xóa ${targets.length} dự án`,
          description:
            targets.length === 1 ? `${targets[0].code} · ${targets[0].name}` : codes,
          variant: 'success',
        });
      }
    },
    [currentUser, addToast]
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      deleteProjects([projectId]);
    },
    [deleteProjects]
  );

  const createTask = useCallback(
    (payload: {
      projectId: string;
      title: string;
      description: string;
      deadline: string;
      assignee?: string;
      assigneeIds: string[];
      checklistMarkdown: string;
    }) => {
      const checklist = parseChecklistMarkdown(payload.checklistMarkdown, [], false);
      const firstAssigneeUser = state.users.find((u) => u.id === payload.assigneeIds[0]);
      const task: Task = {
        id: uid('task'),
        projectId: payload.projectId,
        title: payload.title.trim(),
        description: payload.description.trim(),
        deadline: payload.deadline,
        status: 'Đã giao',
        assignee: payload.assignee ?? firstAssigneeUser?.username ?? '',
        assigneeIds: payload.assigneeIds,
        progressNote: '',
        submissionUrl: '',
        createdBy: currentUser?.username ?? '',
        checklist,
        hasUnreadChanges: false,
        createdAt: new Date().toISOString(),
      };
      const project = state.projects.find((p) => p.id === payload.projectId);
      const logMessage: BotMessage = {
        id: uid('msg'),
        projectCode: project?.code,
        senderName: currentUser?.name ?? 'CrowFlow',
        senderRoleLabel: 'Task mới',
        content: `Đã giao task "${task.title}" trong dự án ${project?.code ?? ''}.`,
        type: 'update',
        createdAt: new Date().toISOString(),
        unread: true,
      };
      setState((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
        messages: trimMessages([logMessage, ...prev.messages]),
      }));
      addToast({
        title: 'Đã tạo task mới',
        description: task.title,
        variant: 'success',
      });
      return { ok: true, task };
    },
    [state.projects, state.users, currentUser, addToast]
  );

  const updateTaskWithDiff = useCallback(
    (taskId: string, updates: TaskEditPayload) => {
      const editorName = currentUser?.name ?? 'Quản trị viên';
      setState((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return prev;
        const nextTask = applyTaskEditWithHighlights(target, updates, editorName);
        const proj = prev.projects.find((p) => p.id === target.projectId);
        const msg: BotMessage = {
          id: uid('msg'),
          projectCode: proj?.code,
          senderName: 'Zalo Bot CrowFlow',
          senderRoleLabel: 'Cập nhật',
          content: `${editorName} đã chỉnh sửa task "${nextTask.title}". Nội dung thay đổi đang được tô xanh để thành viên nắm bắt.`,
          type: 'update',
          createdAt: new Date().toISOString(),
          unread: true,
        };
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === taskId ? nextTask : t)),
          messages: trimMessages([msg, ...prev.messages]),
        };
      });
      addToast({
        title: 'Đã lưu chỉnh sửa task',
        description: 'Phần nội dung mới đã được tô nền xanh lá dịu.',
        variant: 'success',
      });
    },
    [currentUser, addToast]
  );

  const clearTaskHighlight = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                titleHighlighted: false,
                highlightedDescriptionSegments: undefined,
                checklist: t.checklist.map((item) => ({ ...item, isHighlighted: false })),
                hasUnreadChanges: false,
              }
            : t
        ),
      }));
      addToast({
        title: 'Đã xóa highlight cập nhật',
        variant: 'info',
      });
    },
    [addToast]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const proj = state.projects.find((p) => p.id === task.projectId);
      const logMessage: BotMessage = {
        id: uid('msg'),
        projectCode: proj?.code,
        senderName: currentUser?.name ?? 'Admin',
        senderRoleLabel: 'Cập nhật',
        content: `Đã xóa task "${task.title}" khỏi dự án ${proj?.code ?? ''}.`,
        type: 'system',
        createdAt: new Date().toISOString(),
        unread: true,
      };
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        reports: prev.reports.filter((r) => r.taskId !== taskId),
        messages: trimMessages([logMessage, ...prev.messages]),
      }));
      addToast({
        title: 'Đã xóa task',
        description: task.title,
        variant: 'success',
      });
    },
    [state.tasks, state.projects, currentUser, addToast]
  );

  const purgeExpiredCompletedTasks = useCallback(() => {
    if (!currentUser || currentUser.role !== 'admin') return 0;
    const latest = stateRef.current;
    const nowMs = Date.now();
    const expiredTasks = latest.tasks.filter((t) => isTaskCompletedAndExpired(t, nowMs));
    if (expiredTasks.length === 0) return 0;

    const expiredIds = new Set(expiredTasks.map((t) => t.id));
    const logMessage: BotMessage = {
      id: uid('msg'),
      senderName: currentUser.name,
      senderRoleLabel: 'Hệ thống',
      content: `Đã dọn ${expiredTasks.length} nhiệm vụ đã hoàn thành và qua hạn deadline.`,
      type: 'system',
      createdAt: new Date(nowMs).toISOString(),
      unread: true,
    };

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => !expiredIds.has(t.id)),
      reports: prev.reports.filter((r) => !expiredIds.has(r.taskId)),
      messages: trimMessages([logMessage, ...prev.messages]),
    }));

    addToast({
      title: `Đã dọn ${expiredTasks.length} nhiệm vụ xong quá hạn`,
      description: 'Tiến độ tổng quan và danh sách task đã được làm gọn.',
      variant: 'success',
    });

    return expiredTasks.length;
  }, [currentUser, addToast]);

  const toggleChecklistItem = useCallback((taskId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextChecklist = t.checklist.map((item) =>
          item.id === itemId ? { ...item, completed: !item.completed } : item
        );
        const done = nextChecklist.filter((c) => c.completed).length;
        // Checklist progress moves "Đã giao" -> "Đang làm", never auto-approves "Hoàn thành"
        const status: TaskStatus =
          t.status === 'Đã giao' && done > 0 ? 'Đang làm' : t.status;
        return { ...t, checklist: nextChecklist, status };
      }),
    }));
  }, []);

  const updateTaskStatus = useCallback(
    (taskId: string, status: TaskStatus) => {
      if (!currentUser) {
        return { ok: false, error: 'Bạn chưa đăng nhập.' };
      }
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) {
        return { ok: false, error: 'Không tìm thấy task.' };
      }
      const isTaskAdmin = currentUser.role === 'admin';
      const isAssignee = task.assigneeIds.includes(currentUser.id);
      if (!isTaskAdmin && !isAssignee) {
        const error = 'Bạn không có quyền cập nhật trạng thái task này.';
        addToast({ title: 'Không có quyền', description: error, variant: 'error' });
        return { ok: false, error };
      }
      if (!isTaskAdmin && status !== task.status) {
        const allowedNext: Partial<Record<TaskStatus, TaskStatus>> = {
          'Đã giao': 'Đang làm',
          'Đang làm': 'Chờ kiểm tra',
        };
        if (allowedNext[task.status] !== status) {
          const error = 'Người nhận chỉ được chuyển Đã giao → Đang làm → Chờ kiểm tra.';
          addToast({ title: 'Không thể đổi trạng thái', description: error, variant: 'error' });
          return { ok: false, error };
        }
        if (status === 'Chờ kiểm tra') {
          const url = task.submissionUrl?.trim() ?? '';
          if (!/^https?:\/\//i.test(url)) {
            const error = 'Cần nộp link báo cáo (http:// hoặc https://) trước khi gửi kiểm tra.';
            addToast({ title: 'Thiếu link báo cáo', description: error, variant: 'error' });
            return { ok: false, error };
          }
        }
      }
      const proj = state.projects.find((p) => p.id === task.projectId);
      const actionLabel =
        task.status === 'Chờ kiểm tra' && status === 'Hoàn thành'
          ? `đã duyệt hoàn thành task "${task.title}"`
          : task.status === 'Chờ kiểm tra' && status === 'Đang làm'
          ? `đã trả lại task "${task.title}" để làm tiếp`
          : `đã chuyển task "${task.title}" sang "${status}"`;
      const logMsg: BotMessage = {
        id: uid('msg'),
        projectCode: proj?.code,
        senderName: currentUser.name,
        senderRoleLabel: isTaskAdmin ? 'Admin' : 'Cập nhật',
        content: `${currentUser.name} ${actionLabel}.`,
        type: 'update',
        createdAt: new Date().toISOString(),
        unread: true,
      };
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
        reports:
          isTaskAdmin && task.status === 'Chờ kiểm tra' && status === 'Hoàn thành'
            ? prev.reports.map((r) =>
                r.taskId === taskId && r.status === 'pending' ? { ...r, status: 'approved' } : r
              )
            : isTaskAdmin && task.status === 'Chờ kiểm tra' && status === 'Đang làm'
            ? prev.reports.map((r) =>
                r.taskId === taskId && r.status === 'pending'
                  ? { ...r, status: 'needs_revision' }
                  : r
              )
            : prev.reports,
        messages: status !== task.status ? trimMessages([logMsg, ...prev.messages]) : prev.messages,
      }));
      addToast({
        title:
          task.status === 'Chờ kiểm tra' && status === 'Hoàn thành'
            ? 'Đã duyệt hoàn thành task'
            : task.status === 'Chờ kiểm tra' && status === 'Đang làm'
            ? 'Đã trả lại task để làm tiếp'
            : `Đã chuyển sang "${status}"`,
        description: task.title,
        variant: 'success',
      });
      return { ok: true };
    },
    [currentUser, state.tasks, state.projects, addToast]
  );

  const submitReport = useCallback(
    (payload: {
      projectId: string;
      taskId: string;
      link?: string;
      fileName?: string;
      fileSize?: number;
      message: string;
    }) => {
      const cleanLink = payload.link?.trim() ?? '';
      if (cleanLink && !/^https?:\/\//i.test(cleanLink)) {
        return { ok: false, error: 'Link báo cáo phải bắt đầu bằng http:// hoặc https://.' };
      }
      const cleanMessage = payload.message.trim();
      const report: TaskReport = {
        id: uid('rep'),
        projectId: payload.projectId,
        taskId: payload.taskId,
        authorId: currentUser?.id ?? 'u-mem-1',
        link: cleanLink || undefined,
        fileName: payload.fileName,
        fileSize: payload.fileSize,
        message: cleanMessage,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      const proj = state.projects.find((p) => p.id === payload.projectId);
      const task = state.tasks.find((t) => t.id === payload.taskId);
      const shouldMoveToReview =
        Boolean(cleanLink) &&
        Boolean(task && (task.status === 'Đã giao' || task.status === 'Đang làm'));
      const shouldMoveToInProgress =
        !cleanLink && Boolean(task && task.status === 'Đã giao');
      const nextStatusLabel = shouldMoveToReview
        ? ' → Chờ kiểm tra'
        : shouldMoveToInProgress
        ? ' → Đang làm'
        : '';
      const logMsg: BotMessage = {
        id: uid('msg'),
        projectCode: proj?.code,
        senderName: currentUser?.name ?? 'Thành viên',
        senderRoleLabel: 'Báo cáo',
        content: `Đã nộp báo cáo cho task "${task?.title ?? ''}"${nextStatusLabel}: ${report.message}`,
        type: 'report',
        createdAt: new Date().toISOString(),
        unread: true,
      };
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== payload.taskId) return t;
          const nextStatus: TaskStatus = shouldMoveToReview
            ? 'Chờ kiểm tra'
            : shouldMoveToInProgress
            ? 'Đang làm'
            : t.status;
          return {
            ...t,
            status: nextStatus,
            progressNote: cleanMessage || t.progressNote,
            submissionUrl: cleanLink || t.submissionUrl,
          };
        }),
        reports: [report, ...prev.reports],
        messages: trimMessages([logMsg, ...prev.messages]),
      }));
      addToast({
        title: shouldMoveToReview
          ? 'Đã nộp link & chuyển sang Chờ kiểm tra'
          : 'Đã gửi báo cáo',
        description: task?.title,
        variant: 'success',
      });
      return { ok: true };
    },
    [currentUser, state.projects, state.tasks, addToast]
  );

  const updateReportStatus = useCallback(
    (reportId: string, status: ReportStatus) => {
      if (!currentUser || currentUser.role !== 'admin') {
        addToast({
          title: 'Không có quyền',
          description: 'Chỉ Admin mới được duyệt báo cáo.',
          variant: 'error',
        });
        return;
      }
      const targetReport = state.reports.find((r) => r.id === reportId);
      const targetTask = targetReport
        ? state.tasks.find((t) => t.id === targetReport.taskId)
        : undefined;
      setState((prev) => ({
        ...prev,
        reports: prev.reports.map((r) => (r.id === reportId ? { ...r, status } : r)),
        tasks:
          targetReport && (status === 'approved' || status === 'needs_revision')
            ? prev.tasks.map((t) => {
                if (t.id !== targetReport.taskId) return t;
                if (status === 'approved') return { ...t, status: 'Hoàn thành' };
                if (t.status === 'Chờ kiểm tra' || t.status === 'Hoàn thành') {
                  return { ...t, status: 'Đang làm' };
                }
                return t;
              })
            : prev.tasks,
      }));
      const labels: Record<ReportStatus, string> = {
        pending: 'Chờ duyệt',
        approved: 'Đã duyệt',
        needs_revision: 'Cần bổ sung',
      };
      addToast({
        title:
          status === 'approved' && targetTask
            ? `Đã duyệt báo cáo — "${targetTask.title}" Hoàn thành`
            : status === 'needs_revision' && targetTask
            ? `Yêu cầu bổ sung — "${targetTask.title}" về Đang làm`
            : `Đã đổi trạng thái báo cáo: ${labels[status]}`,
        variant: 'success',
      });
    },
    [currentUser, state.reports, state.tasks, addToast]
  );

  const removeMember = useCallback(
    (userId: string) => {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Không tìm thấy thành viên' };
      if (currentUser && target.id === currentUser.id) {
        return { ok: false, error: 'Không thể tự xóa tài khoản Admin đang đăng nhập' };
      }
      const activeAdmins = state.users.filter((u) => u.role === 'admin');
      if (target.role === 'admin' && activeAdmins.length <= 1) {
        return { ok: false, error: 'Cần giữ lại ít nhất một Admin trong CLB' };
      }
      const logMessage: BotMessage = {
        id: uid('msg'),
        senderName: currentUser?.name ?? 'Admin',
        senderRoleLabel: 'Hệ thống',
        content: `Đã xóa ${target.name} (${target.email}) khỏi danh sách thành viên CLB.`,
        type: 'system',
        createdAt: new Date().toISOString(),
        unread: true,
      };
      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
        projects: prev.projects.map((p) =>
          p.memberIds?.includes(userId)
            ? { ...p, memberIds: p.memberIds.filter((id) => id !== userId) }
            : p
        ),
        tasks: prev.tasks.map((t) =>
          t.assigneeIds.includes(userId)
            ? { ...t, assigneeIds: t.assigneeIds.filter((id) => id !== userId) }
            : t
        ),
        messages: trimMessages([logMessage, ...prev.messages]),
      }));
      addToast({
        title: 'Đã xóa thành viên khỏi CLB',
        description: target.name,
        variant: 'success',
      });
      return { ok: true };
    },
    [state.users, currentUser, addToast]
  );

  const updateUserRole = useCallback(
    (userId: string, role: SystemRole) => {
      if (role === 'member') {
        const adminCount = state.users.filter((u) => u.role === 'admin').length;
        const target = state.users.find((u) => u.id === userId);
        if (target?.role === 'admin' && adminCount <= 1) {
          return { ok: false, error: 'Cần giữ lại ít nhất một tài khoản Admin trong hệ thống.' };
        }
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
      }));
      const target = state.users.find((u) => u.id === userId);
      addToast({
        title: role === 'admin' ? 'Đã cấp quyền Admin' : 'Đã thu hồi quyền Admin',
        description: target?.name,
        variant: 'success',
      });
      return { ok: true };
    },
    [state.users, addToast]
  );

  const updateUserPosition = useCallback(
    (userId: string, position: ClubPosition) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, position } : u)),
      }));
      addToast({ title: 'Đã cập nhật chức vụ CLB', variant: 'success' });
    },
    [addToast]
  );

  const updateProfile = useCallback(
    (payload: {
      name: string;
      email: string;
      position: ClubPosition;
      avatarColor: string;
      avatarUrl?: string;
    }) => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      const normalized = payload.email.trim().toLowerCase();
      if (state.users.some((u) => u.id !== currentUser.id && u.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'Email này đang được thành viên khác sử dụng.' };
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                name: payload.name.trim(),
                email: normalized,
                position: payload.position,
                avatarColor: payload.avatarColor,
                avatarUrl: payload.avatarUrl?.trim() || undefined,
              }
            : u
        ),
      }));
      addToast({ title: 'Đã lưu thông tin tài khoản', variant: 'success' });
      return { ok: true };
    },
    [currentUser, state.users, addToast]
  );

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      if (currentUser.password !== currentPassword) {
        return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
      }
      if (newPassword.length < 8) {
        return { ok: false, error: 'Mật khẩu mới phải có từ 8 ký tự trở lên.' };
      }
      if (newPassword.length > 128) {
        return { ok: false, error: 'Mật khẩu mới tối đa 128 ký tự.' };
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id ? { ...u, password: newPassword } : u
        ),
      }));
      addToast({ title: 'Đổi mật khẩu thành công', variant: 'success' });
      return { ok: true };
    },
    [currentUser, addToast]
  );

  const regenerateZaloCode = useCallback(() => {
    if (!currentUser) return;
    const nextCode = generateZaloCode(currentUser.name);
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, zaloCode: nextCode } : u
      ),
    }));
    addToast({
      title: 'Đã tạo mã liên kết Zalo mới',
      description: nextCode,
      variant: 'success',
    });
  }, [currentUser, addToast]);

  const toggleZaloLink = useCallback(() => {
    if (!currentUser) return;
    const nextLinked = !currentUser.zaloLinked;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, zaloLinked: nextLinked } : u
      ),
    }));
    addToast({
      title: nextLinked ? 'Đã liên kết Zalo Bot (mô phỏng)' : 'Đã hủy liên kết Zalo Bot',
      variant: 'info',
    });
  }, [currentUser, addToast]);

  const syncGoogleSheets = useCallback(() => {
    const nowISO = new Date().toISOString();
    const syncMsg: BotMessage = {
      id: uid('msg'),
      senderName: 'Hệ thống CrowFlow',
      senderRoleLabel: 'Google Sheets',
      content: `Đồng bộ thủ công hoàn tất: ${state.projects.length} dự án, ${state.tasks.length} task và ${state.users.length} thành viên.`,
      type: 'system',
      createdAt: nowISO,
      unread: true,
    };
    setState((prev) => ({
      ...prev,
      lastSheetsSyncAt: nowISO,
      messages: trimMessages([syncMsg, ...prev.messages]),
    }));
    addToast({
      title: 'Đã đồng bộ dữ liệu sang Google Sheets (mô phỏng)',
      description: 'Các cột tiến độ và thống kê đã được cập nhật.',
      variant: 'success',
    });
  }, [state.projects.length, state.tasks.length, state.users.length, addToast]);

  const sendBotMessage = useCallback(
    (content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const codeMatch = trimmed.toUpperCase().match(/ITSC-[A-Z0-9]+/);
      const matchedProject = codeMatch
        ? state.projects.find((p) => p.code.toUpperCase() === codeMatch[0])
        : undefined;

      const userMsg: BotMessage = {
        id: uid('msg'),
        projectCode: matchedProject?.code,
        senderName: currentUser?.name ?? 'Thành viên',
        senderRoleLabel: 'Zalo Command',
        content: trimmed,
        type: 'zalo_command',
        createdAt: new Date().toISOString(),
      };

      const botReplyContent = matchedProject
        ? (() => {
            const stats = calculateProjectProgress(matchedProject.id, state.tasks);
            return `Tra cứu ${matchedProject.code} (${matchedProject.name}): ${stats.completed}/${stats.total} task hoàn thành (${stats.percent}%), trạng thái ${matchedProject.status === 'completed' ? 'Hoàn thành' : 'Đang thực hiện'}.`;
          })()
        : 'Chưa nhận diện được mã dự án hợp lệ. Hãy thử gõ cú pháp có mã như #ITSC-WEB01 hoặc #ITSC-HACK26.';

      const botMsg: BotMessage = {
        id: uid('msg-bot'),
        projectCode: matchedProject?.code,
        senderName: 'Zalo Bot CrowFlow',
        senderRoleLabel: 'Tự động',
        content: botReplyContent,
        type: 'system',
        createdAt: new Date(Date.now() + 200).toISOString(),
      };

      setState((prev) => ({
        ...prev,
        messages: trimMessages([botMsg, userMsg, ...prev.messages]),
      }));
    },
    [state.projects, state.tasks, state.users, currentUser]
  );

  const simulateZaloIncomingProject = useCallback(() => {
    if (!currentUser || currentUser.role !== 'admin' || zaloSimStep !== null) return;
    const scenario =
      ZALO_PROJECT_SCENARIOS[zaloScenarioIdxRef.current % ZALO_PROJECT_SCENARIOS.length];
    zaloScenarioIdxRef.current += 1;

    setZaloSimStep('reading');
    addToast({
      title: 'Zalo Bot đang đọc tin nhắn từ Zalo',
      description: `${scenario.sourceChat} · Đang trích xuất thông tin dự án…`,
      variant: 'info',
    });

    const creatingTimer = window.setTimeout(() => {
      setZaloSimStep('creating');
    }, 650);

    const doneTimer = window.setTimeout(() => {
      const latest = stateRef.current;
      const nowISO = new Date().toISOString();
      const deadlineDate = toDateKey(new Date(Date.now() + scenario.daysAhead * 86400000));
      const deadlineISO = toVietnamDeadlineISO(deadlineDate, scenario.time);
      const dateVN = formatDateVN(deadlineISO);
      const existingCodes = [
        ...latest.projects.map((p) => p.code),
        ...latest.messages
          .filter((m) => m.zaloEvent?.confirmationStatus === 'pending')
          .map((m) => m.zaloEvent?.projectCode ?? m.projectCode ?? '')
          .filter(Boolean),
      ];
      const code = generateProjectCode(scenario.name, existingCodes);

      const eligibleUsers = latest.users;
      const matchedMembers = eligibleUsers
        .filter((u) => scenario.memberUsernames.includes(u.username.toLowerCase()))
        .map((u) => u.id);
      const memberIds =
        matchedMembers.length > 0
          ? matchedMembers
          : eligibleUsers.slice(0, 2).map((u) => u.id);

      const description = `Khởi tạo tự động từ ${scenario.sourceChat} qua Zalo Bot CrowFlow.`;
      const zaloSenderName = `${currentUser.name} (${currentUser.position})`;
      const zaloEvent: ZaloBotEventMeta = {
        sourceChat: scenario.sourceChat,
        zaloSenderName,
        rawZaloText: scenario.buildRawText(dateVN),
        projectCode: code,
        projectName: scenario.name,
        projectDescription: description,
        projectDeadline: deadlineISO,
        memberIds,
        memberCount: memberIds.length,
        confirmationStatus: 'pending',
      };

      const confirmMsg: BotMessage = {
        id: uid('msg'),
        projectCode: code,
        senderName: 'Zalo Bot CrowFlow',
        senderRoleLabel: 'Zalo Bot',
        content: `Đã đọc tin nhắn từ ${scenario.sourceChat}, tạo bản nháp dự án ${code} — "${scenario.name}". Chờ Admin xác nhận để đưa vào danh sách dự án.`,
        type: 'zalo_command',
        createdAt: nowISO,
        unread: true,
        zaloEvent,
      };

      setState((prev) => ({
        ...prev,
        messages: trimMessages([confirmMsg, ...prev.messages]),
      }));
      setZaloSimStep(null);
      addToast({
        title: 'Zalo Bot đã tạo bản nháp dự án',
        description: `${code} · Chờ Admin xác nhận để hiển thị`,
        variant: 'success',
      });
      zaloTimersRef.current = [];
    }, 1250);

    zaloTimersRef.current.push(creatingTimer, doneTimer);
  }, [currentUser, zaloSimStep, addToast]);

  const updateZaloProjectDraft = useCallback(
    (messageId: string, payload: ZaloProjectDraftPayload) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Chỉ Admin mới có quyền chỉnh sửa bản nháp dự án.' };
      }
      const latest = stateRef.current;
      const target = latest.messages.find((m) => m.id === messageId);
      if (!target?.zaloEvent || target.zaloEvent.confirmationStatus !== 'pending') {
        return { ok: false, error: 'Bản nháp này không còn ở trạng thái chờ xác nhận.' };
      }

      const cleanName = payload.name.trim();
      if (!cleanName) {
        return { ok: false, error: 'Vui lòng nhập tên dự án.' };
      }
      const cleanCode = payload.code.trim().toUpperCase();
      if (!cleanCode) {
        return { ok: false, error: 'Vui lòng nhập mã dự án.' };
      }
      if (!payload.deadline || Number.isNaN(new Date(payload.deadline).getTime())) {
        return { ok: false, error: 'Deadline không hợp lệ.' };
      }

      const codeTakenInProjects = latest.projects.some(
        (p) => p.code.toUpperCase() === cleanCode
      );
      const codeTakenInDrafts = latest.messages.some(
        (m) =>
          m.id !== messageId &&
          m.zaloEvent?.confirmationStatus === 'pending' &&
          (m.zaloEvent.projectCode ?? m.projectCode ?? '').toUpperCase() === cleanCode
      );
      if (codeTakenInProjects || codeTakenInDrafts) {
        return { ok: false, error: 'Mã dự án này đã tồn tại.' };
      }

      const validUserIds = new Set(latest.users.map((u) => u.id));
      const uniqueMembers = Array.from(new Set(payload.memberIds)).filter((id) =>
        validUserIds.has(id)
      );
      const cleanDesc = payload.description.trim();
      const nowISO = new Date().toISOString();
      const editedBy = currentUser.name;
      const sourceChat = target.zaloEvent.sourceChat;

      setState((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === messageId && m.zaloEvent
            ? {
                ...m,
                projectCode: cleanCode,
                content: `Đã đọc tin nhắn từ ${sourceChat}, tạo bản nháp dự án ${cleanCode} — "${cleanName}". Chờ Admin xác nhận để đưa vào danh sách dự án.`,
                zaloEvent: {
                  ...m.zaloEvent,
                  projectCode: cleanCode,
                  projectName: cleanName,
                  projectDescription: cleanDesc,
                  projectDeadline: payload.deadline,
                  memberIds: uniqueMembers,
                  memberCount: uniqueMembers.length,
                  editedAt: nowISO,
                  editedBy,
                },
              }
            : m
        ),
      }));
      addToast({
        title: 'Đã lưu chỉnh sửa bản nháp',
        description: `${cleanCode} · ${cleanName}`,
        variant: 'success',
      });
      return { ok: true };
    },
    [currentUser, addToast]
  );

  const confirmZaloProject = useCallback(
    (messageId: string, overrides?: ZaloProjectDraftPayload) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Chỉ Admin mới có quyền xác nhận dự án.' };
      }
      const latest = stateRef.current;
      const target = latest.messages.find((m) => m.id === messageId);
      if (!target?.zaloEvent || target.zaloEvent.confirmationStatus !== 'pending') {
        return { ok: false, error: 'Bản nháp này không còn ở trạng thái chờ xác nhận.' };
      }

      const ev = target.zaloEvent;
      const finalName = (overrides ? overrides.name : ev.projectName).trim();
      const rawCode = (
        overrides ? overrides.code : ev.projectCode ?? target.projectCode ?? ''
      )
        .trim()
        .toUpperCase();
      const finalDesc = (
        overrides ? overrides.description : ev.projectDescription ?? ''
      ).trim();
      const finalDeadline = overrides ? overrides.deadline : ev.projectDeadline;
      const rawMemberIds = overrides ? overrides.memberIds : ev.memberIds ?? [];

      if (!finalName) {
        return { ok: false, error: 'Vui lòng nhập tên dự án.' };
      }
      if (!rawCode) {
        return { ok: false, error: 'Vui lòng nhập mã dự án.' };
      }
      if (!finalDeadline || Number.isNaN(new Date(finalDeadline).getTime())) {
        return { ok: false, error: 'Deadline không hợp lệ.' };
      }

      const codeTakenInProjects = latest.projects.some(
        (p) => p.code.toUpperCase() === rawCode
      );
      if (overrides && codeTakenInProjects) {
        return {
          ok: false,
          error: 'Mã dự án này đã tồn tại trong danh sách dự án.',
        };
      }
      const resolvedCode = codeTakenInProjects
        ? generateProjectCode(
            finalName,
            latest.projects.map((p) => p.code)
          )
        : rawCode;

      const validUserIds = new Set(latest.users.map((u) => u.id));
      const uniqueMembers = Array.from(new Set(rawMemberIds)).filter((id) =>
        validUserIds.has(id)
      );
      const nowISO = new Date().toISOString();
      const confirmedBy = currentUser.name;

      const newProject: Project = {
        id: uid('proj'),
        code: resolvedCode,
        name: finalName,
        description:
          finalDesc || `Khởi tạo tự động từ ${ev.sourceChat} qua Zalo Bot CrowFlow.`,
        memberIds: uniqueMembers,
        deadline: finalDeadline,
        status: 'in_progress',
        keywords: ['zalo-bot'],
        createdAt: nowISO,
      };

      setState((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
        messages: prev.messages.map((m) =>
          m.id === messageId && m.zaloEvent
            ? {
                ...m,
                projectCode: resolvedCode,
                unread: false,
                content: `Đã đọc tin nhắn từ ${ev.sourceChat} và tạo dự án ${resolvedCode} — "${finalName}" sau khi Admin xác nhận.`,
                zaloEvent: {
                  ...m.zaloEvent,
                  projectId: newProject.id,
                  projectCode: resolvedCode,
                  projectName: finalName,
                  projectDescription: newProject.description,
                  projectDeadline: finalDeadline,
                  memberIds: uniqueMembers,
                  memberCount: uniqueMembers.length,
                  confirmationStatus: 'confirmed',
                  confirmedAt: nowISO,
                  confirmedBy,
                  ...(overrides ? { editedAt: nowISO, editedBy: confirmedBy } : {}),
                },
              }
            : m
        ),
      }));
      addToast({
        title: 'Đã xác nhận & tạo dự án',
        description: `${resolvedCode} · Đã thêm vào danh sách dự án`,
        variant: 'success',
      });
      return { ok: true, project: newProject };
    },
    [currentUser, addToast]
  );

  const rejectZaloProject = useCallback(
    (messageId: string) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      const latest = stateRef.current;
      const target = latest.messages.find((m) => m.id === messageId);
      if (!target?.zaloEvent || target.zaloEvent.confirmationStatus !== 'pending') return;

      const legacyProjectId = target.zaloEvent.projectId;
      const nowISO = new Date().toISOString();
      const confirmedBy = currentUser.name;
      setState((prev) => ({
        ...prev,
        projects: legacyProjectId
          ? prev.projects.filter((p) => p.id !== legacyProjectId)
          : prev.projects,
        tasks: legacyProjectId
          ? prev.tasks.filter((t) => t.projectId !== legacyProjectId)
          : prev.tasks,
        reports: legacyProjectId
          ? prev.reports.filter((r) => r.projectId !== legacyProjectId)
          : prev.reports,
        messages: prev.messages.map((m) =>
          m.id === messageId && m.zaloEvent
            ? {
                ...m,
                unread: false,
                zaloEvent: {
                  ...m.zaloEvent,
                  confirmationStatus: 'rejected',
                  confirmedAt: nowISO,
                  confirmedBy,
                },
              }
            : m
        ),
      }));
      addToast({
        title: 'Đã hủy bản nháp dự án từ Zalo Bot',
        description: `${target.projectCode ?? target.zaloEvent.projectName} · Đã gửi thông báo hủy về ${target.zaloEvent.sourceChat}`,
        variant: 'info',
      });
    },
    [currentUser, addToast]
  );

  const markAllMessagesRead = useCallback(() => {
    if (!currentUser) return;
    const userId = currentUser.id;
    const allowedCodes = isAdmin
      ? null
      : new Set(visibleProjects.map((p) => p.code.toUpperCase()));

    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => {
        if (!isMessageUnreadForUser(m, userId)) return m;
        if (
          allowedCodes &&
          m.projectCode &&
          !allowedCodes.has(m.projectCode.toUpperCase())
        ) {
          return m;
        }
        return {
          ...m,
          readByUserIds: [...(m.readByUserIds ?? []), userId],
        };
      }),
    }));
  }, [currentUser, isAdmin, visibleProjects]);

  const resetDemoData = useCallback(() => {
    const seed = createInitialSeed();
    setState(seed);
    addToast({
      title: 'Đã khôi phục dữ liệu mẫu ITSC',
      variant: 'info',
    });
  }, [addToast]);

  const value: AppContextValue = {
    hydrated,
    users: state.users,
    projects: state.projects,
    tasks: state.tasks,
    reports: state.reports,
    messages: state.messages,
    currentUser,
    theme: state.theme,
    lastSheetsSyncAt: state.lastSheetsSyncAt,
    toasts,
    isAdmin,
    clubMembers,
    visibleProjects,
    visibleTasks,
    canManageProject,
    canViewProject,
    canViewTask,
    canToggleChecklist,
    canClearHighlight,
    toggleTheme,
    setTheme,
    addToast,
    dismissToast,
    login,
    register,
    logout,
    createProject,
    updateProjectStatus,
    deleteProject,
    deleteProjects,
    createTask,
    updateTaskWithDiff,
    deleteTask,
    purgeExpiredCompletedTasks,
    clearTaskHighlight,
    toggleChecklistItem,
    updateTaskStatus,
    submitReport,
    updateReportStatus,
    removeMember,
    updateUserRole,
    updateUserPosition,
    updateProfile,
    changePassword,
    regenerateZaloCode,
    toggleZaloLink,
    syncGoogleSheets,
    sendBotMessage,
    zaloSimStep,
    simulateZaloIncomingProject,
    updateZaloProjectDraft,
    confirmZaloProject,
    rejectZaloProject,
    markAllMessagesRead,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppProvider');
  }
  return ctx;
}
