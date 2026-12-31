# CrowFlow — Quyết định cơ chế setup / liên kết Zalo ID

> **Người soạn:** Dũng (Backend, bot Zalo) · **Ngày:** 30/12/2026  
> **Trạng thái:** **Đã chọn Cách 3; Backend/Store/Bot (Dũng + mở khóa + Kiên + Duyên) đã code xong và merge qua PR #31 (merge commit `51d0944`). Phần code còn lại giao các thành viên tự làm theo đặc tả: card web của Huy xem [Tài liệu 2-Huy mục 6, Prompt 8](CrowFlow-TaiLieu2-Huy.md); khi deploy cần `ZALO_LINK_SECRET` + `USE_MOCK=false`.**  
> **Tài liệu liên quan:** [Tổng quy trình](CrowFlow-TaiLieu1-TongQuyTrinh.md) (mục d5, e1), [Tài liệu 2-Dũng](CrowFlow-TaiLieu2-Dung.md), [Thiết kế chi tiết Cách 3](de-xuat-lien-ket-zalo-va-xu-ly-trung-ten.md), [Rà soát vấn đề tồn đọng](CrowFlow-RaSoat-TonDong.md).

---

## 1. Vấn đề cần giải quyết

- Hiện `zalo_id` phải điền tay trên tab `Users` của Google Sheet; admin lấy được ID của **mình** nhưng không có cách tiện lợi để gắn đúng Zalo của **member** (không thể suy từ việc admin tag member trong nhóm).
- `handleChatMessage` chặn mọi người không phải `admin` ngay bước 1, nên member dù đã có `zalo_id` vẫn bị trả lời y hệt người lạ — bot chưa nhận diện được ai là ai.
- Cần **reset / setup lại** khi core team đổi admin hoặc đổi số Zalo, mà **không ai tự nâng quyền admin chỉ bằng tin nhắn**.

## 2. Giả định & nguyên tắc chung (áp dụng cho cả 3 cách)

1. Tài khoản CrowFlow **đã tồn tại trong tab `Users`** (đăng ký qua web, `passwordHash` bcrypt). Bot **chỉ ghi/cập nhật `zalo_id`**, không tự tạo tài khoản, không tự đổi `role`.
2. **Role luôn lấy từ `Users.role`** (`admin` / `member`), không suy từ Zalo `display_name`, nội dung chat hay localStorage trình duyệt. Sau khi liên kết, bot phân biệt được *người lạ chưa liên kết*, *member đã liên kết* và *admin đã liên kết*; **quyền giao việc qua bot vẫn chỉ dành cho admin**.
3. `senderZaloId = message.from.id` (ID **người gửi**), khác `chatId = message.chat.id` (ID cuộc hội thoại, chỉ dùng để gửi trả lời). Không bao giờ lưu `chatId` nhóm vào `zalo_id`.
4. Zalo webhook có `message.from.display_name`, nhưng **đây là tên tự đặt, không phải bằng chứng danh tính**; không dùng để tự gán tài khoản. Payload chính thức **không** trả danh sách `mentions` kèm Zalo ID của người bị tag ⇒ **không thiết kế kiểu "admin tag member để lấy ID"**. Muốn lấy đúng ID của ai thì **chính người đó phải nhắn bot** (chat riêng 1-1 hoặc `@bot` trong nhóm; trong nhóm bot chỉ nhận khi `@bot` hoặc reply tin bot).
5. Một `zaloId` **khác rỗng chỉ thuộc tối đa 1 user**; `""` = chưa liên kết (nhiều user được cùng rỗng). Không tự ghi đè liên kết đang có, không tự đá user cũ ra.
6. Không thêm tab/cột Sheet, không thêm database, không cài thư viện mới (`node:crypto`, `jose` đã có), không log mã liên kết hay secret.

## 3. Ba cách tiện lợi & khả thi nhất

### Cách 1 — Tự link nhanh bằng `username` + `email` trong chat

**Luồng:** User đã đăng ký web nhắn riêng bot `link <username> <email>` → bot lấy `from.id`, đối chiếu 2 trường với `Users` → ghi `zalo_id` nếu ô đang rỗng. Admin đầu tiên / reset dùng `ZALO_SETUP_SECRET` qua lệnh `setup-admin` / `reset-zalo`.

| | Đánh giá |
|---|---|
| Tiện lợi | ⭐⭐⭐ Không cần mở web, không copy ID, không cần UI mới |
| Bảo mật | ⚠️ **Yếu**: `username` + `email` dễ đoán/lộ (email nội bộ CLB). Kẻ biết email + username của admin có thể chiếm quyền giao việc qua bot nếu `zalo_id` còn rỗng; secret gửi trong chat dễ lộ trong lịch sử/language nhóm |
| Phạm vi | `src/lib/zalo/linkToken.ts` (mới), `src/lib/chat/handleChatMessage.ts` (Duyên), `Store` + `mockStore` + `sheetStore` (mở khóa), `.env.example` (mở khóa) |
| Kết luận | **Chỉ phù hợp bản thử nhanh nội bộ (`USE_MOCK=true`)**; không dùng làm cơ chế chính thức |

### Cách 2 — Member yêu cầu, admin duyệt bằng mã ký HMAC

**Luồng:** Admin đầu tiên bootstrap bằng `ZALO_SETUP_SECRET` (chỉ chấp nhận trong chat riêng `PRIVATE`). Member chưa map nhắn `yeu-cau <username>` → bot sinh mã HMAC có hạn chứa `userId` + `zaloId` của **chính người yêu cầu** → member chuyển mã cho admin → admin (từ Zalo đã map `role="admin"`) nhắn `duyet <mã>` → bot kiểm chữ ký, hạn, trùng `zaloId`, rồi ghi `zalo_id` của member. Admin thứ hai dùng cùng flow, **role vẫn lấy từ `Users.role`**.

| | Đánh giá |
|---|---|
| Tiện lợi | ⭐⭐ Không đụng UI, nhưng mỗi member phải qua 3 bước nhắn + chuyển mã; admin phải copy/paste mã dài; reset vẫn cần secret trong chat |
| Bảo mật | ✅ Tốt: người được gán `zalo_id` là người **đã nhắn bot** (`from.id`), có xác nhận của admin hiện hữu; mã stateless HMAC chạy được nhiều serverless instance |
| Phạm vi | `src/lib/zalo/linkToken.ts` (mới), `src/lib/chat/handleChatMessage.ts` (Duyên), `Store` + `mockStore` + `sheetStore` (mở khóa), `.env.example` (mở khóa); **không cần Huy** |
| Kết luận | **Phương án dự phòng** nếu chưa kịp làm card web; cân nhắc bỏ secret qua chat khi đã có Cách 3 |

### Cách 3 — Mã liên kết phát hành từ web sau đăng nhập ✅ **ĐƯỢC CHỌN**

**Luồng (giống hệt cho admin và member):**
1. User đăng nhập web thật → cookie HttpOnly `crowflow_session` (`POST /api/auth/login`).
2. Trong khu vực **"Liên kết Zalo"**, bấm **"Tạo mã liên kết"** → `POST /api/zalo/link` → server lấy `user.id` từ `getCurrentUser(request)` (không tin `userId`/`role` từ client) → trả mã HMAC có hạn **10 phút** (`ZL1.<payload>.<sig>`) + nút Copy + cảnh báo *chỉ gửi trong chat riêng với bot*.
3. User mở **chat riêng với bot** và gửi `link <mã>`. Bot lấy `from.id`, verify chữ ký/hạn, kiểm tra `targetUser.zaloId` và tính duy nhất của `senderZaloId`, rồi gọi `store.setUserZaloId(user.id, senderZaloId)`.
4. Bot phản hồi kèm `displayName`, `username` và `quyền: admin | member` (lấy từ `Users.role`). Web làm mới trạng thái qua `GET /api/auth/me` (`zaloId` rỗng/không rỗng).

| | Đánh giá |
|---|---|
| Tiện lợi | ⭐⭐⭐⭐⭐ **Không gõ zaloId, không gõ username/email, không copy ID, không nhờ admin duyệt**; chỉ 1 nút Copy + 1 tin nhắn; dùng chung cho mọi thành viên |
| Bảo mật | ✅ **Mạnh nhất**: danh tính gắn với phiên đăng nhập web (bcrypt + cookie), `from.id` do Zalo cung cấp, mã HMAC stateless có TTL, không lộ secret trong chat |
| Reset / đổi admin | ✅ `DELETE /api/zalo/link` tự hủy của mình; `DELETE /api/zalo/link?userId=<số>` cho admin hủy hộ (kể cả admin cũ). Cấp đổi `role` vẫn trên Sheet theo d5; admin mới đăng nhập web → lấy mã → `link` là dùng ngay. Cứu cánh: sửa trực tiếp `zalo_id` trên Sheet bởi người có quyền |
| Phạm vi | Dũng: `src/lib/zalo/linkToken.ts`, `src/app/api/zalo/link/route.ts`, mở khóa `Store` + `mockStore` + `.env.example`; Duyên: `handleChatMessage.ts` (xử lý `link <mã>` + phân biệt 3 nhóm người); Kiên: `sheetStore.ts` (`setUserZaloId`); Huy: card "Liên kết Zalo" ([Prompt 8](CrowFlow-TaiLieu2-Huy.md), chọn **D5-B**: card tự gọi API thật, không chờ nối toàn bộ `store.tsx`) |
| Kết luận | **Chọn triển khai.** Tiện lợi nhất cho cả admin lẫn member, an toàn nhất, không cần secret trong chat, không thêm bảng/lưu trữ |

> **So sánh nhanh:** Cách 1 = nhanh nhưng bằng chứng yếu → chỉ demo local; Cách 2 = an toàn nhưng nhiều bước chat & cần secret trong chat → dự phòng; **Cách 3 = an toàn + ít thao tác nhất + có hủy/reset rõ ràng → phương án chính thức**.

## 4. Ràng buộc triển khai (đọc trước khi lập Báo cáo trước khi sửa)

- **Mở khóa tối thiểu** (cần Dũng / cả nhóm đồng ý): thêm **1 dòng** vào `interface Store` trong `src/contracts/types.ts`: `setUserZaloId(userId: number, zaloId: string): Promise<User | null>;`; hiện thực ở `src/mocks/mockStore.ts` (KHÓA, Dũng giữ) và `src/lib/sheets/sheetStore.ts` (Kiên); thêm tên biến `ZALO_LINK_SECRET=` (để trống, không nhập giá trị thật) vào `.env.example` (KHÓA). `src/lib/store.ts` **không cần sửa**.
- **Biến môi trường mới:** `ZALO_LINK_SECRET` (chỉ đặt giá trị thật ở `.env.local` / Vercel; thiếu secret → API trả `500`, bot báo "chưa cấu hình", **không** hardcode fallback, **không** throw lúc import để CI/build vẫn xanh).
- **Chạy thật:** cần `USE_MOCK=false` + `GOOGLE_*` + `SESSION_SECRET`. Nếu `USE_MOCK=true` trên Vercel, `mockStore` nằm trong RAM của từng serverless instance ⇒ webhook ghi ở instance này có thể không thấy ở instance khác.
- **Không tự nâng quyền:** lệnh `link` không đổi `role`; member sau khi liên kết chỉ được bot nhận diện đúng tên, không được giao việc qua bot.
- **Giữ tương thích test:** câu báo người chưa liên kết vẫn chứa `"Bạn chưa được cấp quyền"` và `"ID Zalo của bạn: <senderZaloId>"` để `src/lib/chat/chat.test.ts` kịch bản (a) và Tài liệu 1 mục e1 không bị phá.
- **Replay (mã lộ trước lần dùng đầu):** TTL 10 phút + không tự ghi đè liên kết đã có + nút Hủy trên web; không lưu `jti` (tránh thêm tab). Không dán mã vào nhóm.

## 5. Checklist nghiệm thu

- [x] Admin & member đều tự link được bằng `link <mã>` từ chat riêng, không nhập tay zaloId/username/email (`src/lib/chat/link.test.ts`).
- [x] `GET /api/auth/me` trả đúng `zaloId` mới; không trả `passwordHash` ở bất kỳ response nào (`src/app/api/zalo/link/route.test.ts`, `src/lib/sheets/sheetStore.test.ts`).
- [x] Bot phân biệt 3 nhóm: người lạ chưa link / member đã link / admin đã link; chỉ admin giao việc được (`src/lib/chat/link.test.ts`, `chat.test.ts` 5/5).
- [x] Mã hết hạn, mã sai, thiếu secret, trùng `zaloId` với user khác, user đang có liên kết → đều có thông báo rõ, không ghi đè, không sập webhook (luôn `200` cho Zalo).
- [x] Hủy liên kết của mình & admin hủy hộ người khác (`403` nếu member gọi `?userId=` người khác); reset/đổi admin không qua lệnh chat tự cấp quyền.
- [x] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npx tsx src/lib/auth/auth.test.ts`, `npx tsx src/lib/chat/chat.test.ts`, `npx tsx src/lib/sheets/sheetStore.test.ts` đều xanh khi chưa có `.env.local`.
- [ ] **Còn lại (giao thành viên tự code):** Huy thêm card "Liên kết Zalo" theo [Tài liệu 2-Huy · Prompt 8](CrowFlow-TaiLieu2-Huy.md) gọi `POST`/`DELETE /api/zalo/link` với `credentials: "include"`; đặt `ZALO_LINK_SECRET` thật trên `.env.local`/Vercel và `USE_MOCK=false` + `GOOGLE_*` + `SESSION_SECRET` khi lên production.
- [ ] **Vấn đề tồn đọng khác đã ghi nhận (chưa sửa):** xem [CrowFlow-RaSoat-TonDong.md](CrowFlow-RaSoat-TonDong.md) — đặc biệt mục 1 (fallback `SESSION_SECRET`, tài liệu `database/` mâu thuẫn Google Sheets, CI chỉ chạy smoke test) và mục 2 (lệnh `link` bắt nhầm tin bắt đầu bằng "link", mock login phân biệt hoa/thường...).
