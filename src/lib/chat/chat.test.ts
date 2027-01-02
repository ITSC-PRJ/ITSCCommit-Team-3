import assert from "node:assert/strict";
import type { IncomingMessage, Store } from "@/contracts/types";
import { handleChatMessage } from "@/lib/chat/handleChatMessage";
import { mockStore } from "@/mocks/mockStore";

const ADMIN_ZALO_ID = "zalo-admin";
const STRANGER_ZALO_ID = "zalo-stranger-999";
const CHAT_ID = "group-itsc-test";

interface ScenarioResult {
  key: string;
  name: string;
  passed: boolean;
  reply: string;
  detail?: string;
}

function makeMessage(
  senderZaloId: string,
  messageId: string,
  text: string
): IncomingMessage {
  return {
    senderZaloId,
    chatId: CHAT_ID,
    messageId,
    text,
  };
}

function printResult(result: ScenarioResult): void {
  const status = result.passed ? "PASS" : "FAIL";
  console.log(`[${status}] ${result.key}) ${result.name}`);
  console.log(`  Bot trả lời: ${result.reply}`);
  if (result.detail) {
    console.log(`  Chi tiết   : ${result.detail}`);
  }
}

// Giả lập phản hồi Gemini để kiểm tra cả parse JSON và hội thoại, không gọi mạng.
async function testAssigneeSelection(): Promise<void> {
  const [admin, member] = await mockStore.listUsers();
  const users = [
    admin,
    { ...member, username: "minh1", displayName: "Lê Minh" },
    { ...member, id: 3, username: "minh2", displayName: "Lê Minh" },
    { ...member, id: 4, username: "an", displayName: "Minh2" },
  ];
  const store: Store = { ...mockStore, listUsers: async () => users };
  const initialCount = (await store.listTasks()).length;
  const pending = () => store.getPending(ADMIN_ZALO_ID);
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GEMINI_API_KEY;
  const deadline = "2099-01-08T20:00:00+07:00";
  const send = (text: string) =>
    handleChatMessage(makeMessage(ADMIN_ZALO_ID, "test-a0", text), store);

  async function assign(assigneeName: string | null) {
    const text = JSON.stringify({ title: "Làm poster", assigneeName, deadline });
    globalThis.fetch = async () => Response.json({
      candidates: [{ content: { parts: [{ text }] } }],
    });
    return send(`Giao ${assigneeName ?? ""} làm poster, hạn 20h ngày 08/01/2099`);
  }

  try {
    process.env.GEMINI_API_KEY = "mock-only";
    const ambiguous = await assign("LÊ   Minh".normalize("NFD"));
    assert.match(ambiguous, /trùng tên/);
    assert.match(ambiguous, /username: minh1/);
    assert.match(ambiguous, /username: minh2/);
    assert.match(ambiguous, /nhắn lại/);
    assert.doesNotMatch(ambiguous, /việc cũ|@example.com|zalo-admin/);
    assert.equal(await pending(), null);
    assert.equal(await send("y"), "Không có việc nào đang chờ");

    // Username thắng ngay cả khi trùng tên hiển thị của người khác.
    for (const name of ["minh2", "@MINH2"]) {
      assert.match(await assign(name), /Lê Minh \(@minh2\)/);
      assert.equal((await pending())?.draft.assignee, "minh2");
      await send("n");
    }
    await assign("Lê Minh");
    await assign("@minh1");
    assert.equal((await store.listTasks()).length, initialCount);
    await send("y");
    const tasks = await store.listTasks();
    assert.equal(tasks.length, initialCount + 1);
    assert.equal(tasks.at(-1)?.assignee, "minh1");

    await assign("Dũng");
    const old = await pending();
    assert.equal(old?.draft.assignee, admin.username);
    async function checkWarning(reply: string, reason: RegExp) {
      assert.match(reply, reason);
      assert.match(reply, /Gõ y sẽ tạo việc cũ, gõ n để hủy/);
      assert.match(reply, /Làm poster.*20:00 08\/01\/2099/);
      assert.deepEqual(await pending(), old);
      assert.equal((await store.listTasks()).length, initialCount + 1);
    }
    await checkWarning(await assign("Lê Minh"), /trùng tên/);
    await checkWarning(await assign("Min"), /Không tìm thấy/);
    await checkWarning(await assign(null), /thiếu thông tin/);
    await checkWarning(await send(" "), /thiếu thông tin/);
    globalThis.fetch = async () => new Response(null, { status: 400 });
    await checkWarning(await send("Giao việc mới"), /AI đang gặp sự cố/);
    const otherChat = await handleChatMessage(
      { ...makeMessage(ADMIN_ZALO_ID, "other", "Giao việc mới"), chatId: "other" },
      store
    );
    assert.match(otherChat, /cuộc trò chuyện khác/);
    assert.doesNotMatch(otherChat, /Làm poster/);
    await send("n");
    assert.equal(await pending(), null);
    console.log("[PASS] A0: trùng tên, chọn username, xác nhận và bảo vệ bản chờ cũ");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    await store.clearPending(ADMIN_ZALO_ID);
  }
}

async function main(): Promise<void> {
  const hasApiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const isMockMode = process.env.USE_MOCK === "true" && !hasApiKey;

  console.log("=== Bộ test hội thoại handleChatMessage (5 kịch bản a-e) ===");
  console.log(
    `Chế độ: ${isMockMode ? "Mock (USE_MOCK=true, không gọi Gemini)" : "Gemini thật / cấu hình khác"}`
  );
  console.log("");

  // Đảm bảo trạng thái chờ ban đầu sạch
  await mockStore.clearPending(ADMIN_ZALO_ID);
  await mockStore.clearPending(STRANGER_ZALO_ID);

  const results: ScenarioResult[] = [];

  // Kịch bản a) Người lạ nhắn -> báo không có quyền kèm ID
  {
    const beforeTasks = (await mockStore.listTasks()).length;
    const reply = await handleChatMessage(
      makeMessage(
        STRANGER_ZALO_ID,
        "msg-a",
        "@bot Minh làm slide khai mạc, hạn 20h thứ Sáu nhé"
      ),
      mockStore
    );
    const afterTasks = (await mockStore.listTasks()).length;
    const strangerPending = await mockStore.getPending(STRANGER_ZALO_ID);

    const lowerReply = reply.toLowerCase();
    const passed =
      lowerReply.includes("chưa được cấp quyền") &&
      reply.includes(STRANGER_ZALO_ID) &&
      afterTasks === beforeTasks &&
      strangerPending === null;

    results.push({
      key: "a",
      name: "Người lạ nhắn -> báo không có quyền kèm ID",
      passed,
      reply,
      detail: `Số task: ${beforeTasks} -> ${afterTasks}, pending: ${strangerPending ? "có" : "không"}`,
    });
  }

  // Kịch bản b) Admin giao việc đủ -> hỏi y/n
  {
    const beforeTasks = (await mockStore.listTasks()).length;
    const reply = await handleChatMessage(
      makeMessage(
        ADMIN_ZALO_ID,
        "msg-b",
        "@bot Minh làm slide khai mạc, hạn 20h thứ Sáu nhé"
      ),
      mockStore
    );
    const afterTasks = (await mockStore.listTasks()).length;
    const adminPending = await mockStore.getPending(ADMIN_ZALO_ID);

    const lowerReply = reply.toLowerCase();
    const passed =
      lowerReply.includes("y") &&
      lowerReply.includes("n") &&
      lowerReply.includes("minh") &&
      afterTasks === beforeTasks &&
      adminPending !== null &&
      adminPending.draft.assignee === "minh";

    results.push({
      key: "b",
      name: "Admin giao việc đủ -> hỏi y/n",
      passed,
      reply,
      detail: `Số task: ${beforeTasks} -> ${afterTasks}, pending: ${adminPending ? adminPending.draft.title : "không"}`,
    });
  }

  // Kịch bản c) "@bot y" -> có task mới, có link
  {
    const beforeTasks = (await mockStore.listTasks()).length;
    const reply = await handleChatMessage(
      makeMessage(ADMIN_ZALO_ID, "msg-c", "@bot y"),
      mockStore
    );
    const allTasks = await mockStore.listTasks();
    const afterTasks = allTasks.length;
    const newestTask = allTasks[allTasks.length - 1];
    const adminPending = await mockStore.getPending(ADMIN_ZALO_ID);

    const expectedLinkSuffix = newestTask ? `/tasks/${newestTask.id}` : "";
    const passed =
      afterTasks === beforeTasks + 1 &&
      Boolean(newestTask) &&
      reply.includes(expectedLinkSuffix) &&
      adminPending === null;

    results.push({
      key: "c",
      name: '"@bot y" -> có task mới, có link',
      passed,
      reply,
      detail: `Số task: ${beforeTasks} -> ${afterTasks}, task mới ID: ${newestTask?.id ?? "không có"}, pending: ${adminPending ? "còn" : "đã xóa"}`,
    });
  }

  // Kịch bản d) "y" lần nữa -> không có việc đang chờ
  {
    const beforeTasks = (await mockStore.listTasks()).length;
    const reply = await handleChatMessage(
      makeMessage(ADMIN_ZALO_ID, "msg-d", "y"),
      mockStore
    );
    const afterTasks = (await mockStore.listTasks()).length;

    const lowerReply = reply.toLowerCase();
    const passed =
      lowerReply.includes("không có việc nào đang chờ") &&
      afterTasks === beforeTasks;

    results.push({
      key: "d",
      name: '"y" lần nữa -> không có việc đang chờ',
      passed,
      reply,
      detail: `Số task: ${beforeTasks} -> ${afterTasks}`,
    });
  }

  // Kịch bản e) Giao việc rồi "n" -> số task không đổi
  {
    const beforeTasks = (await mockStore.listTasks()).length;
    const promptReply = await handleChatMessage(
      makeMessage(
        ADMIN_ZALO_ID,
        "msg-e1",
        "@bot Minh chuẩn bị biên bản họp, hạn 20h thứ Sáu"
      ),
      mockStore
    );
    const pendingBeforeCancel = await mockStore.getPending(ADMIN_ZALO_ID);

    const cancelReply = await handleChatMessage(
      makeMessage(ADMIN_ZALO_ID, "msg-e2", "n"),
      mockStore
    );
    const afterTasks = (await mockStore.listTasks()).length;
    const pendingAfterCancel = await mockStore.getPending(ADMIN_ZALO_ID);

    const passed =
      pendingBeforeCancel !== null &&
      promptReply.toLowerCase().includes("y") &&
      cancelReply.toLowerCase().includes("đã hủy") &&
      pendingAfterCancel === null &&
      afterTasks === beforeTasks;

    results.push({
      key: "e",
      name: 'Giao việc rồi "n" -> số task không đổi',
      passed,
      reply: `B1: "${promptReply}" | B2: "${cancelReply}"`,
      detail: `Số task: ${beforeTasks} -> ${afterTasks}, pending sau hủy: ${pendingAfterCancel ? "còn" : "đã xóa"}`,
    });
  }

  await testAssigneeSelection();

  for (const result of results) {
    printResult(result);
  }

  const passedCount = results.filter((item) => item.passed).length;
  console.log("");
  console.log(`Tổng kết: ${passedCount}/${results.length} PASS`);

  if (passedCount !== results.length) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    "Lỗi khi chạy test hội thoại:",
    error instanceof Error ? error.message : String(error)
  );
  process.exitCode = 1;
});
