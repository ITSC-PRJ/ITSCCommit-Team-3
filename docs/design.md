# Design & Kiến Trúc Sản Phẩm (`docs/design.md`)

> **Mục đích:** Tóm tắt đề bài, route Next.js, cấu trúc lưu trữ Google Sheet và giao diện để cả 4 thành viên và AI thống nhất.
> **Đặc tả chi tiết (luật bắt buộc):** [Tài liệu 1: Tổng quy trình](CrowFlow-TaiLieu1-TongQuyTrinh.md) — mục **d1–d7** là hợp đồng, **e** là luồng, **f** là mock/stub, **i** là lịch & Definition of Done. Mỗi người đọc thêm Tài liệu 2 của mình.

---

## 1. Thống nhất bài toán & Luồng đầu tiên

| Hạng mục | Đội thống nhất |
|---|---|
| **Người dùng & vấn đề** | CLB ITSC giao việc và theo dõi tiến độ còn rời rạc. Admin (Core Team) giao việc qua bot Zalo hoặc form web; người nhận nộp link, Admin duyệt. |
| **Luồng làm trước (Core Flow)** | Admin nhắn `@bot ...` → Gemini tách `title/assignee/deadline` → hỏi `y/n` → `y` lưu vào Google Sheet → web hiển thị task → người nhận báo "Đang làm", nộp link sang "Chờ kiểm tra" → Admin duyệt "Hoàn thành". Xem Tài liệu 1 mục a, e1. |
| **Dữ liệu tối thiểu** | 3 tab Sheet: `Users`, `Tasks`, `Pending` (tên cột cố định ở Tài liệu 1 mục d5), đi qua interface `Store` (`src/contracts/types.ts`). |
| **Điều kiện để demo** | `USE_MOCK=true` chạy với `mockUsers`/`mockTasks`; ghép M1–M3 theo Tài liệu 1 mục i (đăng ký, giao việc qua bot y/n, nộp link + duyệt, email nhắc hạn). |

---

## 2. Tech Stack & Giới hạn phạm vi

- **Frontend:** Next.js 15 (App Router) + TypeScript (`strict`) + Tailwind CSS 3.4 + `shadcn/ui`
- **Lưu trữ / Backend:** **Google Sheets** qua `google-spreadsheet` + `google-auth-library` (service account), **KHÔNG dùng Supabase hay database**. Mọi đọc/ghi đi qua `getStore()` (`USE_MOCK=true` → `mockStore`, `false` → `sheetStore`).
- **Khác:** `bcryptjs` (mật khẩu), `jose` (cookie phiên), Zalo Bot API, Gemini API, Apps Script (email & nhắc hạn), `tsx` (chạy test riêng).
- **Deploy:** Vercel (Node 22).
- **Giới hạn phạm vi (Out of scope):** Không làm gán quyền trên web (đổi `role` trực tiếp trên Sheet), không thanh toán, không gửi email qua dịch vụ trả phí, MVP một việc mỗi tin nhắn.

---

## 3. Bản đồ Routes (`src/app/`)

| Route | Mục đích | Server / Client | Người phụ trách |
|---|---|---|---|
| `/` (`(web)/page.tsx`) | Danh sách task | Server + Client | Huy (thay file khởi đầu, Prompt 3) |
| `/login`, `/register` | Đăng nhập, đăng ký | Client | Huy |
| `/tasks/new`, `/tasks/[id]` | Tạo task, chi tiết/nộp link/duyệt | Client | Huy (**không đổi đường dẫn**, bot & email trỏ tới `/tasks/{id}`) |
| `POST /api/tasks`, `GET /api/tasks`, `/api/tasks/[id]` | API task + phân quyền | Route Handler | Dũng |
| `POST /api/zalo/webhook` | Nhận tin Zalo | Route Handler | Dũng |
| `/api/auth/*` | Đăng ký, đăng nhập, phiên, danh sách user | Route Handler | Kiên |

*(Route group `(web)` chỉ để gom nhóm, không xuất hiện trong URL.)*

---

## 4. Hợp đồng dữ liệu & Cấu trúc Google Sheet

**Hợp đồng duy nhất:** `src/contracts/types.ts` (Dũng giữ, KHÓA sau ngày 1) — `Role`, `TaskStatus`, `User`, `UserWithSecret`, `Task`, `NewTask`, `TaskPatch`, `Pending`, `Store`, `IncomingMessage`, `ExtractResult`, `ApiResponse`.
**Dữ liệu giả:** `src/mocks/data.ts`, `src/mocks/mockStore.ts`. **Chọn nguồn:** `src/lib/store.ts` (`getStore()`).
**Cột Sheet (dòng 1, tên đúng từng chữ, định dạng Văn bản thuần túy):** xem đầy đủ tại [Tài liệu 1 mục d5](CrowFlow-TaiLieu1-TongQuyTrinh.md#d5-cấu-trúc-google-sheet):

```text
Users:  id | username | email | password_hash | display_name | role | zalo_id | created_at
Tasks:  id | title | assignee | deadline | status | progress_note | submission_url | created_by | created_at | notified_at | reminded_at | deleted
Pending: sender_zalo_id | chat_id | message_id | draft_json | created_at
```

Trạng thái task đúng 4 giá trị: `"Đã giao"`, `"Đang làm"`, `"Chờ kiểm tra"`, `"Hoàn thành"`. Ngày giờ: `YYYY-MM-DDTHH:mm:00+07:00`. Xóa task = ghi `TRUE` vào cột `deleted`, không xóa dòng, không đổi `id`.

---

## 5. Quy chuẩn UI / UX (`shadcn/ui` + Tailwind)

- **Component dùng chung:** Ưu tiên cài từ `npx shadcn@latest add <component>` vào `src/components/ui/`.
- **Responsive & Accessibility:**
  - Giao diện không cuộn ngang ở màn hình điện thoại (~375px).
  - Hỗ trợ điều hướng bàn phím cơ bản (`Tab`, `Enter`).
- **3 trạng thái bắt buộc cho mọi màn hình dữ liệu:**
  1. **Empty state:** Thông báo thân thiện + nút hành động khi chưa có bản ghi.
  2. **Error / Validation state:** Báo lỗi rõ cạnh input hoặc alert khi dữ liệu sai / API hoặc Google Sheet lỗi; không crash trang.
  3. **Loading / Success state:** Disable nút hoặc hiện "Đang tải..." khi gửi yêu cầu, có phản hồi thành công rõ ràng.
