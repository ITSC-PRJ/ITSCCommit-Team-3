import { mockTasks, mockUsers } from "@/mocks/data";

/**
 * Trang khởi đầu tại "/" (Tài liệu 1, mục c).
 * HUY tiếp quản file này theo Tài liệu 2-Huy, Prompt 3 (danh sách task).
 * Khi NEXT_PUBLIC_UI_MOCK !== "false": dùng thẳng mockTasks / mockUsers, không gọi mạng.
 */
export default function HomePage() {
  const uiMock = process.env.NEXT_PUBLIC_UI_MOCK !== "false";
  const displayNameByUsername = new Map(mockUsers.map((u) => [u.username, u.displayName]));

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-12">
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          CrowFlow · ITSC Commit
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Danh sách việc</h1>
        <p className="text-sm text-muted-foreground">
          Chế độ giao diện: {uiMock ? "dữ liệu giả (NEXT_PUBLIC_UI_MOCK)" : "dữ liệu thật"}.
          {" "}Dữ liệu được lưu ở Google Sheets, không dùng database.
        </p>
      </div>

      {mockTasks.length === 0 ? (
        <div className="rounded-lg border bg-card p-5 text-sm text-muted-foreground">
          Chưa có việc nào. Admin có thể tạo việc trên web hoặc nhắn bot Zalo.
        </div>
      ) : (
        <ul className="space-y-3">
          {mockTasks.map((task) => (
            <li key={task.id} className="rounded-lg border bg-card p-5 text-card-foreground shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{task.title}</h2>
                <span className="rounded border px-2 py-0.5 text-xs">{task.status}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Người nhận: {displayNameByUsername.get(task.assignee) ?? task.assignee} · Hạn: {task.deadline}
              </p>
            </li>
          ))}
        </ul>
      )}

      <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Trang khởi đầu cho đội</p>
        <p className="mt-1">
          Huy thay trang này bằng danh sách task thật theo <code>docs/CrowFlow-TaiLieu2-Huy.md</code> (Prompt 3),
          dùng kiểu từ <code>@/contracts/types</code> và mock từ <code>@/mocks/data</code>.
        </p>
      </div>
    </main>
  );
}
