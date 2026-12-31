export async function sendZaloMessage(chatId: string, text: string): Promise<void> {
  const token = process.env.ZALO_BOT_TOKEN?.trim() ?? "";
  const safeText = text.slice(0, 2000);

  if (!token) {
    // Chỉ log metadata, không log nội dung tin (có thể chứa Zalo ID, tên task, link riêng tư).
    console.log("[ZALO giả]", chatId, `(${safeText.length} ký tự)`);
    return;
  }

  try {
    const res = await fetch(`https://bot-api.zaloplatforms.com/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: safeText }),
      signal: AbortSignal.timeout(10_000),
    });

    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      // Bỏ qua lỗi parse JSON; vẫn kiểm tra HTTP status bên dưới.
    }

    const payloadRecord =
      typeof payload === "object" && payload !== null
        ? (payload as Record<string, unknown>)
        : null;
    const apiOk = payloadRecord?.ok;

    if (!res.ok || apiOk === false) {
      console.error("[ZALO] Gửi tin thất bại", {
        chatId,
        status: res.status,
        ok: apiOk,
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[ZALO] Lỗi mạng khi gửi tin", { chatId, message });
  }
}
