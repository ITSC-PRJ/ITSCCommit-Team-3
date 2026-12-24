import type { ApiResponse, Task, TaskPatch, TaskStatus, User, UserWithSecret } from "@/contracts/types";
import { mockTasks, mockUsers } from "@/mocks/data";

/**
 * Hằng số chọn tài khoản mock khi chạy cục bộ (NEXT_PUBLIC_UI_MOCK !== "false").
 * Không hiển thị thành nút hay tài khoản demo trên giao diện.
 */
export const MOCK_USERNAME = "dung";

const isUiMock = () => process.env.NEXT_PUBLIC_UI_MOCK !== "false";

interface MockSessionState {
  users: UserWithSecret[];
  tasks: Task[];
  currentUsername: string | null;
}

const g = globalThis as unknown as { __crowflowUiMock?: MockSessionState };

function getMockDb(): MockSessionState {
  if (!g.__crowflowUiMock) {
    g.__crowflowUiMock = {
      users: mockUsers.map((u) => ({ ...u })),
      tasks: mockTasks.map((t) => ({ ...t })),
      currentUsername: MOCK_USERNAME,
    };
  }
  return g.__crowflowUiMock;
}

function stripSecret(user: UserWithSecret): User {
  const { passwordHash, ...safe } = user;
  void passwordHash;
  return { ...safe };
}

function nextId(items: { id: number }[]): number {
  return Math.max(0, ...items.map((x) => x.id)) + 1;
}

const VALID_STATUSES: TaskStatus[] = ["Đã giao", "Đang làm", "Chờ kiểm tra", "Hoàn thành"];

async function requestApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    credentials: "include",
  });

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new Error(`Không thể đọc phản hồi từ máy chủ (${res.status})`);
  }

  if (!res.ok || !payload.ok) {
    const message = payload && !payload.ok ? payload.error.message : `Yêu cầu thất bại (${res.status})`;
    throw new Error(message);
  }

  return payload.data;
}

function requireMockUser(): UserWithSecret {
  const db = getMockDb();
  if (!db.currentUsername) {
    throw new Error("Bạn chưa đăng nhập");
  }
  const user = db.users.find((u) => u.username === db.currentUsername);
  if (!user) {
    throw new Error("Phiên đăng nhập không hợp lệ");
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
  const cleanDisplayName = input.displayName.trim();

  if (isUiMock()) {
    const db = getMockDb();
    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
      throw new Error("Username phải dài 3–32 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm hoặc gạch");
    }
    if (!cleanEmail.includes("@")) {
      throw new Error("Email không hợp lệ");
    }
    if (!cleanDisplayName) {
      throw new Error("Vui lòng nhập tên hiển thị");
    }
    if (input.password.length < 8) {
      throw new Error("Mật khẩu phải có tối thiểu 8 ký tự");
    }
    if (db.users.some((u) => u.username === cleanUsername)) {
      throw new Error("Username đã tồn tại");
    }
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error("Email đã được sử dụng");
    }
    const created: UserWithSecret = {
      id: nextId(db.users),
      username: cleanUsername,
      email: cleanEmail,
      displayName: cleanDisplayName,
      role: "member",
      zaloId: "",
      passwordHash: input.password,
    };
    db.users.push(created);
    return stripSecret(created);
  }

  const data = await requestApi<{ user: User }>("/api/auth/register", {
    method: "POST",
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
      throw new Error("Vui lòng nhập username/email và mật khẩu");
    }
    const db = getMockDb();
    const user = db.users.find(
      (u) => u.username.toLowerCase() === cleanLogin || u.email.toLowerCase() === cleanLogin
    );
    if (!user) {
      throw new Error("Không tìm thấy tài khoản khớp với thông tin đăng nhập");
    }
    if (user.passwordHash && user.passwordHash !== password) {
      throw new Error("Mật khẩu không chính xác");
    }
    db.currentUsername = user.username;
    return stripSecret(user);
  }

  const data = await requestApi<{ user: User }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ login: cleanLogin, password }),
  });
  return data.user;
}

export async function logout(): Promise<void> {
  if (isUiMock()) {
    getMockDb().currentUsername = null;
    return;
  }
  await requestApi<Record<string, never>>("/api/auth/logout", {
    method: "POST",
  });
}

export async function getMe(): Promise<User> {
  if (isUiMock()) {
    return stripSecret(requireMockUser());
  }
  const data = await requestApi<{ user: User }>("/api/auth/me", { method: "GET" });
  return data.user;
}

export async function getUsers(): Promise<User[]> {
  if (isUiMock()) {
    const me = requireMockUser();
    if (me.role !== "admin") {
      throw new Error("Chỉ admin mới có quyền xem danh sách thành viên");
    }
    return getMockDb().users.map(stripSecret);
  }
  const data = await requestApi<{ users: User[] }>("/api/auth/users", { method: "GET" });
  return data.users;
}

export async function getTasks(): Promise<Task[]> {
  if (isUiMock()) {
    requireMockUser();
    return getMockDb().tasks.map((t) => ({ ...t }));
  }
  const data = await requestApi<{ tasks: Task[] }>("/api/tasks", { method: "GET" });
  return data.tasks;
}

export async function getTask(id: number): Promise<Task> {
  if (isUiMock()) {
    requireMockUser();
    const task = getMockDb().tasks.find((t) => t.id === id);
    if (!task) {
      throw new Error("Không tìm thấy");
    }
    return { ...task };
  }
  const data = await requestApi<{ task: Task }>(`/api/tasks/${id}`, { method: "GET" });
  return data.task;
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  if (isUiMock()) {
    const me = requireMockUser();
    if (me.role !== "admin") {
      throw new Error("Chỉ admin mới có quyền tạo task");
    }
    const db = getMockDb();
    const title = input.title.trim();
    if (!title) throw new Error("Vui lòng nhập tên công việc");
    if (!db.users.some((u) => u.username === input.assignee)) {
      throw new Error("Người nhận không tồn tại");
    }
    if (!input.deadline || Number.isNaN(new Date(input.deadline).getTime())) {
      throw new Error("Hạn chót không hợp lệ");
    }
    const created: Task = {
      id: nextId(db.tasks),
      title,
      assignee: input.assignee,
      deadline: input.deadline,
      status: "Đã giao",
      progressNote: "",
      submissionUrl: "",
      createdBy: me.username,
      createdAt: new Date().toISOString(),
    };
    db.tasks.push(created);
    return { ...created };
  }

  const data = await requestApi<{ task: Task }>("/api/tasks", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.task;
}

export async function updateTask(id: number, patch: TaskPatch): Promise<Task> {
  if (isUiMock()) {
    const me = requireMockUser();
    const db = getMockDb();
    const task = db.tasks.find((t) => t.id === id);
    if (!task) throw new Error("Không tìm thấy");

    const isAdmin = me.role === "admin";
    const isAssignee = me.username === task.assignee;
    if (!isAdmin && !isAssignee) {
      throw new Error("Bạn không có quyền chỉnh sửa task này");
    }

    if (patch.status && !VALID_STATUSES.includes(patch.status)) {
      throw new Error("Trạng thái không hợp lệ");
    }

    const nextUrl = patch.submissionUrl !== undefined ? patch.submissionUrl.trim() : task.submissionUrl;
    if (patch.status === "Chờ kiểm tra" && !nextUrl) {
      throw new Error("Vui lòng nhập link nộp trước khi gửi kiểm tra");
    }
    if (!isAdmin && patch.status && (patch.status === "Hoàn thành" || task.status === "Chờ kiểm tra")) {
      throw new Error("Chỉ admin mới có quyền duyệt hoặc trả lại task");
    }

    Object.assign(task, {
      ...patch,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.submissionUrl !== undefined ? { submissionUrl: nextUrl } : {}),
    });
    return { ...task };
  }

  const data = await requestApi<{ task: Task }>(`/api/tasks/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return data.task;
}

export async function deleteTask(id: number): Promise<void> {
  if (isUiMock()) {
    const me = requireMockUser();
    if (me.role !== "admin") {
      throw new Error("Chỉ admin mới có quyền xóa task");
    }
    const db = getMockDb();
    const idx = db.tasks.findIndex((t) => t.id === id);
    if (idx < 0) throw new Error("Không tìm thấy");
    db.tasks.splice(idx, 1);
    return;
  }

  await requestApi<Record<string, never>>(`/api/tasks/${id}`, {
    method: "DELETE",
  });
}
