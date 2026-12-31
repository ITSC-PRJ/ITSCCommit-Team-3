import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Mã liên kết Zalo (Cách 3 — xem docs/CrowFlow-ZaloId-Setup.md).
 * Stateless HMAC-SHA256: không lưu tab/bảng mã, chạy được nhiều serverless instance.
 * Tuyệt đối không hardcode secret fallback và không log nguyên mã liên kết.
 */

const TOKEN_PREFIX = "ZL1";
const TOKEN_TYPE = "zalo-link";
const DEFAULT_TTL_SECONDS = 600; // 10 phút
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

export type ZaloLinkCreateResult =
  | { ok: true; token: string; expiresAt: string }
  | { ok: false; reason: "NOT_CONFIGURED" | "INVALID" };

export type ZaloLinkVerifyResult =
  | { ok: true; userId: number }
  | { ok: false; reason: "INVALID" | "EXPIRED" | "NOT_CONFIGURED" };

interface LinkTokenPayload {
  v: 1;
  typ: typeof TOKEN_TYPE;
  userId: number;
  exp: number;
  jti: string;
}

/** Đọc secret trong từng lần gọi (không throw lúc import để build/CI vẫn xanh khi chưa cấu hình). */
function readLinkSecret(): string {
  return process.env.ZALO_LINK_SECRET?.trim() ?? "";
}

function signPayload(secret: string, payloadB64: string): Buffer {
  return createHmac("sha256", secret)
    .update(`${TOKEN_PREFIX}.${payloadB64}`, "utf8")
    .digest();
}

export function createZaloLinkToken(
  userId: number,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): ZaloLinkCreateResult {
  const secret = readLinkSecret();
  if (!secret) return { ok: false, reason: "NOT_CONFIGURED" };
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return { ok: false, reason: "INVALID" };
  }

  const ttl =
    Number.isSafeInteger(ttlSeconds) && ttlSeconds > 0
      ? ttlSeconds
      : DEFAULT_TTL_SECONDS;
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const payload: LinkTokenPayload = {
    v: 1,
    typ: TOKEN_TYPE,
    userId,
    exp,
    jti: randomBytes(8).toString("base64url"),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sigB64 = signPayload(secret, payloadB64).toString("base64url");

  return {
    ok: true,
    token: `${TOKEN_PREFIX}.${payloadB64}.${sigB64}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyZaloLinkToken(
  token: string,
  nowMs: number = Date.now()
): ZaloLinkVerifyResult {
  const secret = readLinkSecret();
  if (!secret) return { ok: false, reason: "NOT_CONFIGURED" };

  const parts = typeof token === "string" ? token.trim().split(".") : [];
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) {
    return { ok: false, reason: "INVALID" };
  }

  const [, payloadB64, sigB64] = parts;
  if (!BASE64URL_PATTERN.test(payloadB64) || !BASE64URL_PATTERN.test(sigB64)) {
    return { ok: false, reason: "INVALID" };
  }

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, "base64url");
  } catch {
    return { ok: false, reason: "INVALID" };
  }
  const expectedSig = signPayload(secret, payloadB64);
  if (
    providedSig.length !== expectedSig.length ||
    !timingSafeEqual(providedSig, expectedSig)
  ) {
    return { ok: false, reason: "INVALID" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "INVALID" };
  }
  if (typeof parsed !== "object" || parsed === null) {
    return { ok: false, reason: "INVALID" };
  }

  const candidate = parsed as Record<string, unknown>;
  const validPayload =
    candidate.v === 1 &&
    candidate.typ === TOKEN_TYPE &&
    typeof candidate.userId === "number" &&
    Number.isSafeInteger(candidate.userId) &&
    candidate.userId > 0 &&
    typeof candidate.exp === "number" &&
    Number.isSafeInteger(candidate.exp);
  if (!validPayload) return { ok: false, reason: "INVALID" };

  if (Math.floor(nowMs / 1000) >= (candidate.exp as number)) {
    return { ok: false, reason: "EXPIRED" };
  }

  return { ok: true, userId: candidate.userId as number };
}

/**
 * Bóc tách lệnh `link <mã>` từ tin nhắn Zalo.
 * - Trả null nếu KHÔNG phải lệnh link (để chat handler đi tiếp luồng thường),
 *   kể cả câu bắt đầu bằng chữ "link" nhưng là nội dung giao việc/link web
 *   (ví dụ "link slide cho Minh..." hay "link https://drive.google.com/...").
 * - Trả "" nếu tin nhắn chỉ đúng một từ "link" (thiếu mã, cần hướng dẫn cú pháp).
 * - Trả chuỗi mã khi có đúng 2 token và token thứ hai bắt đầu bằng "ZL1."
 *   (mã sai định dạng/chữ ký sẽ do verifyZaloLinkToken báo INVALID).
 */
export function parseZaloLinkCommand(text: string): string | null {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(/\s+/);
  if (parts[0].toLowerCase() !== "link") return null;
  if (parts.length === 1) return "";
  if (parts.length === 2 && parts[1].startsWith(`${TOKEN_PREFIX}.`)) {
    return parts[1];
  }
  return null;
}
