/**
 * HỢP ĐỒNG DỮ LIỆU CHUNG — CROWFLOW (Tài liệu 1, mục d1).
 * File này do Dũng giữ và KHÓA sau ngày 1. Muốn đổi phải báo cả nhóm và được đồng ý.
 * Mọi kiểu dữ liệu, hàm nối và API đều phải bám sát file này.
 */

export type Role = "admin" | "member";

export type TaskStatus = "Đã giao" | "Đang làm" | "Chờ kiểm tra" | "Hoàn thành";

export interface User {
  id: number;
  username: string;      // duy nhất, chữ thường, không dấu
  email: string;         // duy nhất
  displayName: string;   // duy nhất, ví dụ "Minh"
  role: Role;
  zaloId: string;        // rỗng nếu chưa khai
}

export interface UserWithSecret extends User {
  passwordHash: string;  // KHÔNG BAO GIỜ trả về trình duyệt
}

export interface Task {
  id: number;
  title: string;
  assignee: string;      // username người nhận
  deadline: string;      // "2026-12-31T20:00:00+07:00"
  status: TaskStatus;
  progressNote: string;
  submissionUrl: string;
  createdBy: string;     // username người giao
  createdAt: string;
}

export interface NewTask {
  title: string;
  assignee: string;
  deadline: string;
  createdBy: string;
}

export type TaskPatch = Partial<
  Pick<Task, "title" | "assignee" | "deadline" | "status" | "progressNote" | "submissionUrl">
>;

export interface Pending {
  senderZaloId: string;
  chatId: string;
  messageId: string;
  draft: NewTask;
}

/** Kiên viết bản thật. Dữ liệu giả cũng theo đúng mẫu này. */
export interface Store {
  listUsers(): Promise<User[]>;
  findUserByLogin(login: string): Promise<UserWithSecret | null>; // username hoặc email
  createUser(input: {
    username: string; email: string; displayName: string; passwordHash: string;
  }): Promise<User>;
  setUserZaloId(userId: number, zaloId: string): Promise<User | null>; // null nếu không có user hoặc zaloId thuộc user khác
  listTasks(): Promise<Task[]>;                 // không gồm task đã xóa
  getTask(id: number): Promise<Task | null>;
  createTask(input: NewTask): Promise<Task>;    // status = "Đã giao"
  updateTask(id: number, patch: TaskPatch): Promise<Task | null>;
  deleteTask(id: number): Promise<boolean>;     // đánh dấu xóa, không xóa dòng
  getPending(senderZaloId: string): Promise<Pending | null>;
  setPending(p: Pending): Promise<void>;        // ghi đè bản cũ của người đó
  clearPending(senderZaloId: string): Promise<void>;
}

export interface IncomingMessage {
  senderZaloId: string;
  chatId: string;
  messageId: string;
  text: string;
}

export type ExtractResult =
  | { ok: true; draft: { title: string; assigneeName: string; deadline: string } }
  | { ok: false; reason: "missing"; missing: ("title" | "assignee" | "deadline")[] }
  | { ok: false; reason: "ai_error" };

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
