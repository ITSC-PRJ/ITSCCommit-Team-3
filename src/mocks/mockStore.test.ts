import assert from "node:assert/strict";
import { mockStore } from "@/mocks/mockStore";

async function runTests(): Promise<void> {
  // 1. Không phân biệt hoa/thường khi tìm theo username
  const byUsername = await mockStore.findUserByLogin("DUNG");
  assert.equal(byUsername?.id, 1);
  assert.equal(byUsername?.username, "dung");
  console.log("PASS 1: findUserByLogin('DUNG') tìm đúng username dung");

  // 2. Không phân biệt hoa/thường + bỏ khoảng trắng hai đầu khi tìm theo email
  const byEmail = await mockStore.findUserByLogin("  Minh@Example.COM ");
  assert.equal(byEmail?.id, 2);
  assert.equal(byEmail?.email, "minh@example.com");
  console.log("PASS 2: findUserByLogin('  Minh@Example.COM ') tìm đúng email minh");

  // 3. Không tồn tại / chuỗi rỗng -> null
  assert.equal(await mockStore.findUserByLogin("khong-ton-tai"), null);
  assert.equal(await mockStore.findUserByLogin("   "), null);
  console.log("PASS 3: login không tồn tại hoặc rỗng trả null");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
