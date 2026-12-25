import type { ApiResponse } from "@/contracts/types";

export type AuthErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INTERNAL_ERROR";

export function okResponse<T>(
  data: T,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  const body: ApiResponse<T> = { ok: true, data };
  return Response.json(body, {
    status,
    headers: extraHeaders,
  });
}

export function errorResponse(
  status: number,
  code: AuthErrorCode,
  message: string
): Response {
  const body: ApiResponse<never> = {
    ok: false,
    error: { code, message },
  };
  return Response.json(body, { status });
}

export async function parseJsonBody(
  request: Request
): Promise<Record<string, unknown> | null> {
  try {
    const raw: unknown = await request.json();
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      return null;
    }
    return raw as Record<string, unknown>;
  } catch {
    return null;
  }
}
