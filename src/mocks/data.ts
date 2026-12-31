import type { Task, UserWithSecret } from "@/contracts/types";

/**
 * Dữ liệu giả (Tài liệu 1, mục f). Dũng giữ và KHÓA sau ngày 1.
 * passwordHash là bcrypt của mật khẩu DEMO "itsc2026" (chỉ dùng khi USE_MOCK=true;
 * KHÔNG dùng cho tài khoản thật / production). Cần đổi phải báo cả nhóm.
 */
const DEMO_PASSWORD_HASH = "$2b$10$YBPxl9Wx2ZpnBE4s7qxZFusKpZyj9TL1Pq19k.pKZLRThBfXzEAXK";

export const mockUsers: UserWithSecret[] = [
  { id: 1, username: "dung", email: "dung@example.com", displayName: "Dũng",
    role: "admin", zaloId: "zalo-admin", passwordHash: DEMO_PASSWORD_HASH },
  { id: 2, username: "minh", email: "minh@example.com", displayName: "Minh",
    role: "member", zaloId: "", passwordHash: DEMO_PASSWORD_HASH },
];

export const mockTasks: Task[] = [
  { id: 1, title: "Làm slide khai mạc", assignee: "minh",
    deadline: "2027-01-08T20:00:00+07:00", status: "Đã giao",
    progressNote: "", submissionUrl: "", createdBy: "dung",
    createdAt: "2027-01-04T08:00:00+07:00" },
  { id: 2, title: "Đặt phòng họp", assignee: "minh",
    deadline: "2027-01-06T17:00:00+07:00", status: "Chờ kiểm tra",
    progressNote: "Đã đặt", submissionUrl: "https://example.com/phong",
    createdBy: "dung", createdAt: "2027-01-04T08:00:00+07:00" },
];
