import type { IncomingMessage, Store, User } from "@/contracts/types";
import { extractTask } from "@/lib/ai/extractTask";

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

function findAdminSender(users: User[], senderZaloId: string): User | undefined {
  if (!senderZaloId) {
    return undefined;
  }

  return users.find(
    (user) => user.zaloId.trim() === senderZaloId && user.role === "admin"
  );
}

export async function handleChatMessage(
  msg: IncomingMessage,
  store: Store
): Promise<string> {
  try {
    const senderZaloId = msg.senderZaloId.trim();
    const users = await store.listUsers();

    // Bước 1: Kiểm tra người gửi có phải admin hay không
    const sender = findAdminSender(users, senderZaloId);
    if (!sender) {
      return `Bạn chưa được cấp quyền giao việc. ID Zalo của bạn: ${senderZaloId || "(không rõ)"}`;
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
    if (!msg.text.trim()) {
      return "Tin nhắn còn thiếu thông tin: nội dung công việc, người nhận việc, hạn hoàn thành hợp lệ. Bạn vui lòng nhắn lại đầy đủ nhé.";
    }

    const nowIso = formatIsoHoChiMinh(new Date());
    const extracted = await extractTask(msg.text, nowIso);

    // Bước 6: Xử lý khi AI lỗi hoặc thiếu thông tin
    if (!extracted.ok) {
      if (extracted.reason === "ai_error") {
        return buildWebFallbackMessage("Xin lỗi, hệ thống AI đang gặp sự cố.");
      }

      const missingText = extracted.missing
        .map((field) => MISSING_FIELD_LABELS[field])
        .join(", ");

      return `Tin nhắn còn thiếu thông tin: ${missingText}. Bạn vui lòng nhắn lại đầy đủ nhé.`;
    }

    // Bước 7: Tìm người nhận theo displayName (chuẩn hóa NFC, bỏ khoảng trắng thừa, không phân biệt hoa thường)
    const targetName = normalizeDisplayName(extracted.draft.assigneeName);
    const matchedUsers = users.filter(
      (user) => normalizeDisplayName(user.displayName) === targetName
    );

    if (matchedUsers.length === 0) {
      return `Không tìm thấy thành viên "${extracted.draft.assigneeName}". Chưa lưu việc, bạn vui lòng kiểm tra lại tên và nhắn lại nhé.`;
    }

    if (matchedUsers.length > 1) {
      return `Có nhiều thành viên trùng tên "${extracted.draft.assigneeName}". Chưa lưu việc, bạn vui lòng kiểm tra lại danh sách hoặc tạo việc trên web nhé.`;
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
    return `Giao "${extracted.draft.title}" cho ${assignee.displayName}, hạn ${formattedDeadline}. Trả lời y hoặc n.`;
  } catch {
    return buildWebFallbackMessage("Xin lỗi, đã có lỗi xảy ra khi xử lý tin nhắn.");
  }
}
