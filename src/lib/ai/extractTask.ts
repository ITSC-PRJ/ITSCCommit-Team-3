/** File tạm ngày 1 (Tài liệu 1, mục f). Duyên sẽ thay bằng lời gọi Gemini. */
import type { ExtractResult } from "@/contracts/types";

export async function extractTask(text: string, nowIso: string): Promise<ExtractResult> {
  void text;
  void nowIso;
  return { ok: true, draft: { title: "Làm slide", assigneeName: "Minh",
    deadline: "2027-01-08T20:00:00+07:00" } };
}
