import assert from "node:assert/strict";
import type { SheetClient, SheetRowLike, WorksheetLike } from "@/lib/sheets/sheetStore";
import { createSheetStore } from "@/lib/sheets/sheetStore";
import { handleChatMessage } from "@/lib/chat/handleChatMessage";
import { createZaloLinkToken } from "@/lib/zalo/linkToken";
import type { IncomingMessage } from "@/contracts/types";

function createFakeWorksheet(
  initialRows: Record<string, string>[] = []
): {
  worksheet: WorksheetLike;
  rawRows: Record<string, string>[];
} {
  const rawRows = initialRows.map((row) => ({ ...row }));

  const toRowLike = (record: Record<string, string>): SheetRowLike => {
    const draft = { ...record };
    return {
      get(key: string): unknown {
        return draft[key] ?? "";
      },
      set(key: string, value: string): void {
        draft[key] = value;
      },
      async save(): Promise<void> {
        Object.assign(record, draft);
      },
      async delete(): Promise<void> {
        const index = rawRows.indexOf(record);
        if (index >= 0) rawRows.splice(index, 1);
      },
    };
  };

  return {
    rawRows,
    worksheet: {
      async getRows(): Promise<SheetRowLike[]> {
        return rawRows.map(toRowLike);
      },
      async addRow(values: Record<string, string>): Promise<void> {
        rawRows.push({ ...values });
      },
    },
  };
}

function makeMessage(
  senderZaloId: string,
  messageId: string,
  text: string
): IncomingMessage {
  return { senderZaloId, chatId: "chat-private-1", messageId, text };
}

async function runTests(): Promise<void> {
  process.env.ZALO_LINK_SECRET = "test-zalo-link-secret-for-chat-tests";
  process.env.USE_MOCK = "true";
  delete process.env.GEMINI_API_KEY; // Không gọi Gemini: các kịch bản link/quyền không cần AI

  const usersSheet = createFakeWorksheet([
    {
      id: "1", username: "dung", email: "dung@example.com",
      password_hash: "$2b$10$hash1", display_name: "Dũng",
      role: "admin", zalo_id: "", created_at: "2027-01-01T08:00:00+07:00",
    },
    {
      id: "2", username: "minh", email: "minh@example.com",
      password_hash: "$2b$10$hash2", display_name: "Minh",
      role: "member", zalo_id: "", created_at: "2027-01-01T08:00:00+07:00",
    },
    {
      id: "3", username: "lan", email: "lan@example.com",
      password_hash: "$2b$10$hash3", display_name: "Lan",
      role: "member", zalo_id: "", created_at: "2027-01-01T08:00:00+07:00",
    },
  ]);
  const tasksSheet = createFakeWorksheet();
  const pendingSheet = createFakeWorksheet();

  const client: SheetClient = {
    async getWorksheet(title: string): Promise<WorksheetLike> {
      if (title === "Users") return usersSheet.worksheet;
      if (title === "Tasks") return tasksSheet.worksheet;
      if (title === "Pending") return pendingSheet.worksheet;
      throw new Error(`Unexpected tab: ${title}`);
    },
  };
  const store = createSheetStore(client);

  // 1. Người lạ: giữ câu cũ + nối hướng dẫn liên kết
  const strangerReply = await handleChatMessage(
    makeMessage("zalo-stranger", "m1", "Minh làm slide, hạn 20h thứ Sáu"),
    store
  );
  assert.ok(strangerReply.includes("chưa được cấp quyền"));
  assert.ok(strangerReply.includes("zalo-stranger"));
  assert.ok(strangerReply.includes("link <mã>"));
  assert.equal(await store.getPending("zalo-stranger"), null);
  console.log("PASS 1: Người lạ nhận câu cũ kèm hướng dẫn link, không tạo Pending");

  // 2. Admin tự link từ Zalo mới -> quyền admin, dùng giao việc được ngay
  const adminToken = createZaloLinkToken(1);
  assert.equal(adminToken.ok, true);
  if (!adminToken.ok) return;
  const adminLinkReply = await handleChatMessage(
    makeMessage("zalo-admin-new", "m2", `link ${adminToken.token}`),
    store
  );
  assert.ok(adminLinkReply.includes("quyền: admin"));
  assert.equal((await store.listUsers()).find((u) => u.id === 1)?.zaloId, "zalo-admin-new");
  assert.equal(await store.getPending("zalo-admin-new"), null);
  const adminCheck = await handleChatMessage(
    makeMessage("zalo-admin-new", "m3", "y"),
    store
  );
  assert.equal(adminCheck, "Không có việc nào đang chờ");
  console.log("PASS 2: Admin dùng link <mã> thành công & được nhận diện là admin");

  // 3. Member tự link -> quyền member, bot chào đúng tên nhưng không cho giao việc
  const memberToken = createZaloLinkToken(2);
  assert.equal(memberToken.ok, true);
  if (!memberToken.ok) return;
  const memberLinkReply = await handleChatMessage(
    makeMessage("zalo-minh-1", "m4", `link ${memberToken.token}`),
    store
  );
  assert.ok(memberLinkReply.includes("quyền: member"));
  const tasksBeforeMember = (await store.listTasks()).length;
  const memberAssignReply = await handleChatMessage(
    makeMessage("zalo-minh-1", "m5", "Lan làm poster, hạn 20h thứ Sáu"),
    store
  );
  assert.ok(memberAssignReply.includes("Chào Minh (minh)"));
  assert.ok(memberAssignReply.includes("chỉ dành cho admin"));
  assert.equal((await store.listTasks()).length, tasksBeforeMember);
  assert.equal(await store.getPending("zalo-minh-1"), null);
  console.log("PASS 3: Member liên kết thành công, bot nhận diện đúng nhưng không cho giao việc");

  // 4. Lệnh link thiếu mã / mã sai -> hướng dẫn, không đổi dữ liệu
  const missingArg = await handleChatMessage(makeMessage("zalo-minh-2", "m6", "link"), store);
  assert.ok(missingArg.includes("Cú pháp: link <mã>"));
  const invalidToken = await handleChatMessage(
    makeMessage("zalo-minh-2", "m7", "link ZL1.sai.sai"),
    store
  );
  assert.ok(invalidToken.includes("không hợp lệ"));
  assert.equal((await store.listUsers()).find((u) => u.id === 2)?.zaloId, "zalo-minh-1");
  assert.equal((await store.listUsers()).find((u) => u.id === 3)?.zaloId, "");
  console.log("PASS 4: Thiếu mã / mã sai bị từ chối, không đụng zalo_id");

  // 5. Mã hết hạn
  const originalNow = Date.now;
  Date.now = () => originalNow() + 11 * 60 * 1000;
  let expiredReply: string;
  try {
    expiredReply = await handleChatMessage(
      makeMessage("zalo-minh-2", "m8", `link ${memberToken.token}`),
      store
    );
  } finally {
    Date.now = originalNow;
  }
  assert.ok(expiredReply.includes("đã hết hạn"));
  console.log("PASS 5: Mã hết hạn trả thông báo đúng");

  // 6. Thiếu ZALO_LINK_SECRET
  const savedSecret = process.env.ZALO_LINK_SECRET;
  delete process.env.ZALO_LINK_SECRET;
  const notConfigured = await handleChatMessage(
    makeMessage("zalo-minh-2", "m9", `link ${memberToken.token}`),
    store
  );
  process.env.ZALO_LINK_SECRET = savedSecret;
  assert.ok(notConfigured.includes("chưa được cấu hình"));
  console.log("PASS 6: Thiếu secret trả thông báo đúng, không hardcode fallback");

  // 7. Zalo đã thuộc tài khoản khác -> không chiếm quyền
  const lanToken = createZaloLinkToken(3);
  assert.equal(lanToken.ok, true);
  if (!lanToken.ok) return;
  const ownedReply = await handleChatMessage(
    makeMessage("zalo-admin-new", "m10", `link ${lanToken.token}`),
    store
  );
  assert.ok(ownedReply.includes("đang được liên kết với một tài khoản CrowFlow khác"));
  assert.equal((await store.listUsers()).find((u) => u.id === 3)?.zaloId, "");
  console.log("PASS 7: Không gán Zalo đã thuộc user khác sang user mới");

  // 8. Idempotent khi cùng Zalo gửi lại mã
  const idempotent = await handleChatMessage(
    makeMessage("zalo-minh-1", "m11", `link ${memberToken.token}`),
    store
  );
  assert.ok(idempotent.includes("đã được liên kết"));
  assert.ok(idempotent.includes("quyền: member"));
  console.log("PASS 8: Gửi lại mã từ đúng Zalo -> báo đã liên kết, không ghi đè");

  // 9. Tài khoản đích đã link Zalo khác -> từ chối
  const otherZalo = await handleChatMessage(
    makeMessage("zalo-minh-2", "m12", `link ${memberToken.token}`),
    store
  );
  assert.ok(otherZalo.includes("đang liên kết với một Zalo ID khác"));
  assert.equal((await store.listUsers()).find((u) => u.id === 2)?.zaloId, "zalo-minh-1");
  console.log("PASS 9: Không tự ghi đè liên kết hiện có sang Zalo khác");

  // 10. Sheet bị điền trùng zalo_id thủ công -> chặn hành động nhạy cảm
  usersSheet.rawRows[2].zalo_id = "zalo-admin-new";
  const duplicateReply = await handleChatMessage(
    makeMessage("zalo-admin-new", "m13", "y"),
    store
  );
  assert.ok(duplicateReply.includes("gán trùng"));
  assert.equal(await store.getPending("zalo-admin-new"), null);
  console.log("PASS 10: Trùng zalo_id trên Sheet -> báo lỗi dữ liệu, không thực hiện hành động");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
