import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import type { ApiResponse, Task } from "@/contracts/types";

export const dynamic = "force-dynamic";

function json<T>(body: ApiResponse<T>, status = 200) {
  return NextResponse.json(body, { status });
}

function badRequest(message: string) {
  return json({ ok: false, error: { code: "BAD_REQUEST", message } }, 400);
}

function unauthorized() {
  return json(
    { ok: false, error: { code: "UNAUTHORIZED", message: "Bạn chưa đăng nhập." } },
    401,
  );
}

function forbidden(message = "Bạn không có quyền thực hiện thao tác này.") {
  return json({ ok: false, error: { code: "FORBIDDEN", message } }, 403);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function hasTimezone(deadline: string): boolean {
  // ISO-like with explicit timezone: Z or +07:00 / -05:00
  return /([zZ]|[+-]\d{2}:\d{2})$/.test(deadline);
}

function isValidFutureDeadline(deadline: string): boolean {
  if (!hasTimezone(deadline)) return false;
  const time = Date.parse(deadline);
  if (Number.isNaN(time)) return false;
  return time > Date.now();
}

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorized();

  const store = getStore();
  const tasks = await store.listTasks();
  return json<{ tasks: Task[] }>({ ok: true, data: { tasks } });
}

export async function POST(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorized();
  if (user.role !== "admin") {
    return forbidden("Chỉ admin mới được tạo task.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body phải là JSON hợp lệ.");
  }

  if (!isRecord(body)) {
    return badRequest("Body phải là một object JSON.");
  }

  const { title, assignee, deadline } = body;

  if (!isNonEmptyString(title)) {
    return badRequest("Tên việc (title) không được để trống.");
  }
  if (!isNonEmptyString(assignee)) {
    return badRequest("Người nhận (assignee) không được để trống.");
  }
  if (!isNonEmptyString(deadline)) {
    return badRequest("Hạn chót (deadline) không được để trống.");
  }

  // Chuẩn hóa chuỗi trước khi kiểm tra để " minh " hay " 2027-... " không bị từ chối oan.
  const cleanTitle = title.trim();
  const cleanAssignee = assignee.trim();
  const cleanDeadline = deadline.trim();

  if (!isValidFutureDeadline(cleanDeadline)) {
    return badRequest("Deadline phải là ngày hợp lệ, có múi giờ và ở tương lai.");
  }

  const store = getStore();
  const users = await store.listUsers();
  const assigneeExists = users.some((u) => u.username === cleanAssignee);
  if (!assigneeExists) {
    return badRequest("Người nhận (assignee) không tồn tại.");
  }

  const task = await store.createTask({
    title: cleanTitle,
    assignee: cleanAssignee,
    deadline: cleanDeadline,
    createdBy: user.username,
  });

  return json<{ task: Task }>({ ok: true, data: { task } }, 201);
}
