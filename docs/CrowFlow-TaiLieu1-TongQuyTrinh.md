# CrowFlow – Tài liệu 1: Tổng quy trình và cấu trúc dự án

Dành cho cả nhóm: Dũng, Huy, Duyên, Kiên. Đọc hết một lần trước khi gõ lệnh đầu tiên.

> **Khung ngày 1 đã có sẵn trong repo:** contract (`d1`), mock và 5 file tạm (`f`), `.env.example` (`d7`), thư viện đã cài. **Không tạo lại dự án, không chạy `create-next-app`.**
> Muốn biết mình bắt đầu ở đâu: đọc [README.md mục 2.1](../README.md#21-bắt-đầu-theo-vùng-của-mình), [AGENTS.md mục 4](../AGENTS.md#4-bản-đồ-vùng-làm-việc-ai-đọc-file-nào-sửa-file-nào) và Tài liệu 2 của mình.

---

## a) CrowFlow là gì?

CrowFlow giúp CLB ITSC giao việc và theo dõi việc.

- Admin (Core Team) nhắn bot Zalo, ví dụ: `@bot Minh làm slide khai mạc, hạn 20h thứ Sáu nhé`.
- AI tách ra: ai làm, làm gì, hạn khi nào.
- Bot hỏi lại. Admin trả lời `y` thì việc được lưu vào **Google Sheets** (bảng tính online của Google).
- Admin cũng có thể tạo việc trên web.
- Người nhận được email, làm xong thì nộp link. Admin duyệt.

```mermaid
flowchart TD
    A[Admin giao việc] -->|Nhắn bot| B[AI tách nội dung]
    A -->|Form web| S
    B --> C{Đủ thông tin?}
    C -->|Thiếu| D[Bot yêu cầu nhắn lại]
    C -->|Đủ| E{Admin trả lời y hay n}
    E -->|n| F[Hủy]
    E -->|y| S[(Google Sheet)]
    S --> G[Email cho người nhận]
    G --> H[Đang làm]
    H --> I[Nộp link, Chờ kiểm tra]
    I -->|Admin duyệt| J[Hoàn thành]
    I -->|Chưa đạt| H
```

### Quyền hạn

| Ai | Được làm gì |
|---|---|
| Admin (`admin`) | Tạo, sửa, xóa, duyệt task. Sửa trực tiếp trên Sheet |
| Người nhận task | Đổi task của mình sang "Đang làm" hoặc "Chờ kiểm tra", ghi tiến độ, nộp link |
| Thành viên khác (`member`) | Chỉ xem |

"Người nhận task" không phải một chức vụ. Đó là người có tên ở task đó.

---

## b) Công nghệ

| Công cụ | Giải thích |
|---|---|
| **Next.js** | Bộ khung làm web. Một dự án chứa cả giao diện lẫn phần xử lý phía sau (backend). |
| **TypeScript** | Ngôn ngữ lập trình có ghi rõ kiểu dữ liệu. Ghép sai kiểu thì máy báo lỗi sớm. |
| **Google Sheets** | Nơi lưu task và tài khoản. Admin nhìn và sửa được như Excel. |
| **Service account** | Tài khoản "robot" của Google. Web dùng nó để đọc, ghi Sheet. |
| **Apps Script** | Code chạy ngay trong Google. Dùng để gửi email và nhắc hạn. |
| **Zalo Bot API** | Cửa để chương trình nhận và gửi tin Zalo. Tính năng nhóm còn thử nghiệm. |
| **Gemini API** | AI của Google. Đọc tin nhắn và trả về dữ liệu có cấu trúc. |
| **Git, GitHub** | Git lưu lịch sử thay đổi. GitHub là nơi để code chung trên mạng. |
| **Vercel** | Đưa web lên mạng. Dùng gói miễn phí. |

> ⚠️ Gói miễn phí của AI có thể dùng nội dung bạn gửi để cải thiện sản phẩm của họ. Không gửi thông tin nhạy cảm khi test.

---

## c) Cây thư mục

```text
crowflow/
├── src/
│   ├── contracts/types.ts      # Quy ước chung. Dũng giữ, KHÓA sau ngày 1
│   ├── mocks/                  # Dữ liệu giả. Dũng giữ, KHÓA sau ngày 1
│   │   ├── data.ts
│   │   └── mockStore.ts
│   ├── app/
│   │   ├── layout.tsx          # Khung chung mọi trang. Huy
│   │   ├── globals.css         # Màu, chữ. Huy
│   │   ├── (web)/              # Các trang web. Huy
│   │   │   ├── page.tsx            # Danh sách task
│   │   │   ├── login/page.tsx      # Đăng nhập
│   │   │   ├── register/page.tsx   # Đăng ký
│   │   │   ├── tasks/new/page.tsx  # Tạo task
│   │   │   └── tasks/[id]/page.tsx # Chi tiết task
│   │   └── api/
│   │       ├── tasks/          # API task. Dũng
│   │       ├── zalo/webhook/   # Nơi Zalo gửi tin đến. Dũng
│   │       └── auth/           # API đăng ký, đăng nhập. Kiên
│   ├── components/             # Mảnh giao diện dùng lại. Huy
│   └── lib/
│       ├── store.ts            # Chọn Sheet thật hay giả. Dũng, KHÓA sau ngày 1
│       ├── zalo/               # Gửi tin Zalo. Dũng
│       ├── ai/                 # Gọi Gemini. Duyên
│       ├── chat/               # Luồng hỏi y/n. Duyên
│       ├── sheets/             # Đọc ghi Sheet. Kiên
│       └── auth/               # Mật khẩu, phiên đăng nhập. Kiên
├── apps-script/Code.gs         # (Kiên tạo ở tuần 3) Email và nhắc hạn
├── .env.local                  # Mật khẩu, khóa bí mật. KHÔNG đưa lên GitHub
├── .env.example                # Mẫu tên biến, không có giá trị thật. Dũng
└── package.json                # Danh sách thư viện. Dũng giữ và KHÓA, đổi phải báo cả nhóm
```

`[id]` nghĩa là "chỗ này thay bằng số", ví dụ `/tasks/15`. `(web)` chỉ để gom nhóm, không xuất hiện trong địa chỉ.

> Cây trên là bản rút gọn ngày 1; để xem toàn bộ file hiện có, chạy `find src -type f | sort`.

### Quy tắc vàng

1. **Chỉ sửa trong vùng của mình.**
2. Cần sửa vùng người khác thì nhắn người đó.
3. Ngày đầu, Dũng đã tạo khung, contract, mock và các file tạm (mục d1, f). Sau khi gửi lên, mỗi người tiếp quản vùng của mình. Dũng không quay lại sửa vùng người khác.
4. `apps-script/Code.gs` chưa có sẵn — Kiên tạo ở tuần 3 (mục e2). Không có `src/app/api/health/route.ts`, `supabase/`, `src/types/database.ts`.

---

## d) HỢP ĐỒNG (contract)

**Contract là luật. Muốn đổi phải báo cả nhóm và được đồng ý.**

### d1. Kiểu dữ liệu dùng chung: `src/contracts/types.ts`

```ts
export type Role = "admin" | "member";

export type TaskStatus = "Đã giao" | "Đang làm" | "Chờ kiểm tra" | "Hoàn thành";

export interface User {
  id: number;
  username: string;      // duy nhất, chữ thường, không dấu
  email: string;         // duy nhất
  displayName: string;   // duy nhất, ví dụ "Minh"
  role: Role;
  zaloId: string;        // rỗng nếu chưa khai
}

export interface UserWithSecret extends User {
  passwordHash: string;  // KHÔNG BAO GIỜ trả về trình duyệt
}

export interface Task {
  id: number;
  title: string;
  assignee: string;      // username người nhận
  deadline: string;      // "2026-12-31T20:00:00+07:00"
  status: TaskStatus;
  progressNote: string;
  submissionUrl: string;
  createdBy: string;     // username người giao
  createdAt: string;
}

export interface NewTask {
  title: string;
  assignee: string;
  deadline: string;
  createdBy: string;
}

export type TaskPatch = Partial<
  Pick<Task, "title" | "assignee" | "deadline" | "status" | "progressNote" | "submissionUrl">
>;

export interface Pending {
  senderZaloId: string;
  chatId: string;
  messageId: string;
  draft: NewTask;
}

/** Kiên viết bản thật. Dữ liệu giả cũng theo đúng mẫu này. */
export interface Store {
  listUsers(): Promise<User[]>;
  findUserByLogin(login: string): Promise<UserWithSecret | null>; // username hoặc email
  createUser(input: {
    username: string; email: string; displayName: string; passwordHash: string;
  }): Promise<User>;
  listTasks(): Promise<Task[]>;                 // không gồm task đã xóa
  getTask(id: number): Promise<Task | null>;
  createTask(input: NewTask): Promise<Task>;    // status = "Đã giao"
  updateTask(id: number, patch: TaskPatch): Promise<Task | null>;
  deleteTask(id: number): Promise<boolean>;     // đánh dấu xóa, không xóa dòng
  getPending(senderZaloId: string): Promise<Pending | null>;
  setPending(p: Pending): Promise<void>;        // ghi đè bản cũ của người đó
  clearPending(senderZaloId: string): Promise<void>;
}

export interface IncomingMessage {
  senderZaloId: string;
  chatId: string;
  messageId: string;
  text: string;
}

export type ExtractResult =
  | { ok: true; draft: { title: string; assigneeName: string; deadline: string } }
  | { ok: false; reason: "missing"; missing: ("title" | "assignee" | "deadline")[] }
  | { ok: false; reason: "ai_error" };

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
```

### d2. Các hàm nối giữa 4 phần

```ts
// Duyên viết, file src/lib/ai/extractTask.ts
export async function extractTask(text: string, nowIso: string): Promise<ExtractResult>

// Duyên viết, file src/lib/chat/handleChatMessage.ts. Trả về câu bot sẽ nhắn lại
export async function handleChatMessage(msg: IncomingMessage, store: Store): Promise<string>

// Dũng viết, file src/lib/zalo/sendMessage.ts
export async function sendZaloMessage(chatId: string, text: string): Promise<void>

// Kiên viết, file src/lib/sheets/sheetStore.ts
export const sheetStore: Store

// Kiên viết, file src/lib/auth/session.ts
export async function getCurrentUser(request: Request): Promise<User | null>

// Dũng viết ngày 1, file src/lib/store.ts
export function getStore(): Store   // USE_MOCK=true thì trả dữ liệu giả
```

### d3. Danh sách API

**API** là địa chỉ để giao diện gửi yêu cầu cho backend. `GET` là xem, `POST` là tạo, `PATCH` là sửa, `DELETE` là xóa. **JSON** là cách viết dữ liệu dạng `{"tên": "giá trị"}`.

Mọi câu trả lời có một trong hai dạng:

```json
{ "ok": true, "data": {} }
{ "ok": false, "error": { "code": "FORBIDDEN", "message": "Bạn không có quyền" } }
```

| Phương thức, đường dẫn | Ai gọi được | Dữ liệu vào | `data` trả ra | Mã lỗi | Chủ |
|---|---|---|---|---|---|
| POST `/api/auth/register` | Ai cũng được | username, email, password, displayName | `{user}` (201) | 400, 409 | Kiên |
| POST `/api/auth/login` | Ai cũng được | login, password | `{user}` | 400, 401 | Kiên |
| POST `/api/auth/logout` | Ai cũng được | không | `{}` (xóa cookie) | — | Kiên |
| GET `/api/auth/me` | Đã đăng nhập | không | `{user}` | 401 | Kiên |
| GET `/api/auth/users` | Admin | không | `{users}` | 401, 403 | Kiên |
| GET `/api/tasks` | Đã đăng nhập | không | `{tasks}` | 401 | Dũng |
| POST `/api/tasks` | Admin | title, assignee, deadline | `{task}` (201) | 400, 401, 403 | Dũng |
| GET `/api/tasks/[id]` | Đã đăng nhập | không | `{task}` | 401, 404 | Dũng |
| PATCH `/api/tasks/[id]` | Admin, người nhận | các trường của TaskPatch | `{task}` | 400, 401, 403, 404 | Dũng |
| DELETE `/api/tasks/[id]` | Admin | không | `{}` | 401, 403, 404 | Dũng |
| POST `/api/zalo/webhook` | Zalo | tin nhắn từ Zalo | `{"message":"Success"}` | 403 | Dũng |

Ý nghĩa mã: 200 thành công, 201 đã tạo, 400 dữ liệu sai, 401 chưa đăng nhập, 403 không có quyền, 404 không tìm thấy, 409 bị trùng.

| `error.code` | Đi với |
|---|---|
| `BAD_REQUEST` | 400 |
| `UNAUTHORIZED` | 401 |
| `FORBIDDEN` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |

**Ví dụ tạo task.** Gửi:

```json
{ "title": "Làm slide khai mạc", "assignee": "minh", "deadline": "2027-01-08T20:00:00+07:00" }
```

Nhận:

```json
{ "ok": true, "data": { "task": {
  "id": 15, "title": "Làm slide khai mạc", "assignee": "minh",
  "deadline": "2027-01-08T20:00:00+07:00", "status": "Đã giao",
  "progressNote": "", "submissionUrl": "",
  "createdBy": "dung", "createdAt": "2027-01-04T08:00:00+07:00"
} } }
```

**Ví dụ đăng nhập.** Gửi `{ "login": "minh", "password": "matkhau123" }`. Nhận:

```json
{ "ok": true, "data": { "user": {
  "id": 2, "username": "minh", "email": "minh@example.com",
  "displayName": "Minh", "role": "member", "zaloId": ""
} } }
```

Phiên đăng nhập lưu bằng **cookie** (mẩu dữ liệu trình duyệt tự giữ và tự gửi kèm).

**Ví dụ tin Zalo gửi đến:**

```json
{
  "event_name": "message.text.received",
  "message": {
    "message_id": "261de7b845d153890ac6",
    "chat": { "chat_type": "GROUP", "id": "abc123" },
    "from": { "id": "xyz789", "display_name": "Dung", "is_bot": false },
    "text": "@bot Minh làm slide khai mạc, hạn 20h thứ Sáu"
  }
}
```

Có thể Zalo bọc thêm một lớp `result` bên ngoài, nên code đọc `body.result ?? body`. Tuần 1 phải xem tin thật để xác nhận.

### d4. Luật chuyển trạng thái

| Từ | Sang | Ai | Điều kiện |
|---|---|---|---|
| Đã giao | Đang làm | Người nhận, Admin | |
| Đang làm | Chờ kiểm tra | Người nhận, Admin | Đã có link nộp |
| Chờ kiểm tra | Hoàn thành | Admin | |
| Chờ kiểm tra | Đang làm | Admin | Chưa đạt |

Admin được sửa mọi trường, kể cả đổi trạng thái tùy ý.

### d5. Cấu trúc Google Sheet

Tên tab và tên cột phải đúng từng chữ. Dòng 1 là tên cột.

**Tab `Users`**

```text
id | username | email | password_hash | display_name | role | zalo_id | created_at
```

**Tab `Tasks`**

```text
id | title | assignee | deadline | status | progress_note | submission_url | created_by | created_at | notified_at | reminded_at | deleted
```

**Tab `Pending`**

```text
sender_zalo_id | chat_id | message_id | draft_json | created_at
```

Luật:
- Bôi đen mọi cột, chọn Định dạng → Số → **Văn bản thuần túy**. Như vậy Google không tự đổi ngày giờ.
- Cột `status` và `role` làm danh sách chọn (Dữ liệu → Xác thực dữ liệu).
- `id` mới = số lớn nhất + 1. Không xóa dòng, không đổi `id`.
- Muốn xóa task thì ghi `TRUE` vào cột `deleted`.
- Ngày giờ luôn theo mẫu `2027-01-08T20:00:00+07:00`.
- Đổi hạn chót thì xóa ô `reminded_at` để được nhắc lại. `updateTask` tự làm việc này.
- Code gặp dòng sai thì bỏ qua dòng đó, không được sập.
- **Chia sẻ:** chỉ Gmail của Admin và email service account, quyền Người chỉnh sửa. Truy cập chung đặt là **Bị hạn chế**.
- **Cấp Admin:** người đó đăng ký trên web, rồi đổi `role` thành `admin` trên Sheet và điền `zalo_id`.
- **Liên kết Zalo không cần gõ tay ID (Cách 3, đã chọn):** xem [CrowFlow-ZaloId-Setup.md](CrowFlow-ZaloId-Setup.md). Cả admin lẫn member đăng nhập web → lấy mã có hạn → nhắn `link <mã>` cho bot; bot tự ghi `from.id` vào `zalo_id`, **không** tự đổi `role`. Có thể hủy/đổi liên kết hoặc reset khi đổi admin; role vẫn chỉ đổi trên Sheet.
- Bớt Admin thì đổi `role` và gỡ Gmail của họ khỏi Sheet.

### d6. Quy ước đặt tên

| Loại | Kiểu | Ví dụ |
|---|---|---|
| Biến, hàm | camelCase | `getTask` |
| Kiểu dữ liệu, mảnh giao diện | PascalCase | `TaskCard` |
| Cột Sheet | chữ_thường | `created_at` |
| Nhánh làm việc / PR | tên mình / `feature-<ten>`, `fix-<ten>` | `huy`, `feature/them-trang-dang-nhap` |
| Commit | `feat:/fix:/docs:/test:/chore:` + nội dung không dấu | `feat: them trang dang nhap` |

### d7. Biến môi trường

**Biến môi trường** là chỗ cất khóa bí mật, nằm ngoài code. File `.env.local` ở thư mục gốc:

```bash
USE_MOCK=true
NEXT_PUBLIC_UI_MOCK=true
NEXT_PUBLIC_APP_URL=http://localhost:3000
SESSION_SECRET=
GOOGLE_SHEET_ID=
GOOGLE_SERVICE_ACCOUNT_EMAIL=
GOOGLE_PRIVATE_KEY=
ZALO_BOT_TOKEN=
ZALO_WEBHOOK_SECRET=
ZALO_LINK_SECRET=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

`USE_MOCK` là dữ liệu giả cho backend. `NEXT_PUBLIC_UI_MOCK` là dữ liệu giả cho giao diện. Khi ghép thì cả hai đổi thành `false`.

🔒 Không dán khóa thật vào chat AI. Không đưa `.env.local` lên GitHub. Gửi khóa cho nhau bằng tin nhắn riêng.

---

## e) Các luồng quan trọng

### e1. Nhắn bot tạo task

```mermaid
sequenceDiagram
    participant A as Admin
    participant Z as Zalo
    participant W as Webhook (Dũng)
    participant C as Chat (Duyên)
    participant AI as Gemini
    participant S as Sheet (Kiên)
    A->>Z: @bot Minh làm slide...
    Z->>W: Gửi tin
    W->>C: handleChatMessage
    C->>AI: extractTask
    AI-->>C: JSON
    C->>S: setPending
    C-->>W: Câu hỏi y/n
    W-->>A: Bot hỏi xác nhận
    A->>Z: @bot y
    Z->>W: Gửi tin
    W->>C: handleChatMessage
    C->>S: createTask, clearPending
    C-->>W: Link task
    W-->>A: Bot gửi link
```

Trong `handleChatMessage`, theo đúng thứ tự:

1. Tìm người gửi theo `zaloId`. Không phải admin thì trả lời: `Bạn chưa được cấp quyền giao việc. ID Zalo của bạn: ...`.
2. Đang có bản chờ và từ cuối cùng của tin là `y`: tạo task, xóa bản chờ, trả link `/tasks/{id}`.
3. Đang có bản chờ và từ cuối là `n`: xóa bản chờ, trả `Đã hủy`.
4. Không có bản chờ mà nhắn `y` hoặc `n`: trả `Không có việc nào đang chờ`.
5. Còn lại: gọi `extractTask`.
6. AI lỗi: mời tạo trên web. Thiếu thông tin: nói rõ thiếu gì và yêu cầu **nhắn lại đầy đủ**.
7. Tìm người có `displayName` trùng (không phân biệt hoa thường). Không thấy: báo lại, không lưu.
8. Lưu bản chờ, hỏi: `Giao "..." cho Minh, hạn ... . Trả lời y hoặc n`.

Trong nhóm, câu `y`/`n` cũng phải @bot hoặc trả lời vào tin của bot.

> **Setup/`link <mã>` (Cách 3):** trước bước 1, nếu tin bắt đầu bằng `link <mã>` thì bot xác thực mã lấy từ web, ghi `from.id` vào `zalo_id` của đúng tài khoản rồi báo `quyền: admin | member` theo `Users.role`; không đụng `Pending`, không gọi AI, không tự nâng quyền (chi tiết: [CrowFlow-ZaloId-Setup.md](CrowFlow-ZaloId-Setup.md)). Người chưa liên kết vẫn nhận câu có `"Bạn chưa được cấp quyền"` và `ID Zalo của bạn: ...` kèm hướng dẫn liên kết.

### e2. Email và nhắc hạn

Apps Script tự chạy 5 phút một lần.

```mermaid
flowchart TD
    A[Mỗi 5 phút] --> B[Đọc tab Tasks]
    B --> C{notified_at trống?}
    C -->|Có| D[Gửi email task mới, ghi notified_at]
    B --> E{Đã giao hoặc Đang làm, chưa nhắc?}
    E -->|Có| F{Còn từ 25% thời gian trở xuống?}
    F -->|Có| G[Gửi email nhắc, ghi reminded_at]
```

1. Bỏ qua dòng có `deleted = TRUE`.
2. Mốc nhắc = hạn − 25% × (hạn − lúc tạo).
3. Ví dụ: tạo 8h thứ Hai, hạn 8h thứ Sáu là 96 giờ. Nhắc từ 8h thứ Năm.
4. "Chờ kiểm tra" và "Hoàn thành" không bị nhắc.
5. Mỗi task nhắc một lần. Email có thể đến trễ vài phút.
6. Task Admin gõ tay vào Sheet cũng được gửi email.

---

## f) Dữ liệu giả (mock) và hàm giả (stub)

**Mock** là dữ liệu bịa để test. **Stub** là hàm tạm, trả kết quả cố định.

### `src/mocks/data.ts`

```ts
import type { Task, UserWithSecret } from "@/contracts/types";

export const mockUsers: UserWithSecret[] = [
  { id: 1, username: "dung", email: "dung@example.com", displayName: "Dũng",
    role: "admin", zaloId: "zalo-admin", passwordHash: "<bcrypt của mật khẩu demo>" },
  { id: 2, username: "minh", email: "minh@example.com", displayName: "Minh",
    role: "member", zaloId: "", passwordHash: "<bcrypt của mật khẩu demo>" },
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
```

> **Tài khoản demo (`USE_MOCK=true`):** `dung` (admin) và `minh` (member) dùng chung mật khẩu demo **`itsc2026`** (đã băm bằng bcrypt trong `passwordHash`). Chỉ dùng để test cục bộ, **không** dùng cho Sheet thật / production; giao diện và API đều **không tự động đăng nhập** admin, phải nhập mật khẩu qua `/api/auth/login`.

### `src/mocks/mockStore.ts`

```ts
import type { Store, Task, UserWithSecret, Pending, User } from "@/contracts/types";
import { mockTasks, mockUsers } from "./data";

const g = globalThis as unknown as {
  db?: { users: UserWithSecret[]; tasks: Task[]; pending: Pending[] };
};
const db = (g.db ??= { users: [...mockUsers], tasks: [...mockTasks], pending: [] });

const hide = ({ passwordHash, ...u }: UserWithSecret): User => u;
const nextId = (list: { id: number }[]) => Math.max(0, ...list.map((x) => x.id)) + 1;

export const mockStore: Store = {
  async listUsers() { return db.users.map(hide); },
  async findUserByLogin(login) {
    return db.users.find((u) => u.username === login || u.email === login) ?? null;
  },
  async createUser(input) {
    const u: UserWithSecret = { ...input, id: nextId(db.users), role: "member", zaloId: "" };
    db.users.push(u);
    return hide(u);
  },
  async listTasks() { return db.tasks; },
  async getTask(id) { return db.tasks.find((t) => t.id === id) ?? null; },
  async createTask(input) {
    const t: Task = { ...input, id: nextId(db.tasks), status: "Đã giao",
      progressNote: "", submissionUrl: "", createdAt: new Date().toISOString() };
    db.tasks.push(t);
    return t;
  },
  async updateTask(id, patch) {
    const t = db.tasks.find((x) => x.id === id);
    if (!t) return null;
    Object.assign(t, patch);
    return t;
  },
  async deleteTask(id) {
    const i = db.tasks.findIndex((x) => x.id === id);
    if (i < 0) return false;
    db.tasks.splice(i, 1);
    return true;
  },
  async getPending(id) { return db.pending.find((p) => p.senderZaloId === id) ?? null; },
  async setPending(p) {
    db.pending = db.pending.filter((x) => x.senderZaloId !== p.senderZaloId);
    db.pending.push(p);
  },
  async clearPending(id) { db.pending = db.pending.filter((x) => x.senderZaloId !== id); },
};
```

Dữ liệu giả mất khi tắt máy chủ. Đó là bình thường.

### Các file tạm Dũng tạo ngày 1

> **Cập nhật tiến độ 27/12/2026:** Cả 5 file tạm ngày 1 **đã thay bản thật**: `src/lib/ai/extractTask.ts` (PR #4), `src/lib/sheets/sheetStore.ts` (PR #9), `src/lib/auth/session.ts` + `/api/auth/*` (PR #10), `src/lib/chat/handleChatMessage.ts` (PR #16, luồng hỏi y/n kèm `chat.test.ts`). `src/lib/store.ts` giữ nguyên. Đoạn mã dưới đây chỉ để đối chiếu bản khởi đầu ngày 1.

```ts
// src/lib/store.ts
import type { Store } from "@/contracts/types";
import { mockStore } from "@/mocks/mockStore";
import { sheetStore } from "@/lib/sheets/sheetStore";

export function getStore(): Store {
  return process.env.USE_MOCK === "true" ? mockStore : sheetStore;
}
```

```ts
// src/lib/sheets/sheetStore.ts   (tạm, Kiên sẽ thay)
import type { Store } from "@/contracts/types";
import { mockStore } from "@/mocks/mockStore";
export const sheetStore: Store = mockStore;
```

```ts
// src/lib/auth/session.ts   (tạm, Kiên sẽ thay)
import type { User } from "@/contracts/types";
export async function getCurrentUser(request: Request): Promise<User | null> {
  if (process.env.USE_MOCK !== "true") return null;
  return { id: 1, username: "dung", email: "dung@example.com",
    displayName: "Dũng", role: "admin", zaloId: "zalo-admin" };
}
```

```ts
// src/lib/ai/extractTask.ts   (tạm, Duyên sẽ thay)
import type { ExtractResult } from "@/contracts/types";
export async function extractTask(text: string, nowIso: string): Promise<ExtractResult> {
  return { ok: true, draft: { title: "Làm slide", assigneeName: "Minh",
    deadline: "2027-01-08T20:00:00+07:00" } };
}
```

```ts
// src/lib/chat/handleChatMessage.ts   (tạm ngày 1, đã thay bởi PR #16)
import type { IncomingMessage, Store } from "@/contracts/types";
export async function handleChatMessage(msg: IncomingMessage, store: Store): Promise<string> {
  return "Bot đã nhận: " + msg.text;
}
```

Khi `NEXT_PUBLIC_UI_MOCK=true`, giao diện lấy thẳng `mockTasks` và `mockUsers` (chưa cần API). PR #15 đã thêm `src/components/crowflow/api.ts` để gọi API thật, nhưng chưa được nối vào `store.tsx`; khi ghép M1/M3 cần chuyển `NEXT_PUBLIC_UI_MOCK=false`.

---

## g) Cài đặt môi trường

**Terminal** là cửa sổ gõ lệnh. Windows: mở "Git Bash" sau khi cài Git. Linux, macOS: mở "Terminal". Mỗi lệnh gõ xong nhấn Enter.

### g1. Ai cũng làm

1. Vào nodejs.org, tải bản **LTS** (bản ổn định). Linux Arch: `sudo pacman -S nodejs-lts-krypton npm`, nếu không tìm thấy gói thì `sudo pacman -S nodejs npm`.
2. Cài Git từ git-scm.com. Linux Arch: `sudo pacman -S git`.
3. Cài trình soạn code **VS Code** (code.visualstudio.com).
4. Kiểm tra trong Terminal:

```bash
node -v
npm -v
git --version
```

Đúng khi mỗi lệnh in ra một số phiên bản.

5. Khai tên cho Git:

```bash
git config --global user.name "Tên của bạn"
git config --global user.email "email-github-cua-ban@example.com"
```

6. Tạo tài khoản github.com, gửi tên tài khoản cho Dũng.
7. Chọn một AI để hỏi code (ChatGPT, Claude, Gemini, Cursor...).

### g2. Chỉ Dũng, ngày 1 (đã hoàn tất trong khung repo)

> Repo đội **đã có sẵn** Next.js 15.1.3 + Tailwind 3.4 + TypeScript strict + shadcn/ui + contract/mock/file tạm + `.env.example` + CI. **Không chạy `create-next-app@latest`**, không tạo lại dự án; các lệnh dưới đây chỉ để đối chiếu những gì đã cài.

1. Trên github.com, tạo kho (repository) tên `crowflow`, chọn **Private**, không tick thêm file nào. Vào Settings → Collaborators, mời 3 bạn.
2. Thư viện đã cài sẵn trong `package.json` (không dùng Supabase):

```bash
npm install google-spreadsheet google-auth-library bcryptjs jose
npm install -D tsx
```

3. Các file ở mục **d1** và **f** đã có đúng đường dẫn; trang chủ đã chuyển sang `src/app/(web)/page.tsx` (Huy tiếp quản theo Tài liệu 2-Huy, Prompt 3). `.env.example` theo d7 đã được track sẵn (`.gitignore` có `!.env.example`, **không cần** `git add -f`).
4. Tạo `.env.local` từ `.env.example` (chỉ điền khóa thật khi cần, xem d7).
5. Chạy thử: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, rồi `npm run dev`. Mở `http://localhost:3000` thấy danh sách 2 task giả là đúng. Dừng bằng `Ctrl + C`.
6. **Quy chế cuộc thi:** không push thẳng `main`. Dũng tạo nhánh riêng (ví dụ `dung`), commit theo dạng `feat: tao khung du an`, push nhánh rồi mở PR vào `main` có `Closes #...` và review chéo; sau khi merge mới `git pull origin main`. Xem mục **h** và `CONTRIBUTING.md`.

### g3. Ba bạn còn lại

Nhận lời mời trên GitHub, rồi:

```bash
git clone https://github.com/TEN/crowflow.git
cd crowflow
npm install
cp .env.example .env.local
npm run dev
```

Thấy trang ở `http://localhost:3000` là xong. Lần đầu push, GitHub sẽ mở cửa sổ đăng nhập.

### g4. Lấy khóa (tuần 1)

**Google Sheet và service account (Kiên):**
1. Tạo Sheet mới, đặt 3 tab theo d5. Đoạn giữa `/d/` và `/edit` trên địa chỉ là `GOOGLE_SHEET_ID`.
2. Vào console.cloud.google.com, tạo project.
3. Tìm "Google Sheets API", bấm **Enable**.
4. IAM & Admin → Service Accounts → Create.
5. Mở tài khoản vừa tạo → Keys → Add key → JSON. Máy tải về một file.
6. Trong file: `client_email` là `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `private_key` là `GOOGLE_PRIVATE_KEY` (đặt trong ngoặc kép).
7. Chia sẻ Sheet cho email đó, quyền Người chỉnh sửa.

Nếu Google chặn tạo khóa (hay gặp với tài khoản trường), dùng Gmail cá nhân.

**Khóa Gemini (Duyên):** vào aistudio.google.com → Get API key.

**Zalo Bot (Dũng):** vào bot.zapps.me, đăng nhập Zalo, tạo bot, lấy token.

**Thử bot trong nhóm ngay tuần 1 (Dũng):**
1. Mở webhook.site, chép địa chỉ riêng nó cấp.
2. Trong Terminal (thay 3 chỗ viết hoa):

```bash
curl -X POST "https://bot-api.zaloplatforms.com/botTOKEN/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"DIA_CHI_WEBHOOK_SITE","secret_token":"CHUOI_BI_MAT_TU_DAT"}'
```

3. Thêm bot vào nhóm test, nhắn `@bot xin chao`.
4. Thấy tin hiện trên webhook.site là chạy được. Chụp lại cho cả nhóm.
5. Chỉ test bằng tin vô hại, vì tin đi qua trang bên thứ ba.

---

## h) Quy trình Git (theo `CONTRIBUTING.md` và quy chế cuộc thi)

**Nhánh** là bản nháp riêng của bạn. **Commit** là một lần lưu. **Push** là gửi lên GitHub. **Pull request (PR)** là lời đề nghị gộp bản nháp vào bản chính `main`.
**Luật cứng:** không push thẳng `main`; mọi thay đổi qua PR có **ít nhất một đồng đội khác review và approve**; mỗi người cần **≥ 2 PR hợp lệ** được merge vào `main`. Chi tiết: [CONTRIBUTING.md](../CONTRIBUTING.md).

**Tạo Issue** có mục tiêu + tiêu chí nghiệm thu, một assignee chính, rồi tạo nhánh từ `main` mới nhất (nhánh làm việc theo tên mình: `dung`, `huy`, `duyen`, `kien`; nhánh PR dùng `feature/<ten>` hoặc `fix/<ten>` — ví dụ dưới dùng `feature/ten-cong-viec`):

```bash
git checkout main
git pull origin main --no-rebase
git checkout -b feature/ten-cong-viec
```

**Đầu mỗi buổi** (lấy bản mới nhất):

```bash
git checkout feature/ten-cong-viec
git pull origin main --no-rebase
npm install
```

Nếu hiện màn hình soạn lời nhắn: gõ `:wq` rồi Enter.

**Cuối mỗi buổi:**

```bash
git status
git add .
git commit -m "feat: them trang dang nhap"
git push -u origin feature/ten-cong-viec
```

Commit rõ nội dung, không dấu, có tiền tố: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
Đọc kỹ `git status`. Thấy file ngoài vùng của mình thì hủy thay đổi file đó:

```bash
git restore duong/dan/file
```

**Gộp vào bản chính:**
1. Trên GitHub bấm **Compare & pull request**, điền `Closes #...`, mục tiêu, **cách kiểm tra và kết quả thực tế** (happy path, dữ liệu sai, dữ liệu trống) rồi **Create pull request**. Có thể mở **Draft PR** khi muốn xin góp ý sớm.
2. Nhắn người review theo cặp: Dũng ↔ Huy, Duyên ↔ Kiên (có thể luân phiên để mọi người thực hành; mentor hỗ trợ, không thay approval đồng đội).
3. Người review xem tab **Files changed**: đúng vùng sở hữu, đúng contract, không có khóa bí mật / `.env.local`; kiểm tra CI GitHub Actions (`lint`, `typecheck`, `test`, `build`) xanh.
4. Người review chạy thử:

```bash
git fetch
git checkout feature/ten-cong-viec
git pull
npm install
npm run dev
```

5. Xử lý góp ý → bấm **Approve**, chọn **Squash and merge**, rồi xóa branch sau merge.

### Một giờ mỗi ngày

| Thời gian | Việc |
|---|---|
| 5 phút | Lấy bản mới, đọc việc hôm nay |
| 45 phút | Làm từng bước nhỏ với AI, xong bước nào chạy thử bước đó |
| 10 phút | Commit, push, nhắn nhóm 3 dòng: xong gì, mai làm gì, kẹt gì |

**Họp nhóm:** Thứ Tư và Chủ nhật, 15 phút. Buổi Chủ nhật dùng để ghép. Giờ họp và ghép tính vào quỹ giờ.

---

## i) Lịch 3 tuần

| | Tuần 1 (28/12 – 3/1) | Tuần 2 (4/1 – 10/1) | Tuần 3 (11/1 – 17/1) |
|---|---|---|---|
| **Mục tiêu** | Mỗi phần chạy riêng | Nối lại với nhau | Email, sửa lỗi, demo |
| **Dũng** | Khung dự án, thử bot nhóm, API task | Webhook, gửi tin, đưa lên Vercel | Sửa lỗi, ghép, (bot nhắc hạn: hỗ trợ Kiên) |
| **Huy** | Đăng nhập, đăng ký, danh sách (dữ liệu giả) | Tạo task, chi tiết, nối API thật | Sửa lỗi, giao diện điện thoại |
| **Duyên** | Lấy khóa, `extractTask` | Luồng y/n | Test tin khó, sửa lỗi |
| **Kiên** | Sheet, `sheetStore`, đăng ký, đăng nhập | Hoàn thiện phiên đăng nhập, phân quyền Sheet | Apps Script email và nhắc hạn |
| **Mốc** | **M1** | **M2** | **M3** |

### Tiêu chí hoàn thành (Definition of Done)

Một việc chỉ "xong" khi đủ 5 điều:
1. `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` không báo lỗi và **CI GitHub Actions trên PR xanh**.
2. Đã chạy thử và thấy đúng kết quả (luồng chính + 1 trường hợp lỗi/trống), ghi vào PR.
3. Chỉ sửa file trong vùng của mình, không lộ secret, tác giả giải thích được `git diff`.
4. Đã được một đồng đội khác review và Approve.
5. PR liên kết Issue (`Closes #...`), merge vào `main` bằng Squash and merge.

### Test khi ghép

**M1** (`USE_MOCK=false`, `NEXT_PUBLIC_UI_MOCK=false`):
1. Đăng ký một tài khoản. Thấy dòng mới trong tab `Users`, mật khẩu là chuỗi lạ.
2. Đăng nhập được.
3. Gõ tay một task vào Sheet, tải lại web, thấy task đó.

**M2:**
1. Admin nhắn bot đủ thông tin, trả lời `y`. Task hiện trên web và Sheet.
2. Trả lời `n`: không có task mới.
3. Nhắn thiếu hạn: bot yêu cầu nhắn lại.
4. Member gọi tạo task: bị từ chối.
5. Người nhận nộp link, chuyển "Chờ kiểm tra". Admin duyệt.

**M3:**
1. Task mới: người nhận có email kèm link.
2. Tạo task hạn sau 40 phút. Email nhắc đến khi còn khoảng 10 phút (lệch tối đa vài phút).
3. Đổi trạng thái trên Sheet, tải lại web thấy đúng.
4. Tài khoản Google không phải Admin mở link Sheet: không vào được.

---

## j) Vibe coding cho người mới

**Giao việc cho AI:**
1. Mở phiên mới: dán "prompt khởi động" trong Tài liệu 2.
2. Mỗi lần chỉ giao **một việc nhỏ**.
3. Yêu cầu: "Đưa toàn bộ nội dung file, ghi rõ đường dẫn".
4. Dán code vào đúng file, lưu (`Ctrl + S`), chạy thử.
5. Chạy đúng thì commit ngay.

**Báo lỗi:** đừng gõ "nó không chạy". Dùng mẫu này:

```text
Tôi làm: [bước vừa làm]
Tôi mong thấy: [..]
Tôi thấy: [..]
Thông báo lỗi nguyên văn: [dán hết]
Nội dung file liên quan: [đường dẫn và code]
Hãy giải thích ngắn rồi sửa. Chỉ sửa trong: [thư mục của tôi].
```

**Khi AI làm hỏng** (chưa commit):

```bash
git restore duong/dan/file     # quay lại lần commit gần nhất
git status                     # xem file mới AI tạo thừa rồi xóa tay
```

**Chặn AI sửa lung tung:** câu trả lời đòi sửa `contracts`, `package.json` hay thư mục người khác thì nhắn: "Không được sửa file đó. Hãy giải quyết trong thư mục của tôi."

---

## k) Xử lý sự cố

**Kẹt quá 30 phút:**
1. Mở phiên AI mới, dùng mẫu báo lỗi.
2. Vẫn kẹt thì nhắn người review kèm ảnh chụp.
3. Kẹt quá 1 ngày thì báo cả nhóm, cân nhắc bỏ bớt chức năng.

**Xung đột Git** (conflict: hai người sửa cùng chỗ). Git chèn các dấu `<<<<<<<`, `=======`, `>>>>>>>` vào file.
1. Dừng lại, xem file đó của ai.
2. Chủ file quyết định giữ đoạn nào, xóa các dấu.
3. `git add .` rồi `git commit -m "Sua xung dot"`.
4. Muốn hủy việc gộp: `git merge --abort`.

| Lỗi hay gặp | Cách xử lý |
|---|---|
| `command not found: npm` | Chưa cài Node.js, hoặc chưa mở lại Terminal |
| `Cannot find module` | Chạy `npm install`. Kiểm tra đường dẫn file |
| `Port 3000 is in use` | Tắt Terminal đang chạy web cũ |
| Đổi `.env.local` không ăn | `Ctrl + C` rồi `npm run dev` lại |
| Sheet báo lỗi 403 | Chưa chia sẻ Sheet cho service account |
| Lỗi `DECODER` hoặc private key | Code cần đổi chữ `\n` trong khóa thành xuống dòng thật |
| Gemini báo 429 | Hết lượt miễn phí tạm thời, chờ rồi thử lại |
| Bot im lặng trong nhóm | Phải @bot hoặc trả lời tin bot. Kiểm tra webhook |

### Bảng thuật ngữ

| Từ | Nghĩa |
|---|---|
| Frontend | Phần người dùng nhìn thấy |
| Backend | Phần xử lý phía sau |
| Webhook | Địa chỉ để Zalo "gọi" mình khi có tin mới |
| Deploy | Đưa web lên mạng |
| localhost | Máy của chính bạn |
| Token, API key | Chìa khóa bí mật để dùng dịch vụ |
| Build | Đóng gói web để chạy thật, đồng thời soát lỗi |
| Băm mật khẩu | Biến mật khẩu thành chuỗi không đọc ngược được |

---

## Phụ lục: Giả định đang dùng

1. Đăng nhập bằng username **hoặc** email, kèm mật khẩu.
2. Chức vụ được gán trực tiếp trên Sheet, chưa làm màn hình gán trên web.
3. Phải có link nộp mới chuyển được sang "Chờ kiểm tra".
4. Mỗi task một người nhận.
5. Lịch bắt đầu từ thứ Hai 28/12/2026.
6. Tên model Gemini và gói miễn phí có thể thay đổi. Kiểm tra trong AI Studio.
