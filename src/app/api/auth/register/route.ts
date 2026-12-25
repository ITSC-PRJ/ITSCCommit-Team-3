import bcrypt from "bcryptjs";
import { getStore } from "@/lib/store";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/auth/http";
import {
  buildSessionCookieHeader,
  createSessionToken,
} from "@/lib/auth/session";

const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request): Promise<Response> {
  const body = await parseJsonBody(request);
  if (!body) {
    return errorResponse(400, "BAD_REQUEST", "Dữ liệu gửi lên không hợp lệ.");
  }

  const usernameRaw = typeof body.username === "string" ? body.username : "";
  const emailRaw = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  const displayNameRaw =
    typeof body.displayName === "string" ? body.displayName : "";

  const username = usernameRaw.trim().toLowerCase();
  const email = emailRaw.trim().toLowerCase();
  const displayName = displayNameRaw.normalize("NFC").trim();

  if (!username || !email || !password || !displayName) {
    return errorResponse(
      400,
      "BAD_REQUEST",
      "Vui lòng nhập đầy đủ tên đăng nhập, email, mật khẩu và tên hiển thị."
    );
  }

  if (!USERNAME_PATTERN.test(username)) {
    return errorResponse(
      400,
      "BAD_REQUEST",
      "Tên đăng nhập gồm 3–32 ký tự chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang."
    );
  }

  if (!EMAIL_PATTERN.test(email)) {
    return errorResponse(400, "BAD_REQUEST", "Email không đúng định dạng.");
  }

  if (password.length < 8 || password.length > 128) {
    return errorResponse(
      400,
      "BAD_REQUEST",
      "Mật khẩu phải có từ 8 đến 128 ký tự."
    );
  }

  if (displayName.length > 50) {
    return errorResponse(
      400,
      "BAD_REQUEST",
      "Tên hiển thị tối đa 50 ký tự."
    );
  }

  const store = getStore();
  const existingUsers = await store.listUsers();

  for (const existing of existingUsers) {
    if (existing.username.toLowerCase() === username) {
      return errorResponse(409, "CONFLICT", "Tên đăng nhập đã tồn tại.");
    }
    if (existing.email.toLowerCase() === email) {
      return errorResponse(409, "CONFLICT", "Email đã được đăng ký.");
    }
    if (
      existing.displayName.normalize("NFC").trim().toLowerCase() ===
      displayName.toLowerCase()
    ) {
      return errorResponse(409, "CONFLICT", "Tên hiển thị đã tồn tại.");
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await store.createUser({
    username,
    email,
    displayName,
    passwordHash,
  });

  const token = await createSessionToken(user.id);
  return okResponse({ user }, 201, {
    "Set-Cookie": buildSessionCookieHeader(token),
  });
}
