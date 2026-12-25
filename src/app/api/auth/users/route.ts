import { getStore } from "@/lib/store";
import { errorResponse, okResponse } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(request: Request): Promise<Response> {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return errorResponse(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  if (currentUser.role !== "admin") {
    return errorResponse(
      403,
      "FORBIDDEN",
      "Chỉ Admin mới có quyền xem danh sách thành viên."
    );
  }

  const users = await getStore().listUsers();
  return okResponse({ users }, 200);
}
