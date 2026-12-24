/** File tạm ngày 1 (Tài liệu 1, mục f). Duyên sẽ thay bằng luồng hỏi y/n đúng 8 bước. */
import type { IncomingMessage, Store } from "@/contracts/types";

export async function handleChatMessage(msg: IncomingMessage, store: Store): Promise<string> {
  void store;
  return "Bot đã nhận: " + msg.text;
}
