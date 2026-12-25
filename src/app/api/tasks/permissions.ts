import type { Task, TaskPatch, User } from "@/contracts/types";

type CheckResult =
  | { ok: true }
  | { ok: false; code: "FORBIDDEN" | "BAD_REQUEST"; message: string };

const ALLOWED_TRANSITIONS: Record<string, string> = {
  "Đã giao": "Đang làm",
  "Đang làm": "Chờ kiểm tra",
};

const ASSIGNEE_FIELDS = new Set<keyof TaskPatch>([
  "status",
  "progressNote",
  "submissionUrl",
]);

function isNonEmpty(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidSubmissionUrl(value: string): boolean {
  return value.startsWith("http://") || value.startsWith("https://");
}

function invalidSubmissionUrlError(): CheckResult {
  return {
    ok: false,
    code: "BAD_REQUEST",
    message: "Link nộp phải bắt đầu bằng http:// hoặc https://.",
  };
}

function hasInvalidSubmissionUrl(patch: TaskPatch): boolean {
  return (
    patch.submissionUrl !== undefined &&
    patch.submissionUrl !== "" &&
    !isValidSubmissionUrl(patch.submissionUrl)
  );
}

export function checkPatch(user: User, task: Task, patch: TaskPatch): CheckResult {
  if (user.role === "admin") {
    return hasInvalidSubmissionUrl(patch) ? invalidSubmissionUrlError() : { ok: true };
  }

  if (task.assignee !== user.username) {
    return { ok: false, code: "FORBIDDEN", message: "Bạn không có quyền sửa task này." };
  }

  const keys = Object.keys(patch) as (keyof TaskPatch)[];
  const hasForbiddenField = keys.some((key) => !ASSIGNEE_FIELDS.has(key));
  if (hasForbiddenField) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Người nhận chỉ được sửa trạng thái, ghi chú tiến độ và link nộp.",
    };
  }

  // Kiểm tra quyền xong mới báo lỗi link, để người không liên quan luôn nhận 403.
  if (hasInvalidSubmissionUrl(patch)) return invalidSubmissionUrlError();

  if (patch.status !== undefined && patch.status !== task.status) {
    const allowedNext = ALLOWED_TRANSITIONS[task.status];
    if (allowedNext !== patch.status) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "Người nhận chỉ được chuyển Đã giao -> Đang làm -> Chờ kiểm tra.",
      };
    }

    if (patch.status === "Chờ kiểm tra") {
      const effectiveUrl = patch.submissionUrl ?? task.submissionUrl;
      if (!isNonEmpty(effectiveUrl)) {
        return {
          ok: false,
          code: "BAD_REQUEST",
          message: "Cần có link nộp trước khi chuyển sang Chờ kiểm tra.",
        };
      }
    }
  }

  return { ok: true };
}
