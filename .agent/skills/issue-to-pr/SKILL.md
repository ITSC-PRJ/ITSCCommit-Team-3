---
name: issue-to-pr
description: Quy trình chuẩn để thành viên và AI thực hiện một Issue CrowFlow (Next.js 15 + Google Sheets) từ lúc nhận việc, vibe code trong vùng sở hữu, chạy typecheck/lint/test/build đến khi mở PR.
---

# Skill: Issue to PR (Next.js + Google Sheets)

Dùng skill này mỗi khi bắt đầu một Issue tính năng (`feature/...`) hoặc sửa lỗi (`fix/...`).

## Bước 1: Đọc ngữ cảnh & kiểm tra nhánh
1. Đọc kỹ **tiêu chí nghiệm thu** trong Issue đang nhận.
2. Đọc [Tài liệu 1](../../docs/CrowFlow-TaiLieu1-TongQuyTrinh.md), `docs/design.md`, **Tài liệu 2 của mình**, `src/contracts/types.ts` (hợp đồng, **không đổi**), `src/mocks/` và `AGENTS.md` mục 4 (vùng sở hữu).
3. Đảm bảo đang ở nhánh riêng tạo từ `main` mới nhất:
   - Nhánh làm việc theo tên người (`dung`, `huy`, `duyen`, `kien`); nhánh PR: `feature/<ten-tinh-nang>` hoặc `fix/<ten-loi>`.
   - Không push thẳng `main`; commit dạng `feat:`, `fix:`, `docs:`, `test:`, `chore:`; PR có `Closes #...` và đề xuất Squash and merge (`CONTRIBUTING.md`).

## Bước 2: Vibe Code đúng phạm vi
1. Chỉ sửa file trong **vùng của mình** và cần thiết cho Issue. `src/contracts/types.ts`, `src/mocks/`, `src/lib/store.ts`, `package.json`, `.env.example` do Dũng giữ/khóa — muốn đổi phải thống nhất cả nhóm.
2. Dữ liệu luôn đi qua `getStore()` (`src/lib/store.ts`) theo interface `Store`: `USE_MOCK=true` → `mockStore`, `false` → `sheetStore` (3 tab `Users`/`Tasks`/`Pending`, tên cột theo Tài liệu 1 mục d5). **Không dùng Supabase hay database.**
3. Không hardcode secret/API key; không đưa `passwordHash`, `GOOGLE_PRIVATE_KEY`, `SESSION_SECRET`, `ZALO_*`, `GEMINI_API_KEY` vào code/diff; app vẫn chạy được khi chưa có `.env.local` (mặc định mock).
4. Nếu thêm component UI, ưu tiên `npx shadcn@latest add ...` thay vì tự viết lại từ đầu.

## Bước 3: Tự kiểm tra (Bắt buộc trước khi mở PR)
1. Kiểm tra trên trình duyệt (`npm run dev`) đủ 3 trạng thái:
   - [ ] **Thành công (Happy path):** Luồng của Issue chạy đúng, dữ liệu lưu/đọc đúng (mock hoặc Sheet).
   - [ ] **Dữ liệu sai / thiếu:** Bỏ trống hoặc nhập sai → không crash, hiện thông báo lỗi rõ ràng.
   - [ ] **Dữ liệu trống / Mobile:** Thu nhỏ trình duyệt (~375px) không cuộn ngang, empty state rõ ràng.
2. Chạy đủ 4 lệnh kiểm tra từ thư mục gốc (giống với CI GitHub Actions):
   ```powershell
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
3. Nếu Issue có test riêng (`permissions.test.ts`, `extractTask.test.ts`, `chat.test.ts`), chạy thêm `npx tsx <file.test.ts>` và ghi kết quả vào PR.

## Bước 4: Chuẩn bị nội dung mở PR
Cung cấp cho tác giả:
1. Tóm tắt thay đổi và `Closes #<số-issue>`; xác nhận `git status` chỉ có file trong vùng mình.
2. Kết quả chạy các lệnh trên + bảng kiểm tra thủ công để dán vào `.github/PULL_REQUEST_TEMPLATE.md`.
3. Giải thích ngắn gọn 3 câu hỏi cho tác giả:
   - **Dữ liệu vào ở đâu?**
   - **Đoạn nào xử lý (Client / Server / Store hoặc Sheet)?**
   - **Khi sai/lỗi thì người dùng thấy gì?**
