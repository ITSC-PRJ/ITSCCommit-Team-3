import type { IncomingMessage, Store, User } from "@/contracts/types";
import { extractTask } from "@/lib/ai/extractTask";
import {
  parseZaloLinkCommand,
  verifyZaloLinkToken,
} from "@/lib/zalo/linkToken";

const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";

const MISSING_FIELD_LABELS: Record<"title" | "assignee" | "deadline", string> = {
  title: "nội dung công việc",
  assignee: "người nhận việc",
  deadline: "hạn hoàn thành hợp lệ",
};

function normalizeDisplayName(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

function getLastWord(text: string): string {
  const tokens = text
    .normalize("NFC")
    .trim()
    .split(/\s+/)
    .map((token) =>
      token.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, "").toLowerCase()
    )
    .filter((token) => token.length > 0);

  return tokens.length > 0 ? tokens[tokens.length - 1] : "";
}

function formatIsoHoChiMinh(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VIETNAM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "00";

  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}+07:00`;
}

function formatDeadlineVietnam(deadlineIso: string): string {
  const timestamp = Date.parse(deadlineIso);
  if (Number.isNaN(timestamp)) {
    return deadlineIso;
  }

  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));

  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("hour")}:${get("minute")} ${get("day")}/${get("month")}/${get("year")}`;
}

function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
}

function buildTaskLink(taskId: number): string {
  return `${getAppBaseUrl()}/tasks/${taskId}`;
}

function buildWebFallbackMessage(prefix: string): string {
  const baseUrl = getAppBaseUrl();
  if (baseUrl) {
    return `${prefix} Bạn vui lòng tạo việc trên web tại ${baseUrl}/tasks/new nhé.`;
  }
  return `${prefix} Bạn vui lòng tạo việc trên web nhé.`;
}

function findSendersByZaloId(users: User[], senderZaloId: string): User[] {
  if (!senderZaloId) return [];
  return users.filter((user) => user.zaloId.trim() === senderZaloId);
}

/**
 * Xử lý lệnh `link <mã>` (Cách 3 — docs/CrowFlow-ZaloId-Setup.md).
 * Trả null nếu tin nhắn KHÔNG phải lệnh link để đi tiếp luồng giao việc.
 * Chỉ ghi zalo_id, không đổi role, không đụng Pending, không gọi AI.
 */
async function handleZaloLinkCommand(
  msg: IncomingMessage,
  senderZaloId: string,
  users: User[],
  store: Store
): Promise<string | null> {
  const linkArg = parseZaloLinkCommand(msg.text);
  if (linkArg === null) return null;
  if (linkArg === "") {
    return "Bạn chưa nhập mã liên kết. Cú pháp: link <mã>. Hãy lấy mã ở trang Cài đặt trên web và gửi trong chat riêng với bot nhé.";
  }

  const verified = verifyZaloLinkToken(linkArg);
  if (!verified.ok) {
    if (verified.reason === "NOT_CONFIGURED") {
      return "Tính năng liên kết Zalo chưa được cấu hình đầy đủ trên hệ thống, bạn vui lòng báo admin.";
    }
    if (verified.reason === "EXPIRED") {
      return "Mã liên kết đã hết hạn. Bạn hãy bấm tạo mã mới trên web rồi gửi lại nhé.";
    }
    return "Mã liên kết không hợp lệ. Bạn hãy kiểm tra lại và sao chép đầy đủ mã từ web rồi gửi lại nhé.";
  }

  const targetUser = users.find((user) => user.id === verified.userId);
  if (!targetUser) {
    return "Không tìm thấy tài khoản nhận liên kết trong danh sách thành viên.";
  }

  const ownedByOther = users.some(
    (user) =>
      user.id !== targetUser.id &&
      user.zaloId.trim() !== "" &&
      user.zaloId.trim() === senderZaloId
  );
  if (ownedByOther) {
    return "Zalo này đang được liên kết với một tài khoản CrowFlow khác. Bạn hãy hủy liên kết ở tài khoản cũ trước rồi thử lại.";
  }

  const currentZaloId = targetUser.zaloId.trim();
  if (currentZaloId === senderZaloId) {
    return `Zalo của bạn đã được liên kết với tài khoản ${targetUser.displayName} (${targetUser.username}, quyền: ${targetUser.role}).`;
  }
  if (currentZaloId !== "") {
    return `Tài khoản ${targetUser.username} đang liên kết với một Zalo ID khác. Hãy bấm "Hủy liên kết Zalo" trên web rồi lấy mã mới để đổi Zalo.`;
  }

  const saved = await store.setUserZaloId(targetUser.id, senderZaloId);
  if (!saved) {
    return "Không thể hoàn tất liên kết lúc này. Bạn vui lòng thử lại hoặc hủy liên kết trên web trước nhé.";
  }

  if (saved.role === "admin") {
    return `Đã liên kết Zalo với ${saved.displayName} (${saved.username}), quyền: admin. Bạn có thể giao việc qua bot và trả lời y hoặc n để xác nhận.`;
  }
  return `Đã liên kết Zalo với ${saved.displayName} (${saved.username}), quyền: member. Bot đã nhận diện được bạn; hiện tính năng giao việc qua bot chỉ dành cho admin.`;
}

export async function handleChatMessage(
  msg: IncomingMessage,
  store: Store
): Promise<string> {
  try {
    const senderZaloId = msg.senderZaloId.trim();
    if (!senderZaloId) {
      return "Không xác định được người gửi. Bạn vui lòng thử lại nhé.";
    }
    const users = await store.listUsers();

    // Bước 0: Lệnh liên kết Zalo (không cần quyền admin, không đụng Pending)
    const linkReply = await handleZaloLinkCommand(msg, senderZaloId, users, store);
    if (linkReply !== null) return linkReply;

    // Bước 1: Nhận diện người gửi theo zalo_id; phân biệt lạ / member / admin
    const senders = findSendersByZaloId(users, senderZaloId);
    if (senders.length > 1) {
      return "Zalo ID này đang được gán trùng cho nhiều tài khoản trong danh sách, vui lòng nhờ admin kiểm tra lại cột zalo_id trên Sheet.";
    }

    const sender = senders[0];
    if (!sender) {
      return `Bạn chưa được cấp quyền giao việc. ID Zalo của bạn: ${senderZaloId}. Nếu đã có tài khoản CrowFlow, hãy đăng nhập web và lấy mã liên kết rồi nhắn riêng cho bot "link <mã>" nhé.`;
    }
    if (sender.role === "member") {
      return `Chào ${sender.displayName} (${sender.username}), Zalo của bạn đã liên kết với tài khoản member này. Bạn chưa được cấp quyền giao việc qua bot vì tính năng này chỉ dành cho admin.`;
    }

    const lastWord = getLastWord(msg.text);
    const pending = await store.getPending(senderZaloId);

    // Bước 2: Có bản chờ và từ cuối là "y"
    if (pending && lastWord === "y") {
      const deadlineMs = Date.parse(pending.draft.deadline);
      if (Number.isNaN(deadlineMs) || deadlineMs <= Date.now()) {
        await store.clearPending(senderZaloId);
        return "Hạn hoàn thành của việc đang chờ đã qua. Đã xóa bản chờ, bạn vui lòng nhắn giao việc lại nhé.";
      }

      const createdTask = await store.createTask(pending.draft);
      await store.clearPending(senderZaloId);
      return `Đã tạo việc "${createdTask.title}". Xem tại: ${buildTaskLink(createdTask.id)}`;
    }

    // Bước 3: Có bản chờ và từ cuối là "n"
    if (pending && lastWord === "n") {
      await store.clearPending(senderZaloId);
      return "Đã hủy";
    }

    // Bước 4: Không có bản chờ mà nhắn "y" hoặc "n"
    if (!pending && (lastWord === "y" || lastWord === "n")) {
      return "Không có việc nào đang chờ";
    }

    // Bước 5: Còn lại -> gọi AI tách thông tin giao việc
    // Pending thuộc người gửi, có thể đến từ cuộc trò chuyện khác.
    function withPendingWarning(message: string): string {
      if (!pending) return message;
      const detail = pending.chatId === msg.chatId
        ? ` ("${pending.draft.title}", hạn ${formatDeadlineVietnam(pending.draft.deadline)})`
        : " ở cuộc trò chuyện khác";
      return `${message}\nLưu ý: bạn còn một việc cũ đang chờ xác nhận${detail}. Gõ y sẽ tạo việc cũ, gõ n để hủy.`;
    }

    if (!msg.text.trim()) {
      return withPendingWarning("Tin nhắn còn thiếu thông tin: nội dung công việc, người nhận việc, hạn hoàn thành hợp lệ. Bạn vui lòng nhắn lại đầy đủ nhé.");
    }

    const nowIso = formatIsoHoChiMinh(new Date());
    const extracted = await extractTask(msg.text, nowIso);

    // Bước 6: Xử lý khi AI lỗi hoặc thiếu thông tin
    if (!extracted.ok) {
      if (extracted.reason === "ai_error") {
        return withPendingWarning(buildWebFallbackMessage("Xin lỗi, hệ thống AI đang gặp sự cố."));
      }

      const missingText = extracted.missing
        .map((field) => MISSING_FIELD_LABELS[field])
        .join(", ");

      return withPendingWarning(`Tin nhắn còn thiếu thông tin: ${missingText}. Bạn vui lòng nhắn lại đầy đủ nhé.`);
    }

    // Bước 7 (A0): ưu tiên username chính xác, sau đó mới xét tên hiển thị.
    const name = extracted.draft.assigneeName;
    const target = normalizeDisplayName(name).replace(/^@/, "").trim();
    if (!target) return withPendingWarning("Bạn vui lòng nhắn lại đầy đủ tên người nhận việc nhé.");

    const accounts = users.filter((user) => normalizeDisplayName(user.username) === target);
    if (accounts.length > 1) {
      return withPendingWarning(`Username "${target}" bị trùng trong danh sách. Chưa lưu việc. Hãy kiểm tra lại tab Users.`);
    }
    const matchedUsers = accounts.length === 1
      ? accounts
      : users.filter((user) => normalizeDisplayName(user.displayName) === target);

    if (matchedUsers.length === 0) {
      return withPendingWarning(`Không tìm thấy thành viên "${name}". Chưa lưu việc, bạn vui lòng kiểm tra lại tên và nhắn lại nhé.`);
    }

    if (matchedUsers.length > 1) {
      const candidates = matchedUsers.map(
        (user, i) => `${i + 1}. ${user.displayName} — username: ${user.username}`
      );
      return withPendingWarning([
        `Có nhiều thành viên trùng tên "${name}". Chưa lưu việc. Các ứng viên:`,
        ...candidates,
        "Hãy nhắn lại cả câu giao việc, thay tên bằng @username của người bạn chọn.",
      ].join("\n"));
    }

    const assignee = matchedUsers[0];

    // Bước 8: Lưu bản chờ và hỏi xác nhận y/n
    await store.setPending({
      senderZaloId,
      chatId: msg.chatId,
      messageId: msg.messageId,
      draft: {
        title: extracted.draft.title,
        assignee: assignee.username,
        deadline: extracted.draft.deadline,
        createdBy: sender.username,
      },
    });

    const formattedDeadline = formatDeadlineVietnam(extracted.draft.deadline);
    return `Giao "${extracted.draft.title}" cho ${assignee.displayName} (@${assignee.username}), hạn ${formattedDeadline}. Trả lời y hoặc n.`;
  } catch {
    return buildWebFallbackMessage("Xin lỗi, đã có lỗi xảy ra khi xử lý tin nhắn.");
  }
}
