import type {
  ApiResponse,
  Task,
  TaskPatch,
  TaskStatus,
  User,
} from '@/contracts/types';
import { mockTasks } from '@/mocks/data';

/**
 * Tài khoản admin mẫu để đối chiếu khi test cục bộ.
 * KHÔNG tự động đăng nhập: phải gọi login() với mật khẩu demo bên dưới.
 */
export const MOCK_USERNAME = 'dung';

/** Mật khẩu DEMO của dữ liệu giả (không phải secret; chỉ dùng khi NEXT_PUBLIC_UI_MOCK !== "false"). */
const MOCK_DEMO_PASSWORD = 'itsc2026';

const isUiMock = () => process.env.NEXT_PUBLIC_UI_MOCK !== 'false';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = 'BAD_REQUEST') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function isUnauthorizedError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 401 || err.code === 'UNAUTHORIZED');
}

export function isNotFoundError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.code === 'NOT_FOUND');
}

/** Bản ghi UI mock: chỉ giữ mật khẩu demo ở client, KHÔNG import passwordHash từ src/mocks/data.ts. */
interface UiMockUser extends User {
  demoPassword: string;
}

interface MockSessionState {
  users: UiMockUser[];
  tasks: Task[];
  currentUsername: string | null;
}

const UI_MOCK_USERS: UiMockUser[] = [
  { id: 1, username: 'dung', email: 'dung@example.com', displayName: 'Dũng',
    role: 'admin', zaloId: 'zalo-admin', demoPassword: MOCK_DEMO_PASSWORD },
  { id: 2, username: 'minh', email: 'minh@example.com', displayName: 'Minh',
    role: 'member', zaloId: '', demoPassword: MOCK_DEMO_PASSWORD },
];

const g = globalThis as unknown as { __crowflowUiMock?: MockSessionState };

function getMockDb(): MockSessionState {
  if (!g.__crowflowUiMock) {
    g.__crowflowUiMock = {
      users: UI_MOCK_USERS.map((u) => ({ ...u })),
      tasks: mockTasks.map((t) => ({ ...t })),
      currentUsername: null,
    };
  }
  return g.__crowflowUiMock;
}

function stripSecret({ demoPassword, ...safe }: UiMockUser): User {
  void demoPassword; // Không bao giờ trả mật khẩu ra ngoài
  return safe;
}

function nextId(items: { id: number }[]): number {
  return Math.max(0, ...items.map((x) => x.id)) + 1;
}

const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUSES: TaskStatus[] = ['Đã giao', 'Đang làm', 'Chờ kiểm tra', 'Hoàn thành'];

async function requestApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    credentials: 'include',
  });

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await res.json()) as ApiResponse<T>;
  } catch {
    const fallbackCode =
      res.status === 401 ? 'UNAUTHORIZED' : res.status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR';
    throw new ApiError(
      `Không thể đọc phản hồi từ máy chủ (${res.status})`,
      res.status,
      fallbackCode
    );
  }

  if (!res.ok || !payload.ok) {
    const fallbackCode =
      res.status === 401
        ? 'UNAUTHORIZED'
        : res.status === 403
        ? 'FORBIDDEN'
        : res.status === 404
        ? 'NOT_FOUND'
        : res.status === 409
        ? 'CONFLICT'
        : 'BAD_REQUEST';
    const code = payload && !payload.ok ? payload.error.code : fallbackCode;
    const message =
      payload && !payload.ok ? payload.error.message : `Yêu cầu thất bại (${res.status})`;
    throw new ApiError(message, res.status, code);
  }

  return payload.data;
}

function requireMockUser(): UiMockUser {
  const db = getMockDb();
  if (!db.currentUsername) {
    throw new ApiError('Bạn chưa đăng nhập.', 401, 'UNAUTHORIZED');
  }
  const user = db.users.find((u) => u.username === db.currentUsername);
  if (!user) {
    throw new ApiError('Phiên đăng nhập không hợp lệ.', 401, 'UNAUTHORIZED');
  }
  return user;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  displayName: string;
}

export interface CreateTaskInput {
  title: string;
  assignee: string;
  deadline: string;
}

export async function register(input: RegisterInput): Promise<User> {
  const cleanUsername = input.username.trim().toLowerCase();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanDisplayName = input.displayName.normalize('NFC').trim();

  if (isUiMock()) {
    const db = getMockDb();
    if (!cleanUsername || !cleanEmail || !input.password || !cleanDisplayName) {
      throw new ApiError(
        'Vui lòng nhập đầy đủ tên đăng nhập, email, mật khẩu và tên hiển thị.',
        400,
        'BAD_REQUEST'
      );
    }
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      throw new ApiError(
        'Tên đăng nhập gồm 3–32 ký tự chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.',
        400,
        'BAD_REQUEST'
      );
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      throw new ApiError('Email không đúng định dạng.', 400, 'BAD_REQUEST');
    }
    if (input.password.length < 8) {
      throw new ApiError('Mật khẩu phải có từ 8 ký tự trở lên.', 400, 'BAD_REQUEST');
    }
    if (input.password.length > 128) {
      throw new ApiError('Mật khẩu tối đa 128 ký tự.', 400, 'BAD_REQUEST');
    }
    if (cleanDisplayName.length > 50) {
      throw new ApiError('Tên hiển thị tối đa 50 ký tự.', 400, 'BAD_REQUEST');
    }
    if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      throw new ApiError('Tên đăng nhập đã tồn tại.', 409, 'CONFLICT');
    }
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new ApiError('Email đã được đăng ký.', 409, 'CONFLICT');
    }
    if (
      db.users.some(
        (u) =>
          u.displayName.normalize('NFC').trim().toLowerCase() ===
          cleanDisplayName.toLowerCase()
      )
    ) {
      throw new ApiError('Tên hiển thị đã tồn tại.', 409, 'CONFLICT');
    }
    const created: UiMockUser = {
      id: nextId(db.users),
      username: cleanUsername,
      email: cleanEmail,
      displayName: cleanDisplayName,
      role: 'member',
      zaloId: '',
      demoPassword: input.password,
    };
    db.users.push(created);
    return stripSecret(created);
  }

  const data = await requestApi<{ user: User }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      username: cleanUsername,
      email: cleanEmail,
      password: input.password,
      displayName: cleanDisplayName,
    }),
  });
  return data.user;
}

export async function login(loginValue: string, password: string): Promise<User> {
  const cleanLogin = loginValue.trim().toLowerCase();

  if (isUiMock()) {
    if (!cleanLogin || !password) {
      throw new ApiError('Vui lòng nhập đầy đủ tài khoản và mật khẩu.', 400, 'BAD_REQUEST');
    }
    const db = getMockDb();
    const user = db.users.find(
      (u) => u.username.toLowerCase() === cleanLogin || u.email.toLowerCase() === cleanLogin
    );
    if (!user || !user.demoPassword || user.demoPassword !== password) {
      throw new ApiError('Sai tên đăng nhập hoặc mật khẩu.', 401, 'UNAUTHORIZED');
    }
    db.currentUsername = user.username;
    return stripSecret(user);
  }

  const data = await requestApi<{ user: User }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ login: cleanLogin, password }),
  });
  return data.user;
}

export async function logout(): Promise<void> {
  if (isUiMock()) {
    getMockDb().currentUsername = null;
    return;
  }
  await requestApi<Record<string, never>>('/api/auth/logout', {
    method: 'POST',
  });
}

export async function getMe(): Promise<User> {
  if (isUiMock()) {
    return stripSecret(requireMockUser());
  }
  const data = await requestApi<{ user: User }>('/api/auth/me', { method: 'GET' });
  return data.user;
}

export async function getUsers(): Promise<User[]> {
  if (isUiMock()) {
    const me = requireMockUser();
    if (me.role !== 'admin') {
      throw new ApiError('Chỉ Admin mới có quyền xem danh sách thành viên.', 403, 'FORBIDDEN');
    }
    return getMockDb().users.map(stripSecret);
  }
  const data = await requestApi<{ users: User[] }>('/api/auth/users', { method: 'GET' });
  return data.users;
}

export async function getTasks(): Promise<Task[]> {
  if (isUiMock()) {
    requireMockUser();
    return getMockDb().tasks.map((t) => ({ ...t }));
  }
  const data = await requestApi<{ tasks: Task[] }>('/api/tasks', { method: 'GET' });
  return data.tasks;
}

export async function getTask(id: number): Promise<Task> {
  if (isUiMock()) {
    requireMockUser();
    const task = getMockDb().tasks.find((t) => t.id === id);
    if (!task) {
      throw new ApiError('Không tìm thấy task.', 404, 'NOT_FOUND');
    }
    return { ...task };
  }
  const data = await requestApi<{ task: Task }>(`/api/tasks/${id}`, { method: 'GET' });
  return data.task;
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  const cleanTitle = input.title.trim();
  const cleanAssignee = input.assignee.trim();
  const cleanDeadline = input.deadline.trim();

  if (isUiMock()) {
    const me = requireMockUser();
    if (me.role !== 'admin') {
      throw new ApiError('Chỉ admin mới được tạo task.', 403, 'FORBIDDEN');
    }
    const db = getMockDb();
    if (!cleanTitle) {
      throw new ApiError('Tên việc (title) không được để trống.', 400, 'BAD_REQUEST');
    }
    if (!db.users.some((u) => u.username === cleanAssignee)) {
      throw new ApiError('Người nhận (assignee) không tồn tại.', 400, 'BAD_REQUEST');
    }
    const time = Date.parse(cleanDeadline);
    if (
      !cleanDeadline ||
      !/([zZ]|[+-]\d{2}:\d{2})$/.test(cleanDeadline) ||
      Number.isNaN(time) ||
      time <= Date.now()
    ) {
      throw new ApiError(
        'Deadline phải là ngày hợp lệ, có múi giờ và ở tương lai.',
        400,
        'BAD_REQUEST'
      );
    }
    const created: Task = {
      id: nextId(db.tasks),
      title: cleanTitle,
      assignee: cleanAssignee,
      deadline: cleanDeadline,
      status: 'Đã giao',
      progressNote: '',
      submissionUrl: '',
      createdBy: me.username,
      createdAt: new Date().toISOString(),
    };
    db.tasks.push(created);
    return { ...created };
  }

  const data = await requestApi<{ task: Task }>('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({
      title: cleanTitle,
      assignee: cleanAssignee,
      deadline: cleanDeadline,
    }),
  });
  return data.task;
}

const ASSIGNEE_FIELDS = new Set<keyof TaskPatch>(['status', 'progressNote', 'submissionUrl']);
const ASSIGNEE_TRANSITIONS: Record<string, string> = {
  'Đã giao': 'Đang làm',
  'Đang làm': 'Chờ kiểm tra',
};

export async function updateTask(id: number, patch: TaskPatch): Promise<Task> {
  if (isUiMock()) {
    const me = requireMockUser();
    const db = getMockDb();
    const task = db.tasks.find((t) => t.id === id);
    if (!task) throw new ApiError('Không tìm thấy task.', 404, 'NOT_FOUND');

    const normalizedPatch: TaskPatch = {
      ...patch,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.assignee !== undefined ? { assignee: patch.assignee.trim() } : {}),
      ...(patch.deadline !== undefined ? { deadline: patch.deadline.trim() } : {}),
      ...(patch.progressNote !== undefined ? { progressNote: patch.progressNote.trim() } : {}),
      ...(patch.submissionUrl !== undefined ? { submissionUrl: patch.submissionUrl.trim() } : {}),
    };

    const isAdmin = me.role === 'admin';
    const isAssignee = me.username === task.assignee;
    if (!isAdmin && !isAssignee) {
      throw new ApiError('Bạn không có quyền sửa task này.', 403, 'FORBIDDEN');
    }

    if (normalizedPatch.status && !VALID_STATUSES.includes(normalizedPatch.status)) {
      throw new ApiError(
        'status phải là một trong: Đã giao, Đang làm, Chờ kiểm tra, Hoàn thành.',
        400,
        'BAD_REQUEST'
      );
    }

    if (!isAdmin) {
      const keys = Object.keys(normalizedPatch) as (keyof TaskPatch)[];
      if (keys.some((k) => !ASSIGNEE_FIELDS.has(k))) {
        throw new ApiError(
          'Người nhận chỉ được sửa trạng thái, ghi chú tiến độ và link nộp.',
          403,
          'FORBIDDEN'
        );
      }
    }

    const nextUrl =
      normalizedPatch.submissionUrl !== undefined
        ? normalizedPatch.submissionUrl
        : task.submissionUrl;
    if (
      normalizedPatch.submissionUrl !== undefined &&
      normalizedPatch.submissionUrl !== '' &&
      !(
        normalizedPatch.submissionUrl.startsWith('http://') ||
        normalizedPatch.submissionUrl.startsWith('https://')
      )
    ) {
      throw new ApiError('Link nộp phải bắt đầu bằng http:// hoặc https://.', 400, 'BAD_REQUEST');
    }

    if (!isAdmin && normalizedPatch.status !== undefined && normalizedPatch.status !== task.status) {
      if (ASSIGNEE_TRANSITIONS[task.status] !== normalizedPatch.status) {
        throw new ApiError(
          'Người nhận chỉ được chuyển Đã giao -> Đang làm -> Chờ kiểm tra.',
          403,
          'FORBIDDEN'
        );
      }
      if (normalizedPatch.status === 'Chờ kiểm tra' && !nextUrl) {
        throw new ApiError('Cần có link nộp trước khi chuyển sang Chờ kiểm tra.', 400, 'BAD_REQUEST');
      }
    }

    Object.assign(task, normalizedPatch);
    return { ...task };
  }

  const data = await requestApi<{ task: Task }>(`/api/tasks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return data.task;
}

export async function deleteTask(id: number): Promise<void> {
  if (isUiMock()) {
    const me = requireMockUser();
    if (me.role !== 'admin') {
      throw new ApiError('Chỉ admin mới được xóa task.', 403, 'FORBIDDEN');
    }
    const db = getMockDb();
    const idx = db.tasks.findIndex((t) => t.id === id);
    if (idx < 0) throw new ApiError('Không tìm thấy task.', 404, 'NOT_FOUND');
    db.tasks.splice(idx, 1);
    return;
  }

  await requestApi<Record<string, never>>(`/api/tasks/${id}`, {
    method: 'DELETE',
  });
}
