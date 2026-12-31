import type { Store, Task, UserWithSecret, Pending, User } from "@/contracts/types";
import { mockTasks, mockUsers } from "./data";

/** Store giả (Tài liệu 1, mục f). Dũng giữ và KHÓA sau ngày 1. */
const g = globalThis as unknown as {
  db?: { users: UserWithSecret[]; tasks: Task[]; pending: Pending[] };
};
const db = (g.db ??= { users: [...mockUsers], tasks: [...mockTasks], pending: [] });

const hide = ({ passwordHash, ...u }: UserWithSecret): User => {
  void passwordHash; // cố ý bỏ qua để không trả về trình duyệt
  return u;
};
const nextId = (list: { id: number }[]) => Math.max(0, ...list.map((x) => x.id)) + 1;

export const mockStore: Store = {
  async listUsers() { return db.users.map(hide); },
  async findUserByLogin(login) {
    // Chuẩn hóa giống sheetStore: bỏ khoảng trắng hai đầu, không phân biệt hoa/thường.
    const normalized = login.trim().toLowerCase();
    if (!normalized) return null;
    return (
      db.users.find(
        (u) =>
          u.username.toLowerCase() === normalized ||
          u.email.toLowerCase() === normalized
      ) ?? null
    );
  },
  async createUser(input) {
    const u: UserWithSecret = { ...input, id: nextId(db.users), role: "member", zaloId: "" };
    db.users.push(u);
    return hide(u);
  },
  async setUserZaloId(userId, zaloId) {
    const clean = zaloId.trim();
    const target = db.users.find((u) => u.id === userId);
    if (!target) return null;
    if (
      clean !== "" &&
      db.users.some((u) => u.id !== userId && u.zaloId.trim() === clean)
    ) {
      return null;
    }
    target.zaloId = clean;
    return { ...hide(target) };
  },
  async listTasks() { return db.tasks; },
  async getTask(id) { return db.tasks.find((t) => t.id === id) ?? null; },
  async createTask(input) {
    const t: Task = { ...input, id: nextId(db.tasks), status: "Đã giao",
      progressNote: "", submissionUrl: "", createdAt: new Date().toISOString() };
    db.tasks.push(t);
    return t;
  },
  async updateTask(id, patch) {
    const t = db.tasks.find((x) => x.id === id);
    if (!t) return null;
    Object.assign(t, patch);
    return t;
  },
  async deleteTask(id) {
    const i = db.tasks.findIndex((x) => x.id === id);
    if (i < 0) return false;
    db.tasks.splice(i, 1);
    return true;
  },
  async getPending(id) { return db.pending.find((p) => p.senderZaloId === id) ?? null; },
  async setPending(p) {
    db.pending = db.pending.filter((x) => x.senderZaloId !== p.senderZaloId);
    db.pending.push(p);
  },
  async clearPending(id) { db.pending = db.pending.filter((x) => x.senderZaloId !== id); },
};
