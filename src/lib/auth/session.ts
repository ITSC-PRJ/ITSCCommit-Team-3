import { SignJWT, jwtVerify } from "jose";
import type { User } from "@/contracts/types";
import { getStore } from "@/lib/store";

export const SESSION_COOKIE_NAME = "crowflow_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 ngày
const DEV_FALLBACK_SECRET = "crowflow-dev-only-session-secret-change-in-env";

function getSessionSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) {
    return new TextEncoder().encode(secret);
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.USE_MOCK !== "true"
  ) {
    throw new Error(
      "Thiếu biến môi trường SESSION_SECRET. Hãy cấu hình trên Vercel hoặc trong .env.local."
    );
  }

  return new TextEncoder().encode(DEV_FALLBACK_SECRET);
}

/** Tạo JWT phiên đăng nhập chỉ chứa userId (sub), hạn 7 ngày. */
export async function createSessionToken(userId: number): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSessionSecretKey());
}

/** Xác thực JWT phiên đăng nhập, trả về userId hoặc null nếu không hợp lệ/hết hạn. */
export async function verifySessionToken(token: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretKey(), {
      algorithms: ["HS256"],
    });
    const sub = payload.sub?.trim() ?? "";
    if (!/^\d+$/.test(sub)) return null;
    const userId = Number.parseInt(sub, 10);
    return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}

export function readCookieFromRequest(
  request: Request,
  cookieName: string
): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const separatorIndex = pair.indexOf("=");
    if (separatorIndex < 0) continue;
    const key = pair.slice(0, separatorIndex).trim();
    if (key !== cookieName) continue;
    const rawValue = pair.slice(separatorIndex + 1).trim();
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return null;
}

export function buildSessionCookieHeader(token: string): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildClearSessionCookieHeader(): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  return parts.join("; ");
}

/**
 * Hàm contract (Tài liệu 1, mục d2).
 * Đọc cookie phiên từ request, xác thực bằng jose và lấy thông tin User mới nhất từ Store.
 */
export async function getCurrentUser(request: Request): Promise<User | null> {
  const token = readCookieFromRequest(request, SESSION_COOKIE_NAME);
  if (!token) return null;

  const userId = await verifySessionToken(token);
  if (userId === null) return null;

  const users = await getStore().listUsers();
  return users.find((user) => user.id === userId) ?? null;
}
