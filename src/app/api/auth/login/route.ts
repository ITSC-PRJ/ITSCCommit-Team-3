import bcrypt from "bcryptjs";
import type { User } from "@/contracts/types";
import { getStore } from "@/lib/store";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/auth/http";
import {
  buildSessionCookieHeader,
  createSessionToken,
} from "@/lib/auth/session";

const INVALID_CREDENTIALS_MESSAGE = "Sai tên đăng nhập hoặc mật khẩu.";

export async function POST(request: Request): Promise<Response> {
  const body = await parseJsonBody(request);
  if (!body) {
    return errorResponse(400, "BAD_REQUEST", "Dữ liệu gửi lên không hợp lệ.");
  }

  const login = typeof body.login === "string" ? body.login.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!login || !password) {
    return errorResponse(
      400,
      "BAD_REQUEST",
      "Vui lòng nhập đầy đủ tài khoản và mật khẩu."
    );
  }

  const found = await getStore().findUserByLogin(login);
  if (!found || !found.passwordHash) {
    return errorResponse(401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE);
  }

  const isPasswordValid = await bcrypt.compare(password, found.passwordHash);
  if (!isPasswordValid) {
    return errorResponse(401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE);
  }

  const { passwordHash, ...userWithoutSecret } = found;
  void passwordHash; // Không bao giờ trả passwordHash ra trình duyệt
  const user: User = userWithoutSecret;

  const token = await createSessionToken(user.id);
  return okResponse({ user }, 200, {
    "Set-Cookie": buildSessionCookieHeader(token),
  });
}
