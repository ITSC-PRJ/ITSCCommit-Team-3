# Đề xuất: Tự liên kết Zalo ID từ Web (Cách 3) và xử lý trùng tên khi giao việc

> **Ngườii soạn:** Dũng (phần backend/bot Zalo)  
> **Ngày soạn:** 30/12/2026  
> **Trạng thái:** **Đề xuất thiết kế — CHƯA sửa code, chưa mở khóa file nào.**  
> **Cách dùng file này:** Trưởng nhóm đọc **Mục 0 (bảng chốt quyết định)** trước, ghi đè trực tiếp vào cột **“Trưởng nhóm chốt”** và các ô `【Chốt: ...】` ở từng mục, chỉnh sửa/bổ sung phần còn thiếu rồi gửi lại nhóm hoặc tách thành GitHub Issue. Các dữ kiện ở Mục 2 đã được đối chiếu trực tiếp với code hiện có trong repo.
>
> **So sánh 3 phương án & quyết định chọn Cách 3:** xem [CrowFlow-ZaloId-Setup.md](CrowFlow-ZaloId-Setup.md).

---

## Mục lục

- [0. Bảng trưởng nhóm chốt quyết định (làm trước)](#0-bảng-trưởng-nhóm-chốt-quyết-định-làm-trước)
- [1. Bối cảnh, mục tiêu và phạm vi](#1-bối-cảnh-mục-tiêu-và-phạm-vi)
- [2. Hiện trạng code đã đối chiếu (đọc kỹ để tránh thiết kế sai)](#2-hiện-trạng-code-đã-đối-chiếu-đọc-kỹ-để-tránh-thiết-kế-sai)
- [3. Nguyên tắc dữ liệu và bảo mật chung](#3-nguyên-tắc-dữ-liệu-và-bảo-mật-chung)
- [4. Thiết kế chi tiết Cách 3 — liên kết Zalo bằng mã lấy từ web](#4-thiết-kế-chi-tiết-cách-3--liên-kết-zalo-bằng-mã-lấy-từ-web)
- [5. Thiết kế nhận diện thành viên và xử lý trùng tên khi giao việc](#5-thiết-kế-nhận-diện-thành-viên-và-xử-lý-trùng-tên-khi-giao-việc)
- [6. Phân chia file, vùng sở hữu và thứ tự PR](#6-phân-chia-file-vùng-sở-hữu-và-thứ-tự-pr)
- [7. Kịch bản lỗi, bảo mật và checklist kiểm thử](#7-kịch-bản-lỗi-bảo-mật-và-checklist-kiểm-thử)
- [8. Ước lượng rủi ro và các điểm trưởng nhóm cần lưu ý thêm](#8-ước-lượng-rủi-ro-và-các-điểm-trưởng-nhóm-cần-lưu-ý-thêm)
- [9. Biên bản phê duyệt và phân công cuối cùng](#9-biên-bản-phê-duyệt-và-phân-công-cuối-cùng)

---

## 0. Bảng trưởng nhóm chốt quyết định (làm trước)

Cột “Đề xuất mặc định” là phương án Dũng khuyên dùng. Trưởng nhóm chỉ cần ghi `OK` hoặc ghi phương án thay thế vào cột cuối.

| Mã | Vấn đề cần chốt | Đề xuất mặc định của Dũng | Lựa chọn khác | Trưởng nhóm chốt |
|---|---|---|---|---|
| **D1** | Lưu ánh xạ Zalo ID | **Không tạo database, tab hay cột mới.** Dùng tab `Users` và cột `zalo_id` sẵn có làm nguồn duy nhất. | — | 【Chốt: 】 |
| **D2** | Cơ chế liên kết Zalo | **Cách 3:** user đăng nhập web thật (cookie `crowflow_session`) → lấy mã ký HMAC có hạn → nhắn `link <mã>` cho bot → bot ghi `zalo_id`. Áp dụng giống nhau cho admin và member. Không cần `SETUP_SECRET` trong chat. | Thêm Cách 1/Cách 2 dự phòng nếu không đăng nhập web được | 【Chốt: 】 |
| **D3** | Hàm `Store` mới để ghi `zalo_id` | Thêm **đúng 1 dòng** vào `Store`, không thêm interface/type mới: `setUserZaloId(userId: number, zaloId: string): Promise<User \| null>;` (`null` nếu không có `userId` hoặc `zaloId` đang thuộc user khác). | Trả kiểu discriminated union `{ ok: true; user: User } \| { ok: false; reason: "NOT_FOUND" \| "ZALO_ID_IN_USE" }` để báo lỗi chính xác tuyệt đối | 【Chốt: 】 |
| **D4** | Secret ký mã & thởi hạn | Thêm biến env `ZALO_LINK_SECRET` (rỗng trong `.env.example`, giá trị thật chỉ đặt ở `.env.local` và Vercel). TTL mã liên kết **10 phút**. | Dùng chung `SESSION_SECRET` để bớt 1 biến môi trường; đổi TTL | 【Chốt: 】 |
| **D5** | Cách UI lấy cookie phiên thật (xem 4.2) | **Phương án B chạy trước:** Card “Liên kết Zalo” tự kiểm tra `GET /api/auth/me`; nếu 401 thì hiện form đăng nhập gọi API thật để lấy cookie, không phụ thuộc việc nối toàn bộ `store.tsx`. **Phương án A làm dài hạn:** Huy nối auth UI sang `/api/auth/*` khi `NEXT_PUBLIC_UI_MOCK=false`. | Chọn A làm ngay / B làm vĩnh viễn | 【Chốt: 】 |
| **D6** | Xử lý khi trùng tên ngưởi nhận (xem 5.4) | Làm **A0 trước** (bot liệt kê ứng viên kèm `username`, admin nhắn lại câu giao việc có `username`), sau đó nâng lên **A** (link web chọn ngưởi, tái dùng `POST /api/tasks` sẵn có). | Chỉ A0 / chỉ A / A ngay | 【Chốt: 】 |
| **D7** | Nơi đặt hàm ký/verify token & bóc tách lệnh để Dũng–Duyên dùng chung | Đặt trong **`src/lib/zalo/linkToken.ts`** (vùng Dũng), Dũng viết và export sẵn; Duyên chỉ `import` ở `handleChatMessage.ts`, không tự viết lại HMAC/parser. | Tách file hoặc đổi vị trí theo quyết định nhóm | 【Chốt: 】 |
| **D8** | Phạm vi quyền của member sau khi liên kết | Bot **nhận diện đúng** member là ai, nhưng **quyền giao việc qua bot vẫn chỉ dành cho admin** (đúng Tài liệu 1). Lệnh riêng cho member (nếu có) làm issue sau. | Thêm lệnh member ngay trong đợt này (ghi rõ lệnh và quyền dữ liệu) | 【Chốt: 】 |
| **D9** | Việc UI localStorage chưa nối API thật (xem 2.4) | **Tách Issue riêng cho Huy** (không gộp vào PR liên kết Zalo), nhưng chấp nhận tạm thởi rằng các màn `/settings`, `/admin/users`, `/tasks/new` chỉ đồng bộ backend ở các khu vực được nối API. | Đưa việc nối API UI vào đợt này (nói rõ phạm vi màn hình) | 【Chốt: 】 |
| **D10** | Mở khóa file KHÓA | Cho phép sửa tối thiểu: `src/contracts/types.ts` (1 dòng `Store`), `src/mocks/mockStore.ts` (thêm method), `.env.example` (thêm dòng tên biến). `src/lib/store.ts` **không cần sửa**. | Trưởng nhóm tự sửa phần KHÓA và push trước lên `main` | 【Chốt: 】 |

**Ghi chú / chỉnh sửa thêm của trưởng nhóm:**

> ……………………………………………………………………………………………………………………
>
> ……………………………………………………………………………………………………………………

---

## 1. Bối cảnh, mục tiêu và phạm vi

### 1.1. Vấn đề hiện tại

- Để bot biết một tài khoản CrowFlow tương ứng với tài khoản Zalo nào, hiện phải điền tay `zalo_id` vào tab `Users` của Google Sheet (hoặc sửa dữ liệu mock).
- `zaloId` không phải chuỗi ngưởi dùng dễ tự tìm. Admin có thể nhắn tin cho bot để lấy ID của **mình**, nhưng không thể chỉ bằng việc “tag member trong nhóm” để lấy Zalo ID của member đó một cách đáng tin từ payload webhook hiện tại.
- Code bot hiện chỉ tìm ngưởi gửi trong nhóm `role === "admin"` ngay bước đầu. Hệ quả: kể cả member đã được điền `zalo_id`, bot vẫn trả câu giống hệt ngưởi lạ chưa liên kết — chưa thể hiện được việc bot “biết ID này là ai”.

### 1.2. Mục tiêu

1. Cả **admin lẫn member** tự liên kết Zalo của mình với tài khoản CrowFlow **đã đăng ký trước trên web**, **không phải tìm hay gõ tay Zalo ID**.
2. Bot nhận diện đúng ngưởi gửi qua `zalo_id` (`username`, `displayName`, `role`); phân biệt được “ngưởi lạ chưa liên kết” và “member đã liên kết nhưng không có quyền giao việc”.
3. Có cơ chế **hủy liên kết / liên kết lại / reset khi đổi ngưởi dùng Zalo hoặc đổi admin**, mà **không ai tự nâng quyền admin qua tin nhắn Zalo**.
4. Khi admin giao việc bằng tên thường: hệ thống ánh xạ về **`username`** chính xác; nếu **trùng tên** hoặc không chắc chắn thì **hỏi lại**, không đoán và không giao nhầm.

### 1.3. Nằm ngoài phạm vi đề xuất này (trừ khi trưởng nhóm bổ sung vào D8/D9)

- Không tạo tài khoản CrowFlow từ Zalo (tài khoản cần mật khẩu băm bcrypt, quản lý email/username).
- Không tự đổi `role` (`member ↔ admin`) bằng lệnh Zalo hay bằng mã liên kết. Cấp/thu hồi admin vẫn theo Tài liệu 1 mục d5 (sửa `role` trên Google Sheet bởi ngưởi có quyền), trừ khi nhóm làm thêm API quản lý role riêng.
- Không thêm database ngoài, không thêm tab/cột Google Sheet, không đổi tên 3 tab `Users`, `Tasks`, `Pending`.
- Không cài thêm thư viện mới vào `package.json` (dùng `node:crypto` hoặc `jose` đã có sẵn).

---

## 2. Hiện trạng code đã đối chiếu (đọc kỹ để tránh thiết kế sai)

### 2.1. Zalo webhook và `zaloId`

File liên quan: `src/app/api/zalo/webhook/route.ts` (vùng Dũng), `src/contracts/types.ts` (`IncomingMessage`), `src/lib/zalo/sendMessage.ts`.

- Webhook kiểm header `x-bot-api-secret-token` bằng `timingSafeEqual` với `ZALO_WEBHOOK_SECRET` (thiếu/sai → 403).
- Chỉ xử lý `event_name === "message.text.received"`, bỏ qua `from.is_bot === true`, đọc:
  - `senderZaloId = message.from.id` → **Zalo ID của ngưởi gửi tin**.
  - `chatId = message.chat.id` → **ID cuộc hội thoại** (chat riêng `PRIVATE` hoặc nhóm `GROUP`) dùng để gọi `sendZaloMessage(chatId, reply)`. **Không lưu `chatId` của nhóm vào `zalo_id`.**
  - `messageId = message.message_id`, `text = message.text`.
- Webhook gọi `await handleChatMessage(msg, getStore())` rồi `await sendZaloMessage(chatId, reply)`; sau đó luôn trả `200 {"message":"Success"}` cho Zalo (kể cả khi có lỗi bên trong vì đã bọc `try/catch`). `handleChatMessage` cũng tự có `try/catch` và trả chuỗi thông báo lỗi thân thiện.
- `IncomingMessage` hiện **chỉ** gồm `{ senderZaloId, chatId, messageId, text }` — **không có** `chatType` (`PRIVATE`/`GROUP`) và **không có** `from.display_name`.
  - Hệ quả: ở phạm vi MVP, chat handler không tự biết tin nhắn đến từ chat riêng hay nhóm nếu không mở rộng `IncomingMessage`. Vì vậy phần hướng dẫn nên **khuyên user gửi `link <mã>` ở chat riêng 1-1 với bot** (vừa chắc bot nhận, vừa không lộ mã cho ngưởi khác trong nhóm).
- Theo tài liệu Zalo Bot Platform:
  - **Chat riêng:** user nhắn trực tiếp, không cần `@bot`.
  - **Nhóm (đang Beta):** bot nhận event khi user **@ đúng bot** hoặc **reply/quote tin nhắn của bot**; tin nhắn thường trong nhóm không tới bot.
  - Khi user `@bot` và `@thêm ngưởi khác`: `from.id` vẫn là của **ngưởi gửi**. Tài liệu webhook chính thức không liệt kê danh sách `mentions` kèm Zalo ID của ngưởi bị tag; `text` chỉ là chuỗi văn bản.
  - **Kết luận:** không thiết kế kiểu “admin tag member để lấy `zaloId` của member”. Muốn lấy chính xác Zalo ID của ai thì **chính ngưởi đó phải gửi tin cho bot** (Cách 3 đáp ứng điều này tự nhiên).

### 2.2. `Store`, `Users`, `Tasks` và `Pending` hiện tại

File liên quan: `src/contracts/types.ts`, `src/mocks/mockStore.ts`, `src/lib/sheets/sheetStore.ts`.

- `User` (`src/contracts/types.ts`): `{ id: number; username: string; email: string; displayName: string; role: "admin" | "member"; zaloId: string }`. `UserWithSecret` thêm `passwordHash` (không bao giờ trả ra client).
- Tab `Users` đã có đủ cột: `id | username | email | password_hash | display_name | role | zalo_id | created_at`. Không cần thêm cột.
- Interface `Store` hiện tại **không có hàm cập nhật user/`zaloId`**. Vì vậy muốn bot tự ghi `zalo_id` thì bắt buộc phải mở khóa thêm 1 phương thức vào `Store` + hiện thực ở `mockStore` và `sheetStore`.
- `sheetStore` được tạo qua factory export sẵn `createSheetStore(client: SheetClient)`:
  - `SheetClient.getWorksheet(title)` → `WorksheetLike.getRows()` → các `SheetRowLike` có sẵn `get(key)`, `set(key, value)`, `save()`.
  - Trong file đã có sẵn các helper nội bộ (không export): `TAB_USERS`, `readCell(row, key)`, `parsePositiveInt(value)`, `parseUserRow(row)`, `hideSecret(user)`. Kiên chỉ cần thêm method vào object trả về của `createSheetStore` là dùng được ngay các helper này, không cần sửa `SheetClient` hay `package.json`.
- `Task.assignee` lưu **`username`**, không lưu `displayName` và không lưu `zaloId`. `NewTask = { title, assignee, deadline, createdBy }`.
- `Pending` tuy có field `chatId` trong kiểu dữ liệu, nhưng **`Store` tra cứu/ghi đè/xóa chỉ theo `senderZaloId`** (`getPending(senderZaloId)`, `setPending` lọc bỏ bản cũ cùng `senderZaloId`, `clearPending(senderZaloId)` — cả `mockStore` lẫn `sheetStore` đều làm vậy).
  - Hệ quả: mỗi Zalo ID chỉ có **tối đa một** bản nháp `Pending` đang chờ, kể cả nhắn ở chat riêng hay nhóm.
  - `Pending.draft` bắt buộc là `NewTask` (đã có `assignee` rõ ràng). **Không được lưu bản chờ “chưa biết chọn ai” vào `Pending`**, vì khi user gõ `y`, bước 2 của `handleChatMessage` sẽ lấy `pending.draft` tạo task ngay.
- Tính duy nhất của `displayName`:
  - Comment trong `src/contracts/types.ts` ghi `displayName` duy nhất; `POST /api/auth/register` thật sự kiểm tra trùng `displayName` (sau `normalize("NFC").trim()`, không phân biệt hoa thường) và trả **409 `CONFLICT`**.
  - Dù vậy trùng `displayName` vẫn có thể tồn tại ngoài thực tế khi **sửa tay trên Google Sheet**, nhập dữ liệu cũ, hoặc hai request đăng ký chạy đồng thởi (kiểm tra `listUsers()` và `createUser()` không nằm trong một transaction). Vì vậy phải giữ nhánh xử lý `matchedUsers.length > 1` và làm nó hữu ích hơn.

### 2.3. `handleChatMessage` hiện tại (vùng Duyên)

File: `src/lib/chat/handleChatMessage.ts` với chữ ký `handleChatMessage(msg: IncomingMessage, store: Store): Promise<string>` — hàm dùng `store` truyền vào, không tự gọi `getStore()` (thuận lợi cho unit test bằng `mockStore`).

Thứ tự hiện tại:
1. `users = await store.listUsers()`; `findAdminSender` tìm user có `user.zaloId.trim() === senderZaloId && user.role === "admin"`. Nếu không thấy → trả `Bạn chưa được cấp quyền giao việc. ID Zalo của bạn: ...`.
2. Tính `lastWord = getLastWord(msg.text)` (bỏ dấu câu đầu/cuối token, chữ thường). Đọc `pending = await store.getPending(senderZaloId)`.
3. Có `pending` và `lastWord === "y"` → kiểm tra hạn còn tương lai (`Date.parse(deadline) > Date.now()`); nếu hạn đã qua thì xóa pending và báo hạn đã qua; nếu còn hạn thì `store.createTask(pending.draft)`, `clearPending`, trả thông báo kèm link `${NEXT_PUBLIC_APP_URL}/tasks/${id}`.
4. Có `pending` và `lastWord === "n"` → xóa pending, trả `"Đã hủy"`.
5. Không có `pending` mà `lastWord` là `"y"`/`"n"` → `"Không có việc nào đang chờ"`.
6. Nếu `msg.text` rỗng → báo thiếu thông tin; ngược lại gọi `extractTask(msg.text, nowIso)`.
7. AI trả `ai_error` hoặc `missing` → trả thông báo lỗi/thiếu trường (không `setPending`).
8. Tìm ngưởi nhận **chỉ theo `displayName`** (`normalizeDisplayName`: NFC, trim, gộp khoảng trắng, lowercase):
   - `0` kết quả → báo không tìm thấy thành viên.
   - `>1` kết quả → trả câu cố định `"Có nhiều thành viên trùng tên ... Chưa lưu việc, bạn vui lòng kiểm tra lại danh sách hoặc tạo việc trên web nhé."` (chưa liệt kê ứng viên để admin phân biệt).
   - `1` kết quả → `store.setPending({ senderZaloId, chatId, messageId, draft: { ..., assignee: user.username, createdBy: sender.username } })` rồi hỏi `y/n`.

**Lưu ý quan trọng về test hiện có (`src/lib/chat/chat.test.ts`):**
- File này chạy bằng `npx tsx src/lib/chat/chat.test.ts` (không nằm trong `npm test`). Khi `USE_MOCK=true` và **không có `GEMINI_API_KEY`** thì chạy mock; nếu môi trường máy đang có `GEMINI_API_KEY` thì nó sẽ gọi Gemini thật — nên chạy kèm `GEMINI_API_KEY=""`.
- Kịch bản **(a)** của file này assert rằng ngưởi lạ nhận câu trả lởi **chứa chuỗi `"chưa được cấp quyền"`** (so sánh `toLowerCase()`) **và chứa `STRANGER_ZALO_ID`**, đồng thởi không tăng số task và không tạo `Pending`. Tài liệu 1 mục e1 cũng ghi mẫu câu này.
- Vì vậy khi sửa để thân thiện hơn, **khuyên giữ cụm `"chưa được cấp quyền"` và `ID Zalo của bạn: ${senderZaloId}`** trong câu trả lởi cho ngưởi chưa liên kết rồi nối thêm hướng dẫn liên kết phía sau. Làm vậy giữ được 100% test cũ mà vẫn bổ sung hướng dẫn. Nếu trưởng nhóm muốn đổi hẳn mẫu câu thì phải chủ động cập nhật kịch bản (a) và Tài liệu 1, không sửa lén.

### 2.4. Bẫy tích hợp lớn nhất: UI đang có một lớp `User` và state **khác** backend contract

Đây là phần rất quan trọng cho Huy và trưởng nhóm. Trong repo hiện tồn tại **hai mô hình User và hai nơi lưu trạng thái khác nhau**:

| Tiêu chí | Contract & Backend thật (`src/contracts/types.ts`, `Store`, `/api/*`) | UI localStorage hiện tại (`store.tsx`, `src/components/crowflow/types.ts`) |
|---|---|---|
| Kiểu `User` | `User` contract: `id: number`, `username`, `email`, `displayName`, `role`, `zaloId` | `User` của UI: `id: string` (ví dụ `'u-admin-1'`), `name`, `position`, `avatarColor`, có `password: string` (plaintext), `zaloCode: string`, `zaloLinked: boolean`, `zaloId?: string` |
| Nơi lưu dữ liệu | `mockStore` (RAM `globalThis`) khi `USE_MOCK=true`, hoặc Google Sheets khi `USE_MOCK=false` | `localStorage` trình duyệt (key `crowflow_itsc_state_v3`), seed từ `mock-data.ts` |
| Đăng nhập | `POST /api/auth/login` kiểm tra bcrypt `passwordHash` trong `Store`, đặt cookie HttpOnly `crowflow_session` | `useAppStore().login` so sánh chuỗi `found.password !== password` trong localStorage rồi set `currentUserId` — **không tạo cookie `crowflow_session`** |
| Đăng ký | `POST /api/auth/register` ghi vào `Store` (`role='member'`, `zaloId=''`) và **đặt luôn cookie phiên thật** | `useAppStore().register` tạo bản ghi trong localStorage (có `position`, `zaloCode` sinh ngẫu nhiên) |
| Trạng thái liên kết Zalo | `user.zaloId` khác rỗng nghĩa là đã liên kết | Có sẵn `zaloCode` và `zaloLinked`; hàm `regenerateZaloCode`/`toggleZaloLink` trong `store.tsx` chỉ sửa localStorage (`toggleZaloLink` chỉ toast `"Đã liên kết Zalo Bot (mô phỏng)"`). Hai hàm này hiện chỉ export trong context, **chưa màn hình nào gọi tới**. |
| Phân quyền admin trên trang `/admin/users` | `Users.role` trên Google Sheet mới quyết định `getCurrentUser(request).role` và quyền của bot | `AdminManagementView` gọi `updateUserRole`/`removeMember` của `store.tsx` → **chỉ đổi trong localStorage**, không ghi lên Sheet |
| Tạo task trên `/tasks/new` | `POST /api/tasks` kiểm tra cookie admin + `username` tồn tại + hạn tương lai, ghi `store.createTask` vào Sheet/RAM | `TaskFormModal` gọi `useAppStore().createTask` → **chỉ tạo task trong localStorage** (gắn `projectId`), không gọi `/api/tasks` |
| Chặn trang theo quyền | Server luôn tự kiểm tra `getCurrentUser(request)` và `role === "admin"` | Các trang như `NewTaskPage`/`SettingsPage`/`AdminManagementView` đang chặn bằng `isAdmin` lấy từ `useAppStore()` (localStorage) |

**Hệ quả bắt buộc khi làm Cách 3 (Huy và Dũng cùng lưu ý):**

1. **Tuyệt đối không** gửi `currentUser.id` từ `useAppStore()` (chuỗi như `'u-admin-1'`) lên API liên kết làm `userId`, và không tin `role`/`isAdmin` từ localStorage ở phía server. Server phải tự xác định user thật bằng `getCurrentUser(request)` (cookie → `userId` số → `store.listUsers()`).
2. Trạng thái “Đã liên kết Zalo” hiển thị trên UI thật phải dựa vào **`zaloId` trả về từ API backend** (`GET /api/auth/me` → `data.user.zaloId`, hoặc `data.user` trả về sau khi liên kết), **không** dùng `zaloLinked` hay bật tắt `toggleZaloLink()` mô phỏng. Tránh việc user bấm nút thấy “Đã liên kết” trong khi Sheet vẫn rỗng.
3. Nếu làm trang Admin reset Zalo cho ngưởi khác: danh sách ngưởi dùng và `userId` số phải lấy từ **`GET /api/auth/users`** (API có sẵn, chỉ admin gọi được, trả `User[]` của contract), không lấy `clubMembers` (`id: string`) từ `useAppStore()`.
4. Câu fallback hiện tại của bot khi AI lỗi có dẫn link `.../tasks/new`: hiện trang này tạo task vào **localStorage** chứ chưa vào Google Sheet. Đây là việc nối API tổng thể của UI (thuộc quyết định **D9**), không nên lén sửa trong PR liên kết Zalo.
5. `src/components/crowflow/api.ts` đã có sẵn các hàm gọi API thật: `login(loginValue, password)`, `register(input)`, `logout()`, `getMe()`, `getUsers()`, `createTask({ title, assignee, deadline })` — bên trong `requestApi` đã đặt `credentials: 'include'` và unwrap `payload.data`. **Lưu ý:** các hàm này chỉ gọi API thật khi `NEXT_PUBLIC_UI_MOCK === 'false'`; nếu cờ này là `'true'` chúng chạy mock riêng của `api.ts` (không tạo cookie). Vì vậy:
   - Khi chạy full backend thật: đặt `NEXT_PUBLIC_UI_MOCK=false` (sau khi Huy đã kiểm tra các màn dùng `api.ts`).
   - Hoặc đối với riêng các component Liên kết Zalo / chọn ngưởi xác nhận: gọi thẳng `fetch('/api/...', { credentials: 'include' })` để **không bị cờ `NEXT_PUBLIC_UI_MOCK` chuyển nhầm sang mock cục bộ**.

### 2.5. Auth API và session thật đã có sẵn (Kiên làm — chỉ cần dùng lại, không sửa)

| Route / hàm | Input | Kết quả thành công | Ghi chú |
|---|---|---|---|
| `POST /api/auth/register` | `{ username, email, password, displayName }` | `201 { ok: true, data: { user } }` + header `Set-Cookie` | Tự set `role: "member"`, `zaloId: ""`; trùng `username`/`email`/`displayName` → `409 CONFLICT` |
| `POST /api/auth/login` | `{ login, password }` (`login` là username **hoặc** email) | `200 { ok: true, data: { user } }` + `Set-Cookie` | Sai thông tin → `401 UNAUTHORIZED`; tài khoản mock cũ `passwordHash` rỗng cũng bị từ chối |
| `POST /api/auth/logout` | Không cần body | Xóa cookie phiên | Dùng khi đổi tài khoản liên kết |
| `GET /api/auth/me` | Cookie `crowflow_session` | `200 { ok: true, data: { user } }` | Chưa đăng nhập → `401 UNAUTHORIZED` |
| `GET /api/auth/users` | Cookie của admin | `200 { ok: true, data: { users } }` | Member gọi → `403 FORBIDDEN` |
| `getCurrentUser(request)` (`src/lib/auth/session.ts`) | `Request` có cookie | `Promise<User \| null>` (đã loại `passwordHash`) | Verify JWT bằng `jose`, lấy `sub` → `userId` số, tra `store.listUsers()` theo `user.id` |

Các chi tiết kỹ thuật hữu ích:
- Cookie `crowflow_session` có `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 7 ngày, thêm `Secure` khi `NODE_ENV === "production"`. Frontend cùng origin gọi `fetch` là trình duyệt tự đính kèm cookie.
- `src/lib/auth/http.ts` đã export sẵn `okResponse(data, status, extraHeaders?)`, `errorResponse(status, code, message)`, `parseJsonBody(request)` và kiểu `AuthErrorCode` gồm `"BAD_REQUEST" | "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "INTERNAL_ERROR"`.
  - Route mới của Dũng **có thể import trực tiếp** các helper này (import không vi phạm vùng sở hữu vì không sửa file Kiên), giúp response bám đúng chuẩn `ApiResponse<T>` và có sẵn cả mã `CONFLICT` (409) cho lỗi trùng `zaloId`.
- Về `SESSION_SECRET`: `session.ts` đọc `SESSION_SECRET` khi gọi hàm ký/verify (không throw lúc import module). Nếu thiếu mà `NODE_ENV === "production"` và `USE_MOCK !== "true"` thì hàm ném lỗi; môi trường dev/mock dùng secret fallback nội bộ. Vì vậy Production chạy thật **bắt buộc đặt `SESSION_SECRET` trên Vercel**.

### 2.6. Các cờ môi trường và nơi lưu dữ liệu khi chạy

- `USE_MOCK` (server): `src/lib/store.ts` trả `mockStore` nếu `USE_MOCK === "true"`, ngược lại trả `sheetStore`. File `src/lib/store.ts` không cần sửa gì thêm khi ta thêm method vào `Store` vì cả `mockStore` lẫn `sheetStore` đều được gán kiểu `: Store`.
- **`USE_MOCK=true` và `mockStore` dùng `globalThis.db`:**
  - Trên máy local (`next dev` một tiến trình Node): route `/api/zalo/link` và webhook `/api/zalo/webhook` **dùng chung một `db` trong RAM** → có thể test end-to-end ngay trên local mà chưa cần Google Sheet thật. Mock hiện có `dung` (id `1`, `admin`, `zaloId: "zalo-admin"`) và `minh` (id `2`, `member`, `zaloId: ""`), mật khẩu demo của cả hai là `itsc2026` (đã băm bcrypt trong `src/mocks/data.ts`).
  - Trên Vercel serverless nhiều instance: mỗi instance có RAM riêng và RAM reset khi instance khởi động lại → **không dùng `USE_MOCK=true` để lưu liên kết thật lâu dài**. Production thật cần `USE_MOCK=false` + cấu hình Google Sheets (`GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`) + `SESSION_SECRET` đầy đủ.
- `NEXT_PUBLIC_UI_MOCK` (client, phải có ở build time vì là biến `NEXT_PUBLIC_*`): chỉ ảnh hưởng các hàm trong `src/components/crowflow/api.ts`. Đổi cờ này trên Vercel cần **Redeploy** mới có hiệu lực trên bundle client.

---

## 3. Nguyên tắc dữ liệu và bảo mật chung

1. **Một nguồn dữ liệu duy nhất là `Users` qua `Store`.** Không tạo bảng/bộ nhớ persist riêng kiểu `{ displayName → zaloId }`.
   - Trong mỗi lần xử lý tin nhắn, gọi `users = await store.listUsers()` rồi dựng index **tạm trong phạm vi request**:
     - danh sách user khớp `zaloId` (để phát hiện cả trường hợp Sheet bị điền tay trùng `zalo_id`);
     - `byUsername` (chuỗi `username` thường → `User`);
     - `byDisplayName` (`displayName` chuẩn hóa → `User[]`).
   - Quy mô CLB vài chục/vài trăm thành viên thì `listUsers()` mỗi tin nhắn là đủ nhẹ và luôn lấy `role` mới nhất (không bị cache quyền admin cũ sau khi bị thu hồi trên Sheet). Không cache dài hạn `role` trong RAM serverless.
2. **Liên kết chỉ thay đổi `zalo_id`**, tuyệt đối không sửa `role`, `username`, `email`, `displayName`, `passwordHash`.
3. **Role luôn lấy từ `Users.role` trong store**, không lấy từ nội dung chat, tên Zalo, `display_name` Zalo, hay localStorage trình duyệt.
4. **Một `zaloId` không rỗng chỉ thuộc tối đa một `User`:**
   - `""` (chuỗi rỗng sau `trim()`) = chưa liên kết / đã hủy liên kết; nhiều user được phép cùng rỗng.
   - Nếu `zaloId` non-empty đã thuộc user khác → từ chối ghi mới, không tự đá user cũ ra khỏi liên kết.
5. **Xử lý an toàn khi Sheet đã bị điền tay trùng `zalo_id`:** nếu có **từ 2 user trở lên** cùng non-empty `zaloId` trùng `senderZaloId` thì không chọn đại ngưởi đầu tiên. Từ chối hành động nhạy cảm và trả câu báo dữ liệu lỗi (`Zalo ID này đang được gán trùng cho nhiều tài khoản trong danh sách, vui lòng nhờ admin kiểm tra lại cột zalo_id trên Sheet.`). Điều này tránh lỗi leo quyền nếu vô tình gán chung Zalo ID cho một admin và một member.
6. **Bảo mật secret, mật khẩu và log:**
   - Không bao giờ trả `passwordHash` trong bất kỳ response hay log nào (chỉ trả `User` đã loại secret).
   - Không hardcode secret, không commit `.env.local` hay key thật, không thêm secret vào biến `NEXT_PUBLIC_*`.
   - Không log nguyên văn mã liên kết (`link <mã>`), token chọn ngưởi, `GOOGLE_PRIVATE_KEY`, `ZALO_BOT_TOKEN`, `SESSION_SECRET`. Webhook hiện tại chỉ log metadata (`event_name`, `message_id`, `chat_id`, `text_length`) — giữ nguyên cách này.
   - Ký và verify bằng HMAC-SHA256 (`node:crypto`) và so sánh bằng `timingSafeEqual` **sau khi kiểm tra hai buffer cùng độ dài** (giống pattern đang có trong `webhook/route.ts`). Route sử dụng `node:crypto` khai báo thêm `export const runtime = "nodejs";`.

---

## 4. Thiết kế chi tiết Cách 3 — liên kết Zalo bằng mã lấy từ web

### 4.1. Luồng ngưởi dùng end-to-end (giống nhau cho admin và member)

1. User đăng nhập tài khoản CrowFlow thật trên web (tài khoản đã nằm trong tab `Users` của Sheet hoặc `mockStore` khi test local), có cookie HttpOnly `crowflow_session`.
2. User mở khu vực **“Liên kết Zalo”** (đề xuất thêm 1 section/card trong trang có sẵn `/settings`, hoặc menu cá nhân — Huy quyết định vị trí cụ thể) và bấm **“Tạo mã liên kết”**.
3. Web gọi `POST /api/zalo/link` (cookie tự gửi kèm). Server dùng `getCurrentUser(request)` lấy `user.id` (số) thật và trả mã có hạn. UI hiển thị:
   - mã liên kết + nút **Sao chép**;
   - thởi điểm hết hạn (mặc định **10 phút**) hoặc đồng hồ đếm ngược;
   - cảnh báo rõ: *“Chỉ bạn được giữ mã này. Hãy mở **chat riêng với bot CrowFlow** và gửi đúng nội dung `link <mã>` từ **Zalo của chính bạn**. Không gửi nhờ ngưởi khác và không dán mã vào nhóm.”*;
   - trạng thái liên kết hiện tại lấy từ `GET /api/auth/me` (`Chưa liên kết` nếu `zaloId === ""`, `Đã liên kết` nếu `zaloId !== ""` — không bắt buộc hiển thị nguyên `zaloId` trên màn hình chính, có thể che bớt) và nút **“Hủy liên kết Zalo”**.
4. User mở chat riêng với bot và gửi: `link ZL1.<...>.<...>`.
5. Zalo gọi webhook → webhook chuyển `IncomingMessage` vào `handleChatMessage` như hiện tại.
6. `handleChatMessage` nhận diện lệnh `link` **ở ngay đầu hàm**, trước khi kiểm tra quyền admin, trước khi đọc `Pending` và trước khi gọi Gemini; chạy thuật toán ở mục 4.5 rồi trả câu phản hồi qua webhook.
7. Sau khi bot báo thành công, user quay lại web bấm **“Làm mới trạng thái”** (hoặc trang tự polling `GET /api/auth/me` mỗi vài giây trong lúc đang chờ liên kết) để thấy trạng thái chuyển thành `Đã liên kết`.

### 4.2. Điều kiện tiên quyết: phải có cookie phiên thật trên trình duyệt

Backend đã sẵn sàng (`POST /api/auth/login`, `getCurrentUser`), nhưng như mục 2.4 đã phân tích, `AuthCard` hiện đang dùng `useAppStore().login` nên **không tạo cookie `crowflow_session`**. Nếu chỉ thêm nút “Tạo mã liên kết” gọi `POST /api/zalo/link` thì API sẽ luôn trả **401**.

Hai cách xử lý để trưởng nhóm chọn ở **D5**:

#### Phương án D5-B — Card Liên kết Zalo tự xử lý đăng nhập API thật (khuyên làm trước để chạy được nhanh, ít xung đột code Huy)

Trong component `ZaloLinkCard` (mới, thuộc vùng Huy, đặt ở `/settings`):

1. Khi mount, gọi `GET /api/auth/me` bằng `fetch` (hoặc `getMe()` của `api.ts` khi `NEXT_PUBLIC_UI_MOCK=false`):
   - Nếu `200`: đang có phiên thật → hiển thị tên/`username`/`role` thật của `data.user`, trạng thái `zaloId` và nút tạo mã/hủy.
   - Nếu `401`: hiển thị form nhỏ **“Đăng nhập tài khoản CrowFlow để liên kết Zalo”** gồm `login` (username hoặc email) + `password` (có link sang `/register` nếu chưa có tài khoản).
2. Submit form gọi thẳng `fetch('/api/auth/login', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, password }) })`.
   - Thành công → server đã set cookie `crowflow_session`; UI lưu `data.user` vào state của card và cho bấm tạo mã.
   - Thất bại → hiển thị `error.message` từ response, không lưu mật khẩu vào localStorage.
3. Ưu điểm: **không đụng `store.tsx`/`AuthCard`**, không phụ thuộc cờ `NEXT_PUBLIC_UI_MOCK`, chạy được ngay cả khi phần còn lại của UI vẫn đang chạy mock localStorage. Server vẫn bảo mật tuyệt đối vì quyền nằm ở cookie HttpOnly do chính `/api/auth/login` cấp.
4. Điểm cần Huy chú ý về UX: nếu user đã “đăng nhập” bằng `store.tsx` ở localStorage nhưng chưa đăng nhập phiên thật, card sẽ yêu cầu đăng nhập lại một lần nữa để lấy cookie thật — cần ghi chú nhỏ giải thích cho user (“Đăng nhập xác minh để liên kết với tài khoản trên hệ thống”).

#### Phương án D5-A — Nối luồng đăng nhập chính của UI sang API thật (khuyên cho lâu dài, làm dứt điểm)

Khi `NEXT_PUBLIC_UI_MOCK === 'false'`, Huy nối `AuthCard` và `store.tsx` sang `api.ts` (`login`, `register`, `logout`, `getMe`), đồng bộ `currentUser` từ backend thay vì so mật khẩu localStorage. Khi đó user đăng nhập hoặc đăng ký trên web là có ngay cookie `crowflow_session`.

Lưu ý phạm vi của D5-A:
- Vì `store.tsx` có kiểu `User` (`id: string`, `name`, `position`, `password`, …) rộng hơn `User` contract, D5-A đụng nhiều chỗ trong `store.tsx` và các màn hình dùng `currentUser`/`clubMembers`. Nên tách thành **PR riêng của Huy** hoặc phối hợp kỹ, tránh nhét chung vào PR liên kết Zalo gây khó review và dễ xung đột.
- Nếu chọn D5-B để chạy trước, sau này làm D5-A xong thì `ZaloLinkCard` vẫn hoạt động bình thường (vì khi đã có cookie thật, bước kiểm tra `GET /api/auth/me` sẽ pass ngay và không hiện form đăng nhập phụ). Hai phương án này **không mâu thuẫn nhau**.

`【Trưởng nhóm chốt D5: 】`

### 4.3. Thiết kế mã liên kết và module dùng chung (vùng Dũng `src/lib/zalo/`)

Đề xuất dùng **mã tự chứa dữ liệu đã ký (stateless HMAC token)** — không cần lưu bảng mã, không cần RAM dùng chung, chạy đúng trên serverless nhiều instance:

- Payload JSON:
  ```json
  { "v": 1, "typ": "zalo-link", "userId": 2, "exp": 1767080400 }
  ```
  - `userId`: `User.id` kiểu **number** lấy từ `getCurrentUser` ở server (không nhận từ body client).
  - `exp`: Unix timestamp **giây** (`Math.floor(Date.now() / 1000) + ttlSeconds`).
  - Có thể thêm `jti` ngẫu nhiên (`randomBytes(8).toString("base64url")`) để hai lần bấm tạo mã không sinh chuỗi giống hệt nhau.
- Chuỗi hiển thị cho user:
  `ZL1.<base64url(JSON payload)>.<base64url(HMAC-SHA256 chữ ký)>`
  - Chỉ chứa ký tự `[A-Za-z0-9._-]` nên an toàn khi copy, khi đặt vào URL query (`encodeURIComponent` vẫn nên dùng), không dính khoảng trắng.
  - Dài khoảng 90–120 ký tự — thiết kế cho **bấm Copy rồi dán**, không thiết kế để gõ tay.
  - **Vì sao không dùng mã 6 số?** Mã 6 số không thể tự chứa `userId` và chữ ký chống giả mạo; muốn mã 6 số phải có kho lưu tra cứu phía server + giới hạn số lần thử sai (chống brute-force), làm phát sinh tab/bảng và phức tạp serverless. Mã ký dài kèm nút Copy tránh được toàn bộ vấn đề đó.
- Secret ký mã:
  - Đề xuất mặc định: biến môi trường mới `ZALO_LINK_SECRET` (thêm dòng `ZALO_LINK_SECRET=` vào `.env.example`, tuyệt đối không điền giá trị thật vào git).
  - **Không hardcode secret fallback** cho tính năng ký mã này. Khi thiếu secret:
    - Không throw lúc import file/module (để `next build` và CI chạy bình thường khi chưa có `.env.local`).
    - API tạo mã trả `500 INTERNAL_ERROR` kèm thông báo *“Chức năng liên kết Zalo chưa được cấu hình secret trên máy chủ.”*
    - Hàm verify trả kết quả lỗi (`null`/`ok: false`), bot trả câu thông báo tính năng tạm chưa khả dụng thay vì ném lỗi ra ngoài.

**Chữ ký hàm đề xuất export từ `src/lib/zalo/linkToken.ts`** (để Dũng viết một lần, Duyên import dùng chung ở D7 — tên cụ thể có thể do trưởng nhóm chỉnh):

```ts
// Các tên dưới đây là ĐỀ XUẤT MỚI, chưa tồn tại trong code hiện tại.

export type ZaloLinkVerifyResult =
  | { ok: true; userId: number }
  | { ok: false; reason: "INVALID" | "EXPIRED" | "NOT_CONFIGURED" };

export function createZaloLinkToken(
  userId: number,
  ttlSeconds?: number // mặc định 600 giây (10 phút)
): { ok: true; token: string; expiresAt: string } | { ok: false; reason: "NOT_CONFIGURED" };

export function verifyZaloLinkToken(token: string, nowMs?: number): ZaloLinkVerifyResult;

/**
 * Bóc tách lệnh link từ text Zalo (đã cắt khoảng trắng).
 * Trả về chuỗi mã nếu text khớp lệnh link; trả "" nếu gõ lệnh link nhưng thiếu mã;
 * trả null nếu KHÔNG phải lệnh link (để chat handler đi tiếp luồng bình thường).
 */
export function parseZaloLinkCommand(text: string): string | null;
```

Lưu ý về `parseZaloLinkCommand`:
- Nhận diện từ đầu tiên là `link` (không phân biệt hoa thường), cách nhau bởi khoảng trắng, phần còn lại là mã (`parts.length === 2`). Không chấp nhận thừa chữ lung tung sau mã (nếu dài quá thì từ chối rõ ràng).
- Ở MVP hướng dẫn gửi **chat riêng** nên `text` là `link <mã>` sạch. Nếu thực tế test trong nhóm thấy `text` có kèm chuỗi `@<tên bot>` ở đầu/cuối thì bổ sung bỏ token mention của bot trong hàm `parseZaloLinkCommand` này và có unit test kèm theo — không rải logic lọc `@bot` ở nhiều file.
- Mọi thao tác đọc biến môi trường (`process.env.ZALO_LINK_SECRET` hoặc secret đã chốt) nên nằm **trong hàm**, không đọc rồi throw ngay tại top-level module.

### 4.4. Chống ghi đè, tính idempotent và giới hạn chống phát lại (replay) cần nói thẳng

Mã HMAC stateless có chữ ký và hạn dùng, nhưng **không tự biết đã từng được dùng hay chưa** nếu không lưu `jti` vào đâu đó. Để **không phải thêm tab/bảng lưu trạng thái**, ta áp dụng 3 quy tắc nghiệp vụ khiến việc gửi lại mã trở nên vô hại:

1. **Idempotent khi cùng ngưởi gửi lại:** user đích đang có `zalo_id === senderZaloId` (Zalo ID của chính ngưởi vừa gửi mã) → trả thành công `“Zalo của bạn đã được liên kết với tài khoản này rồi.”`, không ghi đè gì thêm.
2. **Không tự ghi đè liên kết đang có sang Zalo khác:** user đích đang có `zalo_id` **khác rỗng và khác `senderZaloId`** → từ chối, hướng dẫn bấm **“Hủy liên kết Zalo”** trên web trước rồi lấy mã mới.
3. **Không chiếm Zalo ID của tài khoản khác:** `senderZaloId` đang thuộc một `userId` khác với `userId` trong mã → từ chối (`409 CONFLICT` ở API, hoặc câu báo trùng ở bot), không tự gỡ user cũ.

Nhờ quy tắc 2, **sau khi user đã liên kết thành công**, ngưởi khác có copy được mã cũ trong thởi gian còn lại cũng **không thể chiếm hoặc đổi liên kết** của user đó.

**Rủi ro còn lại (bắt buộc thông báo rõ cho trưởng nhóm và user):**
- Nếu mã bị lộ **trước lần sử dụng đầu tiên** (ví dụ user dán vào nhóm chat chung), ngưởi khác giữ mã đó có thể gửi `link <mã>` từ **Zalo của họ** cho bot trong vòng 10 phút. Khi đó bot lấy `from.id` của ngưởi gửi mã (là kẻ xấu) và ghi vào tài khoản user — tức tài khoản user bị gắn nhầm sang Zalo của ngưởi khác cho tới khi user bấm Hủy liên kết trên web.
- Mức độ ảnh hưởng được giới hạn bởi: kẻ lạ dù có gắn Zalo mình vào tài khoản admin thì cũng chỉ giao được việc nếu họ đọc được mã và gửi từ Zalo đã bị gắn đó — nên rủi ro này **thật sự nguy hiểm nếu mã của admin bị lộ trước khi dùng**. Vì vậy bắt buộc phải có:
  1. Cảnh báo đậm trên UI: **gửi ở chat riêng với bot, không gửi vào nhóm, không gửi cho ngưởi khác**.
  2. TTL ngắn (10 phút) và mã không tự ghi đè liên kết đã có.
  3. Nút **“Hủy liên kết Zalo”** luôn sẵn trên web để thu hồi ngay nếu nghi ngờ bị lộ mã.
- Nếu trưởng nhóm yêu cầu “một mã chỉ dùng được đúng một lần tuyệt đối (one-time)”, bắt buộc phải lưu trạng thái `jti` đã dùng vào nơi bền vững dùng chung các serverless instance (Google Sheet hoặc store ngoài) → làm tăng phức tạp và số lần ghi Sheet. Đề xuất **không làm one-time bằng lưu `jti` trong đợt đầu**, chấp nhận mô hình “TTL ngắn + chặn ghi đè + hủy trên web”.

`【Trưởng nhóm ghi nhận/điều chỉnh mức chấp nhận rủi ro replay: 】`

### 4.5. Thuật toán xử lý `link <mã>` khi bot nhận tin nhắn

Vị trí gọi: ngay đầu `try` trong `handleChatMessage` (vùng Duyên sửa), **trước** bước kiểm tra admin và **trước** khi đọc/xử lý `Pending`.

Các bước:
1. `const senderZaloId = msg.senderZaloId.trim();` Nếu `senderZaloId === ""` → trả lỗi chung thân thiện, không xử lý liên kết.
2. Gọi `const linkArg = parseZaloLinkCommand(msg.text);`
   - Nếu `linkArg === null` → **không phải lệnh link**, chuyển sang luồng xử lý thường ở mục 4.9.
   - Nếu `linkArg === ""` → trả hướng dẫn: `Bạn chưa nhập mã liên kết. Cú pháp: link <mã>. Hãy lấy mã ở trang cài đặt trên web và gửi trong chat riêng với bot nhé.` Kết thúc (không gọi AI, không đụng `Pending`).
3. Gọi `const verified = verifyZaloLinkToken(linkArg);`
   - `reason === "NOT_CONFIGURED"` → trả `Tính năng liên kết Zalo chưa được cấu hình đầy đủ trên hệ thống, bạn vui lòng báo admin.`
   - `reason === "INVALID"` → trả `Mã liên kết không hợp lệ. Bạn hãy kiểm tra lại và sao chép đầy đủ mã từ web rồi gửi lại nhé.`
   - `reason === "EXPIRED"` → trả `Mã liên kết đã hết hạn. Bạn hãy bấm tạo mã mới trên web rồi gửi lại nhé.`
4. Lấy `users = await store.listUsers()` (bọc `try/catch` để nếu lỗi mạng/Sheet thì trả thông báo lỗi hệ thống thân thiện, không báo thành công giả).
   - Tìm `targetUser = users.find(u => u.id === verified.userId)` → nếu không có: trả `Không tìm thấy tài khoản nhận liên kết trong danh sách thành viên.`
   - Lọc `zaloOwners = users.filter(u => u.zaloId.trim() !== "" && u.zaloId.trim() === senderZaloId)`:
     - Nếu `zaloOwners.some(u => u.id !== targetUser.id)` → trả `Zalo này đang được liên kết với một tài khoản CrowFlow khác. Bạn hãy hủy liên kết ở tài khoản cũ trước rồi thử lại.` (Kể cả khi `zaloOwners` có từ 2 phần tử cùng `senderZaloId` thì điều kiện này cũng chặn an toàn.)
5. Kiểm tra trạng thái của `targetUser`:
   - Nếu `targetUser.zaloId.trim() === senderZaloId` → idempotent: trả `Zalo của bạn đã được liên kết với tài khoản ${targetUser.displayName} (${targetUser.username}, quyền: ${targetUser.role}).`
   - Nếu `targetUser.zaloId.trim() !== ""` (và đã khác `senderZaloId` ở trên) → trả `Tài khoản ${targetUser.username} đang liên kết với một Zalo ID khác. Hãy bấm "Hủy liên kết Zalo" trên web rồi lấy mã mới để đổi Zalo.`
6. Gọi `const saved = await store.setUserZaloId(targetUser.id, senderZaloId);`
   - Nếu `saved` là `null` (hoặc theo kiểu kết quả đã chốt ở D3 là lỗi — do race condition vừa có ngưởi khác liên kết mất `zaloId` hoặc `userId` bị xóa giữa chừng) → trả câu thông báo thử lại/hủy trên web tương ứng, không ném lỗi làm sập luồng.
   - Nếu thành công, trả lởi phân biệt rõ quyền:
     - Khi `saved.role === "admin"`: `Đã liên kết Zalo với ${saved.displayName} (${saved.username}), quyền: admin. Bạn có thể giao việc qua bot và trả lởi y/n để xác nhận.`
     - Khi `saved.role === "member"`: `Đã liên kết Zalo với ${saved.displayName} (${saved.username}), quyền: member. Bot đã nhận diện được bạn; hiện tính năng giao việc qua bot chỉ dành cho admin.`
7. Lệnh `link` **không** đọc/sửa/xóa `Pending` của `senderZaloId`. Nếu trước đó admin đang có một việc chờ `y/n` thì sau khi liên kết xong, việc chờ đó vẫn giữ nguyên.

### 4.6. Hủy liên kết, đổi Zalo và setup lại khi core team đổi admin

Vì Cách 3 xác thực quyền bằng đăng nhập web nên **không cần `ZALO_SETUP_SECRET` trong lệnh chat**:

- **Tự hủy liên kết Zalo của chính mình (mọi user, kể cả member):**
  - Bấm “Hủy liên kết Zalo” trên web → gọi `DELETE /api/zalo/link` → server lấy `user.id` từ cookie và gọi `store.setUserZaloId(user.id, "")`.
  - Sau khi hủy, Zalo cũ nhắn cho bot sẽ được xử lý như ngưởi chưa liên kết (không còn nhận diện là tài khoản đó). Muốn liên kết Zalo mới: bấm lấy mã mới → gửi từ Zalo mới.
- **Admin reset/hủy liên kết giúp thành viên hoặc admin khác (đề xuất nên có cho tình huống đổi quản trị viên):**
  - Dùng `DELETE /api/zalo/link?userId=<số>`; server kiểm tra `getCurrentUser(request)` tồn tại và `role === "admin"` mới được hủy hộ `userId` khác (member chỉ được hủy chính mình — nếu member gọi `?userId=` của ngưởi khác thì trả `403 FORBIDDEN`).
  - UI nơi đặt nút reset này: nếu Huy đã sẵn sàng nối dữ liệu thật thì đặt trong trang `/admin/users` (gọi danh sách thật từ `GET /api/auth/users` để lấy `id: number` và `zaloId` thật); nếu chưa muốn đụng `AdminManagementView` (đang chạy localStorage) thì tách một **panel nhỏ “Trạng thái liên kết Zalo thật”** dùng API thật ngay dưới/trên trang admin — tránh nút bấm vào danh sách mock localStorage rồi gửi nhầm `userId` chuỗi.
  - Thao tác hủy chỉ xóa `zalo_id` về `""`, **không** thay đổi `role` trên Sheet.
- **Kịch bản core team đổi admin (đúng Tài liệu 1 mục d5):**
  1. Ngưởi được bổ nhiệm đăng ký tài khoản trên web (hoặc đã có sẵn tài khoản `role: "member"`).
  2. Ngưởi có quyền chỉnh sửa Google Sheet đổi ô `role` của ngưởi đó thành `admin` (hiện Tài liệu 1 quy định cấp admin trên Sheet; `updateUserRole` trong `store.tsx` chỉ đổi localStorage nên **không** thay thế bước này cho backend).
  3. Admin mới **đăng nhập web bằng tài khoản của mình** (để lấy cookie `crowflow_session` thật) → lấy mã liên kết → gửi `link <mã>` từ Zalo của admin mới. Bot ghi `zalo_id` và xác nhận `quyền: admin` vì `role` đã là `admin` trong `Users`.
  4. Nếu muốn thu hồi khả năng giao việc qua bot của admin cũ: dùng `DELETE /api/zalo/link?userId=<id_admin_cũ>` (admin mới gọi) hoặc đặt `zalo_id` của admin cũ thành rỗng trên Sheet. Nếu muốn thu hồi cả quyền admin trên web lẫn Sheet thì đổi `role` của admin cũ thành `member` trên Sheet.
  5. **Cứu cánh khi mất toàn bộ admin Zalo và không ai đăng nhập được web bằng tài khoản admin:** ngưởi có quyền chỉnh sửa Google Sheet điền `zalo_id` cho một admin (hoặc xóa `zalo_id` lỗi) trực tiếp trên Sheet; sau đó dùng lại luồng web bình thường. Không cần mở cửa lệnh chat reset bằng secret gửi qua Zalo (tránh nguy cơ lộ secret trong tin nhắn).

### 4.7. Thay đổi cần thiết ở `Store` và hai implementation (cần mở khóa D3/D10)

#### A. `src/contracts/types.ts` (KHÓA — chỉ thêm 1 dòng vào `interface Store` nếu chốt kiểu `User | null`)

```ts
// Thêm vào trong interface Store (đề xuất mặc định D3):
setUserZaloId(userId: number, zaloId: string): Promise<User | null>;
```

- Quy ước trả về:
  - Thành công → trả `User` mới nhất đã loại `passwordHash` (có thể tìm lại row và trả qua `hideSecret(parseUserRow(row))` để chắc chắn khớp dữ liệu Sheet sau khi `save()`).
  - Trả `null` khi:
    - Không có user nào có `id === userId`.
    - `cleanZaloId` khác rỗng và đã tồn tại ở **một user khác** (`cleanZaloId` đã được `trim()`, nên `""` không bị coi là trùng).
- Không cần thêm type/interface mới vào `src/contracts/types.ts` → diff file KHÓA nhỏ nhất có thể (chỉ 1–3 dòng gồm comment ngắn).
- Nếu trưởng nhóm chọn phương án `{ ok, reason }` ở D3 thì thêm kiểu trả về tương ứng và giữ logic nguyên tắc như trên.

#### B. `src/mocks/mockStore.ts` (KHÓA — thêm method vào object `mockStore`)

- Dùng sẵn mảng `db.users` và helper `hide` có sẵn trong file.
- Logic:
  1. `const clean = zaloId.trim();`
  2. Tìm `u = db.users.find(x => x.id === userId)` → không có thì `return null`.
  3. Nếu `clean !== ""` và `db.users.some(x => x.id !== userId && x.zaloId.trim() === clean)` → `return null`.
  4. `u.zaloId = clean; return hide(u);` (trả bản sao sạch `passwordHash` — lưu ý `hide` hiện trả object mới `{ ...u }` sau khi destructuring nên an toàn, nhưng nên trả `{ ...hide(u) }` hoặc `hide({ ...u })` cho chắc chắn không lộ tham chiếu bị sửa ngoài).

#### C. `src/lib/sheets/sheetStore.ts` (vùng **Kiên** — thêm method vào object trả về của `createSheetStore`)

Dùng đúng các kiểu và helper đang có trong file (`SheetClient`, `TAB_USERS`, `parseUserRow`, `hideSecret`, `readCell`):
1. `const sheet = await client.getWorksheet(TAB_USERS);` rồi `const rows = await sheet.getRows();`
2. `const clean = zaloId.trim();`
3. Tìm row đích: duyệt `rows`, dùng `parseUserRow(row)` (đã xử lý chuẩn `id` dương và các trường bắt buộc) để lấy `parsed` — tìm `parsed && parsed.id === userId`. Nếu không thấy → `return null`.
4. Kiểm tra trùng: với các row khác (hoặc mọi row có `parsed.id !== userId`), nếu `clean !== ""` và `readCell(row, "zalo_id") === clean` → `return null`.
   - Lưu ý: nên kiểm tra cả các row mà `parseUserRow(row)` trả `null` (ví dụ thiếu email tạm thởi trên Sheet nhưng ô `zalo_id` đã ghi sẵn): dùng `readCell(row, "id") !== String(userId) && readCell(row, "zalo_id") === clean` để chặn trùng triệt để hơn.
5. Ghi đúng cột có sẵn: `targetRow.set("zalo_id", clean);` rồi `await targetRow.save();` (không thêm cột, không đổi tên header, không dùng `addRow`).
6. Đọc lại/trả `hideSecret` của bản ghi đã cập nhật (loại `passwordHash`).
7. **Unit test:** viết trong `src/lib/sheets/sheetStore.test.ts` (vùng Kiên) bằng cách tạo `createSheetStore(fakeClient)` với `fakeClient` giả lập `getRows/set/save` giống các test đang có sẵn trong file — kiểm tra ghi mới, hủy (`""` cho nhiều user), chặn trùng, `NOT_FOUND` trả `null`, không lộ `passwordHash`.

> **Vì sao vẫn phải kiểm tra trùng ở bước 5 của `handleChatMessage` rồi lại kiểm tra trong `setUserZaloId`?**
> Để trả lởi thông báo cho ngưởi dùng rõ ràng ở tầng chat, đồng thởi lớp Store vẫn tự bảo vệ ràng buộc dữ liệu nếu có nơi khác gọi tới. Với Google Sheets, bước đọc và `row.save()` vẫn là hai lời gọi mạng riêng (không có transaction), nhưng thao tác liên kết là thao tác hiếm và bị chặn ghi đè nên rủi ro race thực tế rất thấp và hậu quả không leo quyền (chỉ báo lỗi/thử lại).

#### D. `src/lib/store.ts` và `src/app/api/zalo/webhook/route.ts`

- `src/lib/store.ts` chỉ trả `mockStore` hoặc `sheetStore` với kiểu `Store`: khi cả hai object đã bổ sung `setUserZaloId` thì TypeScript tự thỏa mãn `Store` — **không cần sửa file này**.
- `src/app/api/zalo/webhook/route.ts` đã truyền đủ `senderZaloId`, `chatId`, `messageId`, `text` và truyền `getStore()` vào `handleChatMessage` — **dự kiến không cần sửa**. Chỉ kiểm tra lại nếu bộ tách lệnh cần thông tin gì ngoài `IncomingMessage` (MVP không cần).

### 4.8. API đề xuất trong vùng Dũng `src/app/api/zalo/link/route.ts`

Chỉ cần **1 file route mới** làm được cả tạo mã lẫn hủy liên kết (trạng thái hiện tại đọc lại qua `GET /api/auth/me` sẵn có nên không cần thêm `GET` ở đây):

File: `src/app/api/zalo/link/route.ts`
Khai báo đầu file:
```ts
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
```
Import dùng lại: `getCurrentUser` từ `@/lib/auth/session`, `getStore` từ `@/lib/store`, `okResponse`/`errorResponse`/`parseJsonBody` từ `@/lib/auth/http`, `createZaloLinkToken` từ `@/lib/zalo/linkToken`.

| Method | Đầu vào | Quyền trên server | Response thành công | Response lỗi |
|---|---|---|---|---|
| `POST /api/zalo/link` | Không cần body (bỏ qua body hoặc yêu cầu object rỗng nếu gửi lên) | `getCurrentUser(request)` phải tồn tại — **member lẫn admin đều được tạo mã cho chính mình** | `200 { ok: true, data: { code, expiresAt } }` (`code` là mã token, `expiresAt` là ISO string) | `401 UNAUTHORIZED` chưa đăng nhập; `500 INTERNAL_ERROR` thiếu `ZALO_LINK_SECRET` |
| `DELETE /api/zalo/link` | Không query `userId` (hoặc `userId` trùng đúng `user.id` của chính mình) | Đã đăng nhập (`getCurrentUser`) | `200 { ok: true, data: { user } }` với `user.zaloId === ""` | `401 UNAUTHORIZED`; `404 NOT_FOUND` không tìm thấy user; `500 INTERNAL_ERROR` nếu store thất bại ngoài dự kiến |
| `DELETE /api/zalo/link?userId=<số>` | Query `userId` là số nguyên dương hợp lệ | Chỉ `currentUser.role === "admin"` mới được hủy cho `userId` khác | `200 { ok: true, data: { user } }` | `400 BAD_REQUEST` (`userId` không phải số dương hợp lệ); `401 UNAUTHORIZED`; `403 FORBIDDEN` (member gọi cho ngưởi khác); `404 NOT_FOUND` |

Quy ước chung cho route:
- `POST` **không** nhận `userId` từ body/query để ai đang đăng nhập cũng chỉ tạo được mã cho chính tài khoản của phiên đó (tránh admin hay member tạo mã hộ tài khoản ngưởi khác rồi nhầm lẫn). Nếu muốn admin tạo mã hộ member thì phải thiết kế thêm flow khác và cảnh báo rõ — đề xuất **không làm**, vì mỗi ngưởi tự đăng nhập lấy mã của mình là an toàn và rõ ràng nhất.
- Khi gọi `store.setUserZaloId` để hủy mà trả `null` (trường hợp hiếm user biến mất khỏi Sheet giữa `getCurrentUser` và `setUserZaloId`): trả `404 NOT_FOUND`.
- Bọc `try/catch` xử lý lỗi đọc/ghi Google Sheet không lường trước → trả `500 INTERNAL_ERROR` với message chung chung (“Không thể xử lý liên kết lúc này, vui lòng thử lại.”), log lỗi kỹ thuật không kèm dữ liệu nhạy cảm.
- UI gọi các endpoint này nên dùng `fetch` trực tiếp với `credentials: "include"` (không phụ thuộc cờ `NEXT_PUBLIC_UI_MOCK` của `api.ts`), trừ khi cả nhóm đã thống nhất chạy full `NEXT_PUBLIC_UI_MOCK=false`.

### 4.9. Thứ tự xử lý mới đề xuất trong `handleChatMessage` (vùng Duyên)

Tóm tắt toàn bộ cây quyết định sau khi tích hợp liên kết và trùng tên (giữ tối đa hành vi cũ để không phá test):

```text
Bước 0: senderZaloId = msg.senderZaloId.trim(); nếu rỗng -> trả thông báo không hợp lệ.
Bước 1: linkArg = parseZaloLinkCommand(msg.text)
        - linkArg !== null -> chạy thuật toán mục 4.5 và return kết quả ngay
          (không đụng Pending, không gọi AI, không cần quyền admin).
        (Tùy chọn: hỗ trợ thêm lệnh "help" / "hướng dẫn" trả hướng dẫn liên kết Zalo ngắn gọn.)

Bước 2: users = await store.listUsers()
        Tìm tất cả user khớp zaloId non-empty === senderZaloId:
        - Nếu số user khớp > 1 (Sheet bị gán trùng zalo_id thủ công)
          -> trả cảnh báo lỗi dữ liệu trùng zalo_id, không thực hiện hành động nào.
        - sender = user khớp duy nhất (có thể role "admin" HOẶC "member"), hoặc undefined.

Bước 3: Nếu chưa tìm thấy sender (ngườii lạ / Zalo chưa liên kết)
        -> giữ định dạng chứa "Bạn chưa được cấp quyền" và "ID Zalo của bạn: <senderZaloId>"
           để PASS chat.test.ts kịch bản (a) và đúng Tài liệu 1, đồng thởi nối thêm câu hướng dẫn:
           "Bạn chưa được cấp quyền giao việc. ID Zalo của bạn: <id>. Nếu đã có tài khoản CrowFlow,
            hãy đăng nhập web và liên kết Zalo trong phần Cài đặt rồi thử lại nhé."

Bước 4: Nếu sender.role === "member" (đã liên kết đúng Zalo nhưng là member)
        -> nhận diện đúng danh tính, không cho giao việc (theo D8):
           "Chào <displayName> (<username>), Zalo của bạn đã liên kết với tài khoản member này.
            Bạn chưa được cấp quyền giao việc qua bot vì tính năng này chỉ dành cho admin."
           (Không gọi Gemini, không tạo Pending. Nếu sau này có lệnh member riêng thì thêm ở nhánh này.)

Bước 5: sender.role === "admin" -> chạy nguyên flow hiện tại:
        - getPending(senderZaloId) + lastWord "y"/"n" + xử lý y/n không có pending (Bước 2–4 cũ).
        - Kiểm tra msg.text rỗng, gọi extractTask(msg.text, nowIso), xử lý missing/ai_error (Bước 5–6 cũ).
        - Tìm ngưởi nhận theo quy tắc mới ở Mục 5 (ưu tiên username -> displayName, xử lý trùng tên).
        - Chỉ khi ra đúng 1 ngưởi nhận mới setPending và hỏi y/n (Bước 8 cũ).
```

Điểm hay của thứ tự trên:
- Ngưởi chưa liên kết vẫn nhận câu có `"Bạn chưa được cấp quyền"` và `ID Zalo của bạn:` → **không hỏng test kịch bản (a)**.
- Member đã liên kết được bot chào đúng tên, biết Zalo mình đã liên kết thành công, đồng thởi vẫn không được giao việc.
- Admin đã liên kết có đầy đủ trải nghiệm `y/n` như cũ. Admin mới chỉ cần `link` từ Zalo của mình là dùng ngay, không cần điền `zalo_id` tay trên Sheet.

`【Trưởng nhóm duyệt thứ tự và mẫu câu thông báo ở Mục 4.9: 】`

<!-- PART5 -->
