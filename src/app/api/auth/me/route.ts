import { errorResponse, okResponse } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(request: Request): Promise<Response> {
  const user = await getCurrentUser(request);
  if (!user) {
    return errorResponse(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  return okResponse({ user }, 200);
}
