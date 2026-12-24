/** File tạm ngày 1 (Tài liệu 1, mục f). Kiên sẽ thay bằng phiên đăng nhập thật (cookie + jose). */
import type { User } from "@/contracts/types";

export async function getCurrentUser(request: Request): Promise<User | null> {
  void request;
  if (process.env.USE_MOCK !== "true") return null;
  return { id: 1, username: "dung", email: "dung@example.com",
    displayName: "Dũng", role: "admin", zaloId: "zalo-admin" };
}
