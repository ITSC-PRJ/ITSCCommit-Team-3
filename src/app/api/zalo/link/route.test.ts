import assert from "node:assert/strict";
import type { ApiResponse, User } from "@/contracts/types";
import { SESSION_COOKIE_NAME, createSessionToken } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { verifyZaloLinkToken } from "@/lib/zalo/linkToken";
import { DELETE as linkDelete, POST as linkPost } from "@/app/api/zalo/link/route";

async function buildCookie(userId: number): Promise<string> {
  const token = await createSessionToken(userId);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function runTests(): Promise<void> {
  process.env.USE_MOCK = "true";
  process.env.SESSION_SECRET = "test-session-secret-for-zalo-link-tests";
  process.env.ZALO_LINK_SECRET = "test-zalo-link-secret-for-zalo-link-tests";

  const store = getStore();
  const adminCookie = await buildCookie(1);
  const memberCookie = await buildCookie(2);

  // 0. Chưa đăng nhập -> 401 cho cả POST & DELETE
  const unauthPost = await linkPost(new Request("http://localhost/api/zalo/link", { method: "POST" }));
  assert.equal(unauthPost.status, 401);
  const unauthDelete = await linkDelete(new Request("http://localhost/api/zalo/link", { method: "DELETE" }));
  assert.equal(unauthDelete.status, 401);
  console.log("PASS 0: Chưa đăng nhập -> 401 cho POST & DELETE");

  // 1. Admin lấy mã cho chính mình
  const adminPost = await linkPost(
    new Request("http://localhost/api/zalo/link", {
      method: "POST",
      headers: { cookie: adminCookie },
    })
  );
  assert.equal(adminPost.status, 200);
  const adminCode = (await adminPost.json()) as ApiResponse<{ code: string; expiresAt: string }>;
  assert.equal(adminCode.ok, true);
  if (adminCode.ok) {
    assert.deepEqual(verifyZaloLinkToken(adminCode.data.code), { ok: true, userId: 1 });
    assert.ok(Number.isFinite(Date.parse(adminCode.data.expiresAt)));
  }
  console.log("PASS 1: Admin POST /api/zalo/link nhận mã đúng userId=1");

  // 2. Member lấy mã cho chính mình
  const memberPost = await linkPost(
    new Request("http://localhost/api/zalo/link", {
      method: "POST",
      headers: { cookie: memberCookie },
    })
  );
  assert.equal(memberPost.status, 200);
  const memberCode = (await memberPost.json()) as ApiResponse<{ code: string; expiresAt: string }>;
  assert.equal(memberCode.ok, true);
  if (memberCode.ok) {
    assert.deepEqual(verifyZaloLinkToken(memberCode.data.code), { ok: true, userId: 2 });
  }
  console.log("PASS 2: Member POST /api/zalo/link nhận mã đúng userId=2");

  // 3. Member tự hủy liên kết của mình
  await store.setUserZaloId(2, "zalo-minh-test");
  const selfDelete = await linkDelete(
    new Request("http://localhost/api/zalo/link", {
      method: "DELETE",
      headers: { cookie: memberCookie },
    })
  );
  assert.equal(selfDelete.status, 200);
  const selfJson = (await selfDelete.json()) as ApiResponse<{ user: User }>;
  assert.equal(selfJson.ok, true);
  if (selfJson.ok) {
    assert.equal(selfJson.data.user.zaloId, "");
    assert.equal("passwordHash" in selfJson.data.user, false);
  }
  console.log("PASS 3: Member DELETE tự hủy liên kết, ẩn passwordHash");

  // 4. Member không hủy hộ người khác -> 403
  const forbiddenDelete = await linkDelete(
    new Request("http://localhost/api/zalo/link?userId=1", {
      method: "DELETE",
      headers: { cookie: memberCookie },
    })
  );
  assert.equal(forbiddenDelete.status, 403);
  console.log("PASS 4: Member gọi DELETE ?userId= người khác -> 403");

  // 5. Admin hủy hộ member -> 200
  await store.setUserZaloId(2, "zalo-minh-test-2");
  const adminDelete = await linkDelete(
    new Request("http://localhost/api/zalo/link?userId=2", {
      method: "DELETE",
      headers: { cookie: adminCookie },
    })
  );
  assert.equal(adminDelete.status, 200);
  const adminDeleteJson = (await adminDelete.json()) as ApiResponse<{ user: User }>;
  assert.equal(adminDeleteJson.ok, true);
  if (adminDeleteJson.ok) {
    assert.equal(adminDeleteJson.data.user.id, 2);
    assert.equal(adminDeleteJson.data.user.zaloId, "");
  }
  console.log("PASS 5: Admin DELETE ?userId=2 hủy liên kết hộ member");

  // 6. userId sai định dạng / không tồn tại
  const badId = await linkDelete(
    new Request("http://localhost/api/zalo/link?userId=abc", {
      method: "DELETE",
      headers: { cookie: adminCookie },
    })
  );
  assert.equal(badId.status, 400);
  const missingId = await linkDelete(
    new Request("http://localhost/api/zalo/link?userId=999", {
      method: "DELETE",
      headers: { cookie: adminCookie },
    })
  );
  assert.equal(missingId.status, 404);
  console.log("PASS 6: userId không hợp lệ -> 400, không tồn tại -> 404");

  // 7. Thiếu ZALO_LINK_SECRET -> 500 (không hardcode fallback)
  const savedSecret = process.env.ZALO_LINK_SECRET;
  delete process.env.ZALO_LINK_SECRET;
  const noSecretPost = await linkPost(
    new Request("http://localhost/api/zalo/link", {
      method: "POST",
      headers: { cookie: adminCookie },
    })
  );
  assert.equal(noSecretPost.status, 500);
  process.env.ZALO_LINK_SECRET = savedSecret;
  console.log("PASS 7: Thiếu ZALO_LINK_SECRET -> 500 INTERNAL_ERROR");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
