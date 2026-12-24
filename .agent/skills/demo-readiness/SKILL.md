---
name: demo-readiness
description: Checklist kiểm thử toàn diện, fresh-clone test trên Windows, kiểm tra deploy Vercel + Google Sheets và chuẩn bị Slide/Video cho WS3 và ngày Demo.
---

# Skill: Demo Readiness (Next.js + Google Sheets + Vercel)

Dùng skill này ở tuần cuối / WS3 trước khi nộp sản phẩm cho BTC.

## 1. Kiểm tra chạy lại từ bản clone mới (Fresh Clone Test)
Nhờ một thành viên làm đúng theo `README.md` trong một thư mục mới hoàn toàn:
1. `git clone` repo đội về máy.
2. `npm install`, copy `.env.example` thành `.env.local` và điền các biến theo Tài liệu 1 mục d7 (bắt đầu `USE_MOCK=true`, `NEXT_PUBLIC_UI_MOCK=true`).
3. Chạy `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` và `npm run dev`.
4. Chạy thử toàn bộ **luồng chính** và **1 trường hợp lỗi/trống** bằng dữ liệu mẫu an toàn.

## 2. Kiểm tra bản deploy Vercel & Google Sheets
- [ ] Vercel đã cấu hình đủ mọi biến trong `.env.example` (`GOOGLE_SHEET_ID`, service account, `SESSION_SECRET`, `ZALO_*`, `GEMINI_*`, `NEXT_PUBLIC_APP_URL`); `USE_MOCK=false` khi ghép xong.
- [ ] Sheet chia sẻ **Bị hạn chế**, chỉ Gmail Admin + email service account có quyền Người chỉnh sửa (Tài liệu 1 mục d5).
- [ ] Bản deploy trên link Vercel chạy mượt luồng chính (không lỗi 500, không lỗi Sheet 403 / sai định dạng `GOOGLE_PRIVATE_KEY`).
- [ ] Mở link Vercel ở cửa sổ ẩn danh để chắc chắn người chấm/BTC truy cập được bình thường.

## 3. Kiểm tra điều kiện hợp lệ & Hồ sơ bàn giao
- [ ] Nhánh `main` chạy ổn định, mọi PR đã merge qua review chéo, CI xanh.
- [ ] `docs/team-progress.md` và tab Pull Requests: **mỗi thành viên (4/4) có ≥ 2 PR hợp lệ đã merge vào `main`**.
- [ ] `README.md` cập nhật đủ tên sản phẩm, link Vercel, bảng 4 thành viên + GitHub cá nhân.
- [ ] Đã chạy đủ mốc **M1 → M2 → M3** theo Tài liệu 1 mục i (đăng ký + Sheet, bot y/n + duyệt task, email + nhắc hạn).
- [ ] **Slide (tối đa 10 trang)** + phân vai 4 người trình bày trong **10 phút**.
- [ ] **Video demo dự phòng (tối đa 2 phút)** quay đủ luồng chính, rõ hình/tiếng, có bản tải local dự phòng.
