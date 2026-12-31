import assert from "node:assert/strict";
import type { ApiResponse, User } from "@/contracts/types";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
} from "@/lib/auth/session";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { GET as usersGet } from "@/app/api/auth/users/route";

function extractCookiePair(response: Response): string {
  const setCookie = response.headers.get("set-cookie") ?? "";
  const firstSegment = setCookie.split(";")[0] ?? "";
  assert.ok(
    firstSegment.startsWith(`${SESSION_COOKIE_NAME}=`),
    `Expected ${SESSION_COOKIE_NAME} cookie in Set-Cookie header`
  );
  return firstSegment;
}

async function runTests(): Promise<void> {
  process.env.USE_MOCK = "true";
  process.env.SESSION_SECRET = "test-session-secret-for-auth-unit-tests";

  // 1. Chưa đăng nhập gọi /api/auth/me -> 401
  const unauthMe = await meGet(new Request("http://localhost/api/auth/me"));
  assert.equal(unauthMe.status, 401);
  console.log("PASS 1: GET /api/auth/me trả 401 khi chưa đăng nhập");

  // 2. Đăng ký thiếu mật khẩu / mật khẩu ngắn -> 400
  const badRegister = await registerPost(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "kien",
        email: "kien@example.com",
        password: "123",
        displayName: "Kiên",
      }),
    })
  );
  assert.equal(badRegister.status, 400);
  console.log("PASS 2: POST /api/auth/register trả 400 khi mật khẩu dưới 8 ký tự");

  // 3. Đăng ký hợp lệ -> 201, có cookie HttpOnly, không trả passwordHash
  const okRegister = await registerPost(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "kien",
        email: "kien@example.com",
        password: "matkhau123",
        displayName: "Kiên",
      }),
    })
  );
  assert.equal(okRegister.status, 201);
  const registerJson = (await okRegister.json()) as ApiResponse<{ user: User }>;
  assert.equal(registerJson.ok, true);
  if (registerJson.ok) {
    assert.equal(registerJson.data.user.username, "kien");
    assert.equal(registerJson.data.user.role, "member");
    assert.equal("passwordHash" in registerJson.data.user, false);
  }
  const memberCookie = extractCookiePair(okRegister);
  console.log("PASS 3: POST /api/auth/register tạo tài khoản, set cookie & ẩn passwordHash");

  // 4. Đăng ký trùng username -> 409 CONFLICT
  const dupRegister = await registerPost(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "kien",
        email: "kien2@example.com",
        password: "matkhau123",
        displayName: "Kiên 2",
      }),
    })
  );
  assert.equal(dupRegister.status, 409);
  console.log("PASS 4: POST /api/auth/register trả 409 khi trùng username");

  // 5. GET /api/auth/me với cookie vừa đăng ký -> 200
  const okMe = await meGet(
    new Request("http://localhost/api/auth/me", {
      headers: { cookie: memberCookie },
    })
  );
  assert.equal(okMe.status, 200);
  const meJson = (await okMe.json()) as ApiResponse<{ user: User }>;
  assert.equal(meJson.ok, true);
  if (meJson.ok) {
    assert.equal(meJson.data.user.username, "kien");
  }
  console.log("PASS 5: GET /api/auth/me đọc đúng user từ cookie phiên");

  // 6. Member gọi GET /api/auth/users -> 403 FORBIDDEN
  const memberUsers = await usersGet(
    new Request("http://localhost/api/auth/users", {
      headers: { cookie: memberCookie },
    })
  );
  assert.equal(memberUsers.status, 403);
  console.log("PASS 6: GET /api/auth/users trả 403 với tài khoản member");

  // 7. Login sai mật khẩu -> 401; login đúng bằng email -> 200 + cookie
  const badLogin = await loginPost(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: "kien", password: "sai-mat-khau" }),
    })
  );
  assert.equal(badLogin.status, 401);

  const okLogin = await loginPost(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login: "kien@example.com",
        password: "matkhau123",
      }),
    })
  );
  assert.equal(okLogin.status, 200);
  const loginJson = (await okLogin.json()) as ApiResponse<{ user: User }>;
  assert.equal(loginJson.ok, true);
  if (loginJson.ok) {
    assert.equal(loginJson.data.user.username, "kien");
    assert.equal("passwordHash" in loginJson.data.user, false);
  }
  extractCookiePair(okLogin);
  console.log("PASS 7: POST /api/auth/login kiểm tra mật khẩu bằng bcryptjs & hỗ trợ email/username");

  // 8. Admin (id=1 trong mockUsers) gọi GET /api/auth/users -> 200
  const adminToken = await createSessionToken(1);
  const adminUsers = await usersGet(
    new Request("http://localhost/api/auth/users", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    })
  );
  assert.equal(adminUsers.status, 200);
  const usersJson = (await adminUsers.json()) as ApiResponse<{ users: User[] }>;
  assert.equal(usersJson.ok, true);
  if (usersJson.ok) {
    assert.ok(usersJson.data.users.length >= 3);
    for (const user of usersJson.data.users) {
      assert.equal("passwordHash" in user, false);
    }
  }
  console.log("PASS 8: GET /api/auth/users trả danh sách user cho Admin & ẩn passwordHash");

  // 10. Đăng nhập admin mẫu bằng mật khẩu demo -> 200, role admin, ẩn passwordHash
  const okAdminLogin = await loginPost(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: "dung", password: "itsc2026" }),
    })
  );
  assert.equal(okAdminLogin.status, 200);
  const adminLoginJson = (await okAdminLogin.json()) as ApiResponse<{ user: User }>;
  assert.equal(adminLoginJson.ok, true);
  if (adminLoginJson.ok) {
    assert.equal(adminLoginJson.data.user.username, "dung");
    assert.equal(adminLoginJson.data.user.role, "admin");
    assert.equal("passwordHash" in adminLoginJson.data.user, false);
  }
  extractCookiePair(okAdminLogin);
  console.log("PASS 10: Admin mẫu dung đăng nhập được bằng mật khẩu demo & ẩn passwordHash");

  // 11. Sai mật khẩu admin -> 401 (không đăng nhập tự động)
  const badAdminLogin = await loginPost(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: "dung", password: "sai-mat-khau" }),
    })
  );
  assert.equal(badAdminLogin.status, 401);
  console.log("PASS 11: Sai mật khẩu admin trả 401 (không tự động cấp quyền)");

  // 9. Logout xóa cookie (Max-Age=0)
  const logoutRes = await logoutPost();
  assert.equal(logoutRes.status, 200);
  const clearHeader = logoutRes.headers.get("set-cookie") ?? "";
  assert.ok(clearHeader.includes("Max-Age=0"));
  console.log("PASS 9: POST /api/auth/logout xóa cookie phiên");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
