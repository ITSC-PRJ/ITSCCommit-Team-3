---
name: vibe-code-review
description: Quy trình giúp reviewer (và AI) đọc git diff cho PR CrowFlow Next.js + Google Sheets, kiểm tra vùng sở hữu, bảo mật secret/env, khớp contract, TypeScript, 3 trạng thái UI và xác nhận tác giả hiểu code.
---

# Skill: Vibe Code Review (Next.js + Google Sheets)

Dùng skill này khi bạn được tag làm Reviewer cho một PR của đồng đội (không approve chỉ để đủ thủ tục).
Cặp review khuyến nghị: Dũng ↔ Huy, Duyên ↔ Kiên; luân phiên để mọi người thực hành, vẫn phải là đồng đội khác approve.

## Bước 1: Đối chiếu Issue & CI
1. Kiểm tra PR có `Closes #...`, bảng kết quả test và CI GitHub Actions (`lint`, `typecheck`, `test`, `build`) đã xanh chưa.
2. Đọc `git diff` xem thay đổi có bám sát tiêu chí nghiệm thu của Issue không.

## Bước 2: Kiểm tra an toàn Next.js, Secret & Contract
- [ ] **Đúng vùng sở hữu:** PR chỉ chạm file của tác giả (xem `AGENTS.md` mục 4); không đụng `src/contracts/`, `src/mocks/`, `src/lib/store.ts`, `package.json`, `.env.example` của Dũng khi chưa có đồng thuận.
- [ ] **Không lộ secret:** Không có `.env.local`, file JSON service account, `GOOGLE_PRIVATE_KEY`, `SESSION_SECRET`, `ZALO_BOT_TOKEN`, `ZALO_WEBHOOK_SECRET`, `GEMINI_API_KEY`; không trả `passwordHash` ra client.
- [ ] **Đúng ranh hệ thống:** Không dùng Supabase/database; đọc/ghi qua `getStore()` / `Store`; tên hàm & kiểu khớp `src/contracts/types.ts`.
- [ ] **Khớp `docs/design.md` + Tài liệu 1:** Tên route (`/tasks/[id]` giữ nguyên), 4 trạng thái task đúng nguyên văn, tên tab/cột Sheet đúng mục d5, mã lỗi đúng mục d3.
- [ ] **UI & Edge cases:** Đã xử lý empty state, validation lỗi nhập liệu, loading state và không vỡ giao diện mobile (~375px).

## Bước 3: Chạy thử & Đặt câu hỏi kiểm tra hiểu code
1. Thử luồng chính và 1 trường hợp lỗi theo mô tả của PR (với `USE_MOCK=true` nếu chưa có khóa Sheet).
2. Nếu tác giả dùng AI viết nhiều, hỏi 3 câu trong comment PR (theo `team-playbook.md`):
   - *Dữ liệu vào ở đâu?*
   - *Đoạn nào xử lý chính?*
   - *Khi người dùng nhập sai hoặc Google Sheet/API trả lỗi thì màn hình hiện gì?*
3. Chỉ bấm **Approve** khi mọi tiêu chí đều đạt và đã xử lý góp ý.
