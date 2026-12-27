import type { IncomingMessage } from "@/contracts/types";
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
