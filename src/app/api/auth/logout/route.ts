import { okResponse } from "@/lib/auth/http";
import { buildClearSessionCookieHeader } from "@/lib/auth/session";

export async function POST(): Promise<Response> {
  return okResponse({}, 200, {
    "Set-Cookie": buildClearSessionCookieHeader(),
  });
}
