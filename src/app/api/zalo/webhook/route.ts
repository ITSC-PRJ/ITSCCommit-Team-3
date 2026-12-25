import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { handleChatMessage } from "@/lib/chat/handleChatMessage";
import { sendZaloMessage } from "@/lib/zalo/sendMessage";
import type { IncomingMessage } from "@/contracts/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidSecret(headerSecret: string, secret: string): boolean {
  const a = Buffer.from(headerSecret, "utf8");
  const b = Buffer.from(secret, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.ZALO_WEBHOOK_SECRET ?? "";
  const headerSecret = request.headers.get("x-bot-api-secret-token") ?? "";

  if (!secret || !isValidSecret(headerSecret, secret)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Webhook secret không hợp lệ." } },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    console.error("[ZALO WEBHOOK] Body không phải JSON hợp lệ", error);
    return NextResponse.json({ message: "Success" }, { status: 200 });
  }

  const update = isRecord(body) && body.result != null ? body.result : body;
  // Chỉ ghi metadata để tránh lưu nội dung tin nhắn và dữ liệu cá nhân vào log.
  const meta = isRecord(update)
    ? {
        event_name: update.event_name,
        message_id: isRecord(update.message) ? update.message.message_id : undefined,
        chat_id:
          isRecord(update.message) && isRecord(update.message.chat)
            ? update.message.chat.id
            : undefined,
        text_length:
          isRecord(update.message) && typeof update.message.text === "string"
            ? update.message.text.length
            : undefined,
      }
    : null;
  console.log("[ZALO WEBHOOK] update:", meta);

  try {
    if (!isRecord(update)) {
      return NextResponse.json({ message: "Success" }, { status: 200 });
    }

    const eventName = update.event_name;
    const message = update.message;

    if (eventName !== "message.text.received" || !isRecord(message)) {
      return NextResponse.json({ message: "Success" }, { status: 200 });
    }

    const text = message.text;
    const from = message.from;
    const chat = message.chat;
    const messageId = message.message_id;

    if (typeof text !== "string" || !isRecord(from) || !isRecord(chat)) {
      return NextResponse.json({ message: "Success" }, { status: 200 });
    }

    if (from.is_bot === true) {
      return NextResponse.json({ message: "Success" }, { status: 200 });
    }

    const senderZaloId = from.id;
    const chatId = chat.id;

    if (
      typeof senderZaloId !== "string" ||
      typeof chatId !== "string" ||
      typeof messageId !== "string"
    ) {
      return NextResponse.json({ message: "Success" }, { status: 200 });
    }

    const msg: IncomingMessage = {
      senderZaloId,
      chatId,
      messageId,
      text,
    };

    const reply = await handleChatMessage(msg, getStore());
    await sendZaloMessage(chatId, reply);
  } catch (error) {
    console.error("[ZALO WEBHOOK] Lỗi xử lý tin nhắn", error);
  }

  return NextResponse.json({ message: "Success" }, { status: 200 });
}
