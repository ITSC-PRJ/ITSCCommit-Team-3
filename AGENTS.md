# AGENTS.md — Hướng dẫn cho AI Coding Assistant

File này định nghĩa ngữ cảnh, kiến trúc và quy tắc bắt buộc cho AI agent khi vibe code trong repo của đội (cuộc thi **ITSC Commit**).

## 1. Ngữ cảnh & Tech Stack cố định
- **Sản phẩm:** **CrowFlow** — web + bot Zalo giao việc và theo dõi việc cho CLB ITSC.
  Đọc [Tài liệu 1: Tổng quy trình](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md) trước khi code;
  mỗi người đọc thêm Tài liệu 2 của mình trong `docs/`.
- **Framework:** Next.js 15 (App Router, thư mục `src/app/`), TypeScript (`strict: true`), Node 22+.
- **UI:** Tailwind CSS 3.4 + `shadcn/ui` (`src/components/ui/`, dùng `cn()` từ `@/lib/utils`) + icon `lucide-react`.
- **Lưu trữ:** **Google Sheets, KHÔNG dùng Supabase hay database.**
  - Mọi đọc/ghi đi qua interface `Store` và `getStore()` (`src/lib/store.ts`):
    `USE_MOCK=true` → `mockStore`, `USE_MOCK=false` → `sheetStore` (Kiên cài đặt bằng `google-spreadsheet` + `google-auth-library`).
  - 3 tab, tên cột cố định theo Tài liệu 1 mục d5: `Users`, `Tasks`, `Pending`.
  - Email và nhắc hạn do `apps-script/Code.gs` (Kiên) xử lý.
- **Xác thực & bot:** `bcryptjs` (băm mật khẩu), `jose` (phiên cookie), Zalo Bot API, Gemini API.
- **Hosting:** Vercel (gói miễn phí).

## 2. Quy tắc bắt buộc (Không được vi phạm)
1. **Giữ phạm vi theo 1 Issue + 1 vùng sở hữu:** Chỉ sửa file liên quan trực tiếp đến Issue và nằm trong vùng của mình (xem bảng mục 4). Không refactor phần đồng đội khi chưa thống nhất. `src/contracts/`, `src/mocks/`, `src/lib/store.ts`, `package.json`, `.env.example` do **Dũng giữ và KHÓA** sau ngày 1; đổi phải báo cả nhóm.
2. **Bảo mật Secret & Google Sheet:**
   - **Tuyệt đối không** commit `.env.local`, file JSON khóa service account, `GOOGLE_PRIVATE_KEY`, `SESSION_SECRET`, `ZALO_BOT_TOKEN`, `ZALO_WEBHOOK_SECRET`, `GEMINI_API_KEY` lên git; không dán khóa thật vào chat AI.
   - Chia sẻ Sheet **Bị hạn chế**, chỉ cho Gmail Admin và email service account quyền Người chỉnh sửa (Tài liệu 1 mục d5).
   - `passwordHash` **KHÔNG BAO GIỜ** trả về trình duyệt; chỉ trả kiểu `User`.
   - Không hardcode secret; giữ app không crash nếu `.env.local` chưa cấu hình (mặc định chạy chế độ mock).
3. **Không tự ý mở rộng ngoài đề:** Không tự thêm hệ thống Auth phức tạp hoặc dịch vụ trả phí nếu `docs/design.md` và mentor chưa duyệt.
4. **Quy ước Next.js App Router:**
   - Mặc định ưu tiên Server Components; chỉ thêm `"use client"` khi component cần state, event handler hoặc browser API.
   - Dùng path alias `@/*` (trỏ tới `./src/*`), không dùng đường dẫn tương đối `../../../` dài dòng.
   - Không tự cài thêm UI library khác (MUI, AntD...) khi đã dùng `shadcn/ui`.
5. **Quy ước Git:** Không push thẳng `main`; mọi thay đổi đi qua PR có review chéo (≥ 2 PR hợp lệ/người). Nhánh làm việc theo tên người (`dung`, `huy`, `duyen`, `kien`), nhánh PR: `feature/<ten>` hoặc `fix/<ten>`. Commit: `feat:`, `fix:`, `docs:`, `test:`, `chore:`. PR ghi `Closes #...`, đề xuất **Squash and merge**. Chi tiết: `CONTRIBUTING.md` và [Tài liệu 1 mục h](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md).

## 3. Quy trình AI phải làm khi nhận 1 nhiệm vụ
1. **Đọc ngữ cảnh trước khi code:** Đọc [Tài liệu 1](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md), `docs/design.md`, Tài liệu 2 của thành viên đó, `src/contracts/types.ts` (hợp đồng, **không đổi**) và `src/mocks/` (dữ liệu giả).
2. **Đọc Skill tương ứng** trong `.agent/skills/`:
   - Làm tính năng / sửa lỗi → `.agent/skills/issue-to-pr/SKILL.md`.
   - Review PR đồng đội → `.agent/skills/vibe-code-review/SKILL.md`.
   - Chuẩn bị demo / deploy Vercel → `.agent/skills/demo-readiness/SKILL.md`.
3. **Kiểm tra đủ 3 trạng thái UI:** Thành công (Happy path), Lỗi / nhập thiếu (Validation & Error state), Trống / Mobile (Empty state & Responsive 375px).
4. **Chạy lệnh xác nhận trước khi kết thúc:**
   - `npm run typecheck`
   - `npm run lint`
   - `npm test`
   - `npm run build`
   - Với test riêng của từng vùng: `npx tsx <file.test.ts>` (ví dụ `npx tsx src/app/api/tasks/permissions.test.ts`).
   - CI GitHub Actions (`.github/workflows/ci.yml`) chạy đủ 4 lệnh trên mỗi PR; phải xanh khi chưa có `.env.local`.
5. **Tóm tắt cho tác giả để mở PR:** Liệt kê file đã sửa, kết quả lệnh kiểm tra và giải thích ngắn gọn 3 ý: *Dữ liệu vào ở đâu? Đoạn nào xử lý (Client / Server / Store)? Khi lỗi thì người dùng thấy gì?*

## 4. Bản đồ vùng làm việc (ai đọc file nào, sửa file nào)

| Thành viên | Tài liệu hướng dẫn | Vùng được sửa | File tạm ngày 1 cần thay |
|---|---|---|---|
| **Dũng** (Backend, bot Zalo, khung) | `docs/CrowFlow-TaiLieu2-Dung.md` | `src/app/api/tasks/**`, `src/app/api/zalo/**`, `src/lib/zalo/**`; giữ khóa `src/contracts/`, `src/mocks/`, `src/lib/store.ts`, `package.json`, `.env.example` | `src/lib/store.ts` (giữ), các file tạm của Duyên/Kiên |
| **Huy** (Giao diện web) | `docs/CrowFlow-TaiLieu2-Huy.md` | `src/app/(web)/**`, `src/components/**`, `src/app/layout.tsx`, `src/app/globals.css` | `src/app/(web)/page.tsx` (Prompt 3) |
| **Duyên** (Gemini, luồng y/n) | `docs/CrowFlow-TaiLieu2-Duyen.md` | `src/lib/ai/**`, `src/lib/chat/**` | `src/lib/ai/extractTask.ts`, `src/lib/chat/handleChatMessage.ts` |
| **Kiên** (Google Sheet, auth, Apps Script) | [Tài liệu 1](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md) (d5, e2, g4, i) + checklist review trong `docs/CrowFlow-TaiLieu2-Duyen.md` §7 | `src/lib/sheets/**`, `src/lib/auth/**`, `src/app/api/auth/**`, `apps-script/**` | `src/lib/sheets/sheetStore.ts`, `src/lib/auth/session.ts` |

**Quy tắc vàng:** Chỉ sửa trong vùng của mình; cần sửa vùng người khác thì nhắn người đó. Không đổi tên hàm/kiểu trong `src/contracts/types.ts`, không cài thư viện ngoài `package.json`, không đổi cấu trúc 3 tab của Sheet.
