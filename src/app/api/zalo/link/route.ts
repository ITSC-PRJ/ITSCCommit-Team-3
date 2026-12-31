import type { User } from "@/contracts/types";
import { errorResponse, okResponse } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { createZaloLinkToken } from "@/lib/zalo/linkToken";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Tạo mã liên kết có hạn cho chính tài khoản đang đăng nhập (admin hoặc member). */
export async function POST(request: Request): Promise<Response> {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return errorResponse(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const created = createZaloLinkToken(currentUser.id);
  if (!created.ok) {
    if (created.reason === "NOT_CONFIGURED") {
      return errorResponse(
        500,
        "INTERNAL_ERROR",
        "Chức năng liên kết Zalo chưa được cấu hình secret trên máy chủ."
      );
    }
    return errorResponse(400, "BAD_REQUEST", "Tài khoản hiện tại không hợp lệ.");
  }

  // Không log mã liên kết; chỉ trả cho phiên đăng nhập hiện tại.
  return okResponse({ code: created.token, expiresAt: created.expiresAt });
}

/**
 * Hủy liên kết Zalo: mặc định của chính mình; admin có thể hủy hộ userId khác
 * qua `?userId=<số nguyên dương>`. Chỉ xóa zalo_id, không đổi role.
 */
export async function DELETE(request: Request): Promise<Response> {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return errorResponse(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const rawUserId = new URL(request.url).searchParams.get("userId");
  let targetUserId = currentUser.id;

  if (rawUserId !== null) {
    if (!/^\d+$/.test(rawUserId)) {
      return errorResponse(400, "BAD_REQUEST", "userId phải là số nguyên dương.");
    }
    const parsed = Number.parseInt(rawUserId, 10);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      return errorResponse(400, "BAD_REQUEST", "userId phải là số nguyên dương.");
    }
    if (parsed !== currentUser.id && currentUser.role !== "admin") {
      return errorResponse(
        403,
        "FORBIDDEN",
        "Chỉ admin được hủy liên kết Zalo của tài khoản khác."
      );
    }
    targetUserId = parsed;
  }

  let updated: User | null;
  try {
    updated = await getStore().setUserZaloId(targetUserId, "");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[ZALO LINK] Hủy liên kết thất bại", { message });
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Không thể xử lý liên kết lúc này, vui lòng thử lại."
    );
  }

  if (!updated) {
    return errorResponse(404, "NOT_FOUND", "Không tìm thấy tài khoản cần hủy liên kết.");
  }

  return okResponse({ user: updated });
}
