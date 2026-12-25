import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { checkPatch } from "../permissions";
import type { ApiResponse, Task, TaskPatch, TaskStatus } from "@/contracts/types";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const ALLOWED_PATCH_FIELDS = new Set<keyof TaskPatch>([
  "title",
  "assignee",
  "deadline",
  "status",
  "progressNote",
  "submissionUrl",
]);

const VALID_STATUSES: readonly TaskStatus[] = [
  "Đã giao",
  "Đang làm",
  "Chờ kiểm tra",
  "Hoàn thành",
];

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

function notFound() {
  return json({ ok: false, error: { code: "NOT_FOUND", message: "Không tìm thấy task." } }, 404);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function hasTimezone(deadline: string): boolean {
  return /([zZ]|[+-]\d{2}:\d{2})$/.test(deadline);
}

function isValidDeadline(deadline: string): boolean {
  if (!hasTimezone(deadline)) return false;
  return !Number.isNaN(Date.parse(deadline));
}

function isValidSubmissionUrl(value: string): boolean {
  return value.startsWith("http://") || value.startsWith("https://");
}

function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return id;
}

function pickPatch(body: Record<string, unknown>): { patch: TaskPatch } | { error: string } {
  const patch: TaskPatch = {};

  for (const key of Object.keys(body)) {
    if (!ALLOWED_PATCH_FIELDS.has(key as keyof TaskPatch)) continue;
    const value = body[key];

    switch (key) {
      case "title":
      case "assignee":
      case "deadline":
      case "progressNote":
      case "submissionUrl": {
        if (typeof value !== "string") return { error: `${key} phải là chuỗi.` };
        patch[key] = value;
        break;
      }
      case "status": {
        if (typeof value !== "string" || !VALID_STATUSES.includes(value as TaskStatus)) {
          return {
            error: "status phải là một trong: Đã giao, Đang làm, Chờ kiểm tra, Hoàn thành.",
          };
        }
        patch.status = value as TaskStatus;
        break;
      }
    }
  }

  return { patch };
}

export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorized();

  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (id === null) return notFound();

  const store = getStore();
  const task = await store.getTask(id);
  if (!task) return notFound();

  return json<{ task: Task }>({ ok: true, data: { task } });
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorized();

  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (id === null) return notFound();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body phải là JSON hợp lệ.");
  }
  if (!isRecord(body)) {
    return badRequest("Body phải là một object JSON.");
  }

  const picked = pickPatch(body);
  if ("error" in picked) return badRequest(picked.error);
  const { patch } = picked;

  if (Object.keys(patch).length === 0) {
    return badRequest("Không có trường hợp lệ nào để cập nhật.");
  }

  if (patch.title !== undefined && !isNonEmptyString(patch.title)) {
    return badRequest("Tên việc (title) không được để trống.");
  }
  if (patch.progressNote !== undefined && typeof patch.progressNote !== "string") {
    return badRequest("progressNote phải là chuỗi.");
  }
  if (patch.deadline !== undefined) {
    if (!isNonEmptyString(patch.deadline) || !isValidDeadline(patch.deadline)) {
      return badRequest("Deadline phải là ngày hợp lệ và có múi giờ.");
    }
  }
  if (patch.submissionUrl !== undefined && patch.submissionUrl !== "") {
    if (!isValidSubmissionUrl(patch.submissionUrl)) {
      return badRequest("Link nộp phải bắt đầu bằng http:// hoặc https://.");
    }
  }

  const store = getStore();
  const task = await store.getTask(id);
  if (!task) return notFound();

  if (patch.assignee !== undefined) {
    if (!isNonEmptyString(patch.assignee)) {
      return badRequest("Người nhận (assignee) không được để trống.");
    }
    const users = await store.listUsers();
    const assigneeExists = users.some((u) => u.username === patch.assignee);
    if (!assigneeExists) {
      return badRequest("Người nhận (assignee) không tồn tại.");
    }
  }

  // Chuẩn hóa chuỗi trước khi kiểm tra quyền/lưu.
  if (patch.title) patch.title = patch.title.trim();
  if (patch.assignee) patch.assignee = patch.assignee.trim();
  if (patch.deadline) patch.deadline = patch.deadline.trim();
  if (patch.submissionUrl) patch.submissionUrl = patch.submissionUrl.trim();

  const permission = checkPatch(user, task, patch);
  if (!permission.ok) {
    return json(
      { ok: false, error: { code: permission.code, message: permission.message } },
      permission.code === "BAD_REQUEST" ? 400 : 403,
    );
  }

  // Theo d5: đổi hạn chót thì xóa reminded_at (sheetStore thực hiện khi ghi thật).
  const updated = await store.updateTask(id, patch);
  if (!updated) return notFound();

  return json<{ task: Task }>({ ok: true, data: { task: updated } });
}

export async function DELETE(request: Request, context: RouteContext) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorized();
  if (user.role !== "admin") {
    return forbidden("Chỉ admin mới được xóa task.");
  }

  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (id === null) return notFound();

  const store = getStore();
  const deleted = await store.deleteTask(id);
  if (!deleted) return notFound();

  return json<Record<string, never>>({ ok: true, data: {} });
}
