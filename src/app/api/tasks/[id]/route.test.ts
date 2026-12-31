import assert from "node:assert/strict";
import type { ApiResponse, Task } from "@/contracts/types";
import { SESSION_COOKIE_NAME, createSessionToken } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { PATCH as taskPatch } from "@/app/api/tasks/[id]/route";

async function buildCookie(userId: number): Promise<string> {
  const token = await createSessionToken(userId);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function patchTask(
  id: string,
  cookie: string,
  body: Record<string, unknown>
): Promise<Response> {
  return taskPatch(
    new Request(`http://localhost/api/tasks/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie,
      },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) }
  );
}

async function runTests(): Promise<void> {
  process.env.USE_MOCK = "true";
  process.env.SESSION_SECRET = "test-session-secret-for-task-route-tests";

  const store = getStore();
  const adminCookie = await buildCookie(1);

  // 1. Admin đặt deadline quá khứ -> 400, task không đổi
  const before = await store.getTask(1);
  assert.ok(before);
  const pastDeadline = "2020-01-01T00:00:00+07:00";
  const pastRes = await patchTask("1", adminCookie, { deadline: pastDeadline });
  assert.equal(pastRes.status, 400);
  const pastJson = (await pastRes.json()) as ApiResponse<Task>;
  assert.equal(pastJson.ok, false);
  if (!pastJson.ok) {
    assert.equal(pastJson.error.code, "BAD_REQUEST");
    assert.ok(pastJson.error.message.includes("tương lai"));
  }
  const afterPast = await store.getTask(1);
  assert.equal(afterPast?.deadline, before.deadline);
  console.log("PASS 1: PATCH deadline quá khứ trả 400, không ghi đè task");

  // 2. Admin đặt deadline tương lai hợp lệ -> 200, task được cập nhật
  const futureDeadline = "2099-01-08T20:00:00+07:00";
  const futureRes = await patchTask("1", adminCookie, { deadline: futureDeadline });
  assert.equal(futureRes.status, 200);
  const futureJson = (await futureRes.json()) as ApiResponse<{ task: Task }>;
  assert.equal(futureJson.ok, true);
  if (futureJson.ok) {
    assert.equal(futureJson.data.task.deadline, futureDeadline);
  }
  console.log("PASS 2: PATCH deadline tương lai hợp lệ trả 200 và cập nhật task");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
