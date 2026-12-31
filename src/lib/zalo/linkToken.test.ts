import assert from "node:assert/strict";
import {
  createZaloLinkToken,
  parseZaloLinkCommand,
  verifyZaloLinkToken,
} from "@/lib/zalo/linkToken";

async function runTests(): Promise<void> {
  process.env.ZALO_LINK_SECRET = "test-zalo-link-secret-for-unit-tests";

  // 1. Tạo mã & verify thành công
  const created = createZaloLinkToken(2, 600);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.ok(created.token.startsWith("ZL1."));
  assert.equal(created.token.split(".").length, 3);
  const expiresMs = Date.parse(created.expiresAt);
  assert.ok(Number.isFinite(expiresMs));

  const verified = verifyZaloLinkToken(created.token);
  assert.deepEqual(verified, { ok: true, userId: 2 });
  console.log("PASS 1: createZaloLinkToken & verifyZaloLinkToken trả đúng userId");

  // 2. Hai lần tạo mã khác nhau (jti ngẫu nhiên)
  const second = createZaloLinkToken(2, 600);
  assert.equal(second.ok, true);
  if (second.ok) {
    assert.notEqual(second.token, created.token);
  }
  console.log("PASS 2: Mỗi lần tạo mã là một chuỗi khác nhau (jti)");

  // 3. Sai chữ ký / tự sửa payload / sai độ dài chữ ký -> INVALID
  const tamperedPayload =
    created.token.slice(0, 6) +
    (created.token[6] === "A" ? "B" : "A") +
    created.token.slice(7);
  assert.deepEqual(verifyZaloLinkToken(tamperedPayload), {
    ok: false,
    reason: "INVALID",
  });
  assert.deepEqual(verifyZaloLinkToken("ZL1.abc.short"), {
    ok: false,
    reason: "INVALID",
  });
  assert.deepEqual(verifyZaloLinkToken("khong-phai-ma"), {
    ok: false,
    reason: "INVALID",
  });
  console.log("PASS 3: Mã giả mạo / sai định dạng trả INVALID, không ném lỗi");

  // 4. Hết hạn -> EXPIRED
  assert.deepEqual(verifyZaloLinkToken(created.token, expiresMs), {
    ok: false,
    reason: "EXPIRED",
  });
  console.log("PASS 4: Mã quá hạn trả EXPIRED");

  // 5. Thiếu secret -> NOT_CONFIGURED (không hardcode fallback)
  const savedSecret = process.env.ZALO_LINK_SECRET;
  delete process.env.ZALO_LINK_SECRET;
  assert.deepEqual(createZaloLinkToken(1), {
    ok: false,
    reason: "NOT_CONFIGURED",
  });
  assert.deepEqual(verifyZaloLinkToken(created.token), {
    ok: false,
    reason: "NOT_CONFIGURED",
  });
  process.env.ZALO_LINK_SECRET = savedSecret;
  console.log("PASS 5: Thiếu ZALO_LINK_SECRET trả NOT_CONFIGURED");

  // 6. userId không hợp lệ -> INVALID
  assert.deepEqual(createZaloLinkToken(0), { ok: false, reason: "INVALID" });
  console.log("PASS 6: userId không hợp lệ bị từ chối");

  // 7. parseZaloLinkCommand
  assert.equal(parseZaloLinkCommand(`link ${created.token}`), created.token);
  assert.equal(parseZaloLinkCommand(`  LINK   ${created.token}  `), created.token);
  assert.equal(parseZaloLinkCommand("Giao Minh làm slide"), null);
  assert.equal(parseZaloLinkCommand("link"), "");
  assert.equal(parseZaloLinkCommand("link ZL1.sai.sai"), "ZL1.sai.sai");
  // Không bắt nhầm tin giao việc / link web bắt đầu bằng chữ "link"
  assert.equal(parseZaloLinkCommand("link a b"), null);
  assert.equal(parseZaloLinkCommand("link https://drive.google.com/file/d/abc"), null);
  assert.equal(parseZaloLinkCommand("link slide cho Minh, hạn 20h thứ Sáu"), null);
  assert.equal(parseZaloLinkCommand("link abc"), null);
  assert.equal(parseZaloLinkCommand(""), null);
  console.log("PASS 7: parseZaloLinkCommand phân biệt lệnh link / thiếu mã / tin thường");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
