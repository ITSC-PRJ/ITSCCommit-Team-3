# CrowFlow – Tài liệu 2: Dũng (Backend và bot Zalo)

Đọc Tài liệu 1 trước. Người bạn review: **Huy**. Huy cũng review bạn.

---

## 1. Phần việc của bạn

Bạn làm **đường ống ở giữa**:

- Tạo khung dự án cho cả nhóm. Làm việc này **trước tiên**, vì 3 bạn kia đang chờ.
- API task: xem, tạo, sửa, xóa, kèm kiểm tra quyền.
- Nhận tin từ Zalo, chuyển cho phần chat của Duyên, rồi gửi câu trả lời.
- Đưa web lên mạng.

| Bạn nhận | Từ ai | Khi chưa có thì dùng |
|---|---|---|
| `getStore()` đọc, ghi Sheet | Kiên | `mockStore` |
| `getCurrentUser()` | Kiên | Đã có bản thật (PR #10): đọc cookie phiên `crowflow_session`, trả `null` nếu chưa đăng nhập |
| `handleChatMessage()` | Duyên | Đã có bản thật (PR #16): luồng hỏi y/n, kèm `chat.test.ts` |

| Bạn giao | Cho ai |
|---|---|
| Khung dự án, contract, mock | Cả nhóm |
| API `/api/tasks` | Huy |
| Webhook và `sendZaloMessage` | Duyên (để test bot thật) |
| Địa chỉ web trên Vercel | Cả nhóm, Kiên cần cho link email |

---

## 2. Checklist (21 giờ)

### Tuần 1 (28/12 – 3/1): 7 giờ
- [x] (2h) Khung dự án, đẩy lên GitHub, mời nhóm (Prompt 0)
- [ ] (1h) Tạo bot Zalo, thử trong nhóm thật (Tài liệu 1, g4)
- [ ] (1h) Ghi lại tin Zalo thật trông ra sao, báo Duyên
- [x] (1h) Luật phân quyền (Prompt 1)
- [x] (1h) API xem và tạo task (Prompt 2)
- [ ] (1h) Họp ghép M1

### Tuần 2 (4/1 – 10/1): 7 giờ
- [x] (1h) API chi tiết, sửa, xóa (Prompt 3)
- [x] (1h) Gửi tin Zalo (Prompt 4)
- [x] (2h) Webhook (Prompt 5)
- [ ] (1h) Đưa lên Vercel, gắn webhook (Prompt 6) — webhook đã trỏ `https://crowflow.vercel.app/api/zalo/webhook`; đã đặt `SESSION_SECRET` + `ZALO_LINK_SECRET` trên Vercel; còn thiếu 3 biến `GOOGLE_*` từ Kiên và chờ redeploy bản `main` mới nhất
- [ ] (2h) Ghép M2

### Tuần 3 (11/1 – 17/1): 7 giờ
- [ ] (2h) Sửa lỗi
- [ ] (2h) Review phần của Huy
- [ ] (2h) Test M3 cùng nhóm
- [ ] (1h) Chuẩn bị demo

---

## 3. Vùng được sửa

| Được sửa | Ghi chú |
|---|---|
| `src/app/api/tasks/**` | |
| `src/app/api/zalo/**` | |
| `src/lib/zalo/**` | |
| `package.json`, `.env.example` | Đã cài sẵn `google-spreadsheet`, `google-auth-library`, `bcryptjs`, `jose`, `tsx`; `.env.example` theo d7. Dũng giữ và **khóa**, đổi phải báo cả nhóm |
| `src/contracts/`, `src/mocks/`, `src/lib/store.ts` | Đã tạo ngày 1 và **khóa**. Chỉ đổi khi cả nhóm đồng ý |

**Không sửa** (sau ngày 1): `src/app/(web)/`, `src/components/`, `src/app/layout.tsx`, `src/app/globals.css` (Huy); `src/lib/ai/`, `src/lib/chat/` (Duyên); `src/lib/sheets/`, `src/lib/auth/`, `src/app/api/auth/`, `apps-script/` (Kiên).
**Không dùng Supabase / database** — dữ liệu qua `getStore()` → Google Sheets hoặc `mockStore`.

---

## 4. Contract liên quan (chép nguyên văn từ `src/contracts/types.ts`)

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

```ts
export function getStore(): Store
export async function getCurrentUser(request: Request): Promise<User | null>
export async function handleChatMessage(msg: IncomingMessage, store: Store): Promise<string>
export async function sendZaloMessage(chatId: string, text: string): Promise<void>
```

| API | Ai | Vào | Ra | Lỗi |
|---|---|---|---|---|
| POST `/api/auth/register` | Ai cũng được | username, email, password, displayName | `{user}` (201) | 400, 409 |
| POST `/api/auth/login` | Ai cũng được | login, password | `{user}` | 400, 401 |
| POST `/api/auth/logout` | Ai cũng được | không | `{}` (xóa cookie) | — |
| GET `/api/auth/me` | Đã đăng nhập | không | `{user}` | 401 |
| GET `/api/auth/users` | Admin | không | `{users}` | 401, 403 |
| GET `/api/tasks` | Đã đăng nhập | không | `{tasks}` | 401 |
| POST `/api/tasks` | Admin | title, assignee, deadline | `{task}` (201) | 400, 401, 403 |
| GET `/api/tasks/[id]` | Đã đăng nhập | không | `{task}` | 401, 404 |
| PATCH `/api/tasks/[id]` | Admin, người nhận | TaskPatch | `{task}` | 400, 401, 403, 404 |
| DELETE `/api/tasks/[id]` | Admin | không | `{}` | 401, 403, 404 |
| POST `/api/zalo/webhook` | Zalo | tin Zalo | `{"message":"Success"}` | 403 |

Mã lỗi: `BAD_REQUEST` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404).

| Từ | Sang | Ai | Điều kiện |
|---|---|---|---|
| Đã giao | Đang làm | Người nhận, Admin | |
| Đang làm | Chờ kiểm tra | Người nhận, Admin | Đã có link nộp |
| Chờ kiểm tra | Hoàn thành | Admin | |
| Chờ kiểm tra | Đang làm | Admin | |

Admin sửa được mọi trường và đổi trạng thái tùy ý. Người nhận chỉ sửa `status`, `progressNote`, `submissionUrl` của task mình.

---

## 5. Prompt khởi động (dán đầu mỗi phiên AI)

```text
Bạn là lập trình viên hướng dẫn tôi. Tôi không biết code. Trả lời bằng tiếng Việt, ngắn gọn.

Dự án CrowFlow: web và bot Zalo giao việc cho CLB.
Công nghệ: Next.js (App Router), TypeScript, thư mục src/. KHÔNG dùng database. Dữ liệu lưu ở Google Sheets, do người khác viết.

Tôi là Dũng, phụ trách backend và bot Zalo.
Tôi CHỈ được sửa: src/app/api/tasks/, src/app/api/zalo/, src/lib/zalo/.

Dùng sẵn, không viết lại:
- getStore() từ "@/lib/store": listUsers, listTasks, getTask(id), createTask({title,assignee,deadline,createdBy}), updateTask(id,patch), deleteTask(id)
- getCurrentUser(request) từ "@/lib/auth/session": trả User hoặc null
- handleChatMessage(msg, store) từ "@/lib/chat/handleChatMessage": trả string
- Kiểu dữ liệu từ "@/contracts/types"

Mọi API trả { ok:true, data } hoặc { ok:false, error:{code,message} }.
Lỗi: 400 BAD_REQUEST, 401 UNAUTHORIZED, 403 FORBIDDEN, 404 NOT_FOUND.
Trong route có [id], params là Promise, phải await.

Quy tắc:
1. Mỗi lần làm một bước. Đưa TOÀN BỘ nội dung file, ghi rõ đường dẫn.
2. Không cài thêm thư viện. Không đổi contract. Không sửa file ngoài vùng của tôi.
3. Sau code, chỉ tôi lệnh kiểm tra và kết quả mong đợi.
```

Dùng Cursor hoặc opencode (AI tự sửa file) thì sau mỗi bước chạy `git status` để chắc nó không đụng vùng khác.

---

## 6. Chuỗi prompt

Trước khi test, mở **Terminal 1** và chạy `npm run dev`, để nguyên. Gõ lệnh test ở **Terminal 2**. Kiểm tra `.env.local` có:

```bash
USE_MOCK=true
ZALO_WEBHOOK_SECRET=test-secret-123
ZALO_BOT_TOKEN=
```

> Từ PR #10, `/api/tasks` cần cookie đăng nhập (không còn tự động coi là admin). Với `USE_MOCK=true`, đăng nhập bằng `POST /api/auth/login` với `{"login":"dung","password":"itsc2026"}` để lấy cookie **admin**, hoặc `{"login":"minh","password":"itsc2026"}` cho **member** (mật khẩu demo đã băm bcrypt trong `src/mocks/data.ts`, chỉ dùng cục bộ). Có thể gọi `POST /api/auth/register` để tạo thêm tài khoản `member`; muốn test Sheet thật thì đổi `USE_MOCK=false`.

### Prompt 0: Soát khung dự án ngày 1

Khung, contract (d1), mock & file tạm (f), `.env.example` (d7) **đã có sẵn** — không chạy `create-next-app`, không cài lại thư viện (xem Tài liệu 1, mục g2). Dùng prompt này để đối chiếu:

```text
Đây là danh sách file trong dự án của tôi: [dán kết quả lệnh: find src -type f]
Đây là lỗi khi chạy npm run build: [dán, hoặc ghi "không lỗi"]
Theo cấu trúc sau, file nào thiếu hoặc sai chỗ?
[dán mục c, d1, f của Tài liệu 1]
```

- **Mong đợi:** `npm run build` chạy xong không có chữ `Failed`.
- **Lỗi thường gặp:** `Cannot find module '@/...'` là do sai đường dẫn hoặc sai tên file.

### Prompt 1: Luật phân quyền

**Mục tiêu:** gom luật vào một chỗ để test được.

```text
Viết src/app/api/tasks/permissions.ts gồm:
export function checkPatch(user: User, task: Task, patch: TaskPatch): { ok: true } | { ok: false; code: "FORBIDDEN" | "BAD_REQUEST"; message: string }
Luật:
- admin: sửa mọi trường, đổi trạng thái tùy ý.
- người nhận (task.assignee === user.username): chỉ sửa status, progressNote, submissionUrl. Chỉ được "Đã giao" -> "Đang làm" -> "Chờ kiểm tra".
- người khác: FORBIDDEN.
- Người nhận chuyển sang "Chờ kiểm tra" thì link nộp (trong patch hoặc đã có) không được rỗng, nếu rỗng trả BAD_REQUEST.
- submissionUrl nếu khác rỗng phải bắt đầu bằng http:// hoặc https://.
- Kiểm tra quyền trước, mới kiểm tra link nộp (người không liên quan luôn nhận FORBIDDEN).
Viết thêm src/app/api/tasks/permissions.test.ts chạy bằng "npx tsx", thử 8 trường hợp, in PASS hoặc FAIL từng dòng.
```

- **Kiểm tra:** `npx tsx src/app/api/tasks/permissions.test.ts`. Thấy 8 dòng `PASS`.
- **Sửa lỗi:** `Kết quả test: [dán]. Đối chiếu lại luật ở trên. Sửa code, không sửa test cho dễ qua.`

### Prompt 2: Xem và tạo task

```text
Viết src/app/api/tasks/route.ts.
GET: chưa đăng nhập thì 401. Trả { tasks }. Đặt export const dynamic = "force-dynamic".
POST: chỉ admin. Nhận { title, assignee, deadline }.
Kiểm tra: title không rỗng; assignee là username có trong listUsers(); deadline là ngày hợp lệ, có múi giờ, ở tương lai.
createdBy = username người đăng nhập. Trả 201 với { task }.
Body không phải JSON thì 400.
```

**Kiểm tra** (từ PR #10 phải có cookie phiên; đăng nhập admin mẫu để lấy cookie):

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"login":"dung","password":"itsc2026"}'

curl -b cookies.txt http://localhost:3000/api/tasks

curl -i -b cookies.txt -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Test","assignee":"minh","deadline":"2027-01-20T20:00:00+07:00"}'
```

- **Mong đợi:** lệnh đăng nhập trả `200` + `user.role = "admin"`; `GET /api/tasks` thấy 2 task giả; `POST` bằng cookie **admin** thấy `201` và task có `id` là 3. Đổi `assignee` thành `abc` thấy `400`. Bỏ `-b cookies.txt` thì các lệnh task trả `401`.
- **Lưu ý quyền:** đăng nhập `minh` hoặc tài khoản đăng ký mới có quyền `member` nên `POST /api/tasks` trả `403`; muốn test quyền admin dùng `dung` / `itsc2026` (xem ghi chú ở đầu mục 6).
- **Lỗi thường gặp:** `Connection refused` là Terminal 1 chưa chạy.
- **Sửa lỗi:** `Lệnh [dán] trả về [dán]. Terminal chạy web báo [dán]. Sửa route.ts.`

### Prompt 3: Chi tiết, sửa, xóa

```text
Viết src/app/api/tasks/[id]/route.ts với GET, PATCH, DELETE theo bảng API.
id không phải số hoặc không tìm thấy thì 404.
PATCH: chỉ lấy 6 trường title, assignee, deadline, status, progressNote, submissionUrl; bỏ mọi trường khác.
Kiểm tra kiểu và giá trị hợp lệ (status thuộc 4 giá trị, assignee tồn tại, deadline đúng định dạng, có múi giờ và ở tương lai), rồi gọi checkPatch từ "../permissions" trước khi updateTask.
DELETE: chỉ admin.
```

**Kiểm tra:**

```bash
curl -b cookies.txt -X PATCH http://localhost:3000/api/tasks/1 \
  -H "Content-Type: application/json" -d '{"status":"Đang làm"}'
curl -i -b cookies.txt http://localhost:3000/api/tasks/999
curl -b cookies.txt -X DELETE http://localhost:3000/api/tasks/2
```

- **Mong đợi:** dùng cookie **admin** thì task 1 đổi trạng thái, task 999 trả `404`, xóa trả `"ok":true`. Dùng cookie `member` thì PATCH/DELETE trả `403`; bỏ cookie trả `401`.
- **Lỗi thường gặp:** lỗi nhắc tới `params` là do AI quên `await params`.

### Prompt 4: Gửi tin Zalo

```text
Viết src/lib/zalo/sendMessage.ts:
export async function sendZaloMessage(chatId: string, text: string): Promise<void>
Nếu process.env.ZALO_BOT_TOKEN rỗng: chỉ console.log("[ZALO giả]", chatId, text).
Ngược lại: POST https://bot-api.zaloplatforms.com/bot<TOKEN>/sendMessage, JSON { chat_id, text }, cắt text tối đa 2000 ký tự.
Dùng AbortSignal.timeout(10_000). Nếu phản hồi có ok=false hoặc lỗi mạng: ghi log (kèm chatId, status), không làm sập chương trình. Không in token ra log.
```

Kiểm tra cùng Prompt 5.

### Prompt 5: Webhook

```text
Viết src/app/api/zalo/webhook/route.ts, chỉ có POST.
1. Header "x-bot-api-secret-token" khác process.env.ZALO_WEBHOOK_SECRET, hoặc biến này rỗng: trả 403.
2. Đặt export const runtime = "nodejs" và so sánh secret bằng timingSafeEqual. Đọc JSON, update = body.result ?? body. Ghi log metadata (event_name, message_id, chat_id, độ dài text), không lưu nội dung tin nhắn.
3. Chỉ xử lý event_name "message.text.received" có text, from.is_bot không phải true.
4. msg = { senderZaloId: message.from.id, chatId: message.chat.id, messageId: message.message_id, text: message.text }
5. reply = await handleChatMessage(msg, getStore()); await sendZaloMessage(message.chat.id, reply).
6. Luôn trả 200 { "message": "Success" } cho tin hợp lệ về bảo mật, kể cả khi xử lý lỗi (ghi log).
```

**Kiểm tra:**

```bash
curl -i -X POST http://localhost:3000/api/zalo/webhook \
  -H "Content-Type: application/json" \
  -H "X-Bot-Api-Secret-Token: test-secret-123" \
  -d '{"event_name":"message.text.received","message":{"message_id":"m1","chat":{"id":"c1","chat_type":"GROUP"},"from":{"id":"zalo-admin","is_bot":false},"text":"xin chao"}}'
```

- **Mong đợi:** Terminal 2 thấy `200`. Terminal 1 thấy dòng `[ZALO giả]`. Đổi mã bí mật thành sai thì thấy `403`.
- **Sửa lỗi:** `Gửi lệnh [dán], nhận [dán], log máy chủ [dán]. Sửa webhook.`

> **Setup Zalo ID (đã chọn Cách 3):** xem [CrowFlow-ZaloId-Setup.md](CrowFlow-ZaloId-Setup.md) và [thiết kế chi tiết](de-xuat-lien-ket-zalo-va-xu-ly-trung-ten.md). **Đã triển khai code và merge qua PR #31** (merge commit `51d0944`) trong vùng Dũng: `src/lib/zalo/linkToken.ts` (ký/verify mã HMAC TTL 10 phút + `parseZaloLinkCommand`, test `linkToken.test.ts`) và `src/app/api/zalo/link/route.ts` (`POST` tạo mã cho chính phiên đăng nhập, `DELETE` hủy liên kết của mình / admin hủy hộ qua `?userId=`, test `route.test.ts`), dùng biến env mới `ZALO_LINK_SECRET` (để trống trong `.env.example`, giá trị thật chỉ ở `.env.local`/Vercel). Webhook hiện tại **không cần sửa**; đã mở khóa thêm `Store.setUserZaloId` + `mockStore` + `.env.example` (Dũng), `sheetStore.ts` (Kiên) và `handleChatMessage.ts` + `link.test.ts` (Duyên). Phần còn lại giao Huy (card web, Prompt 8 trong Tài liệu 2-Huy) và cấu hình production (`USE_MOCK=false`, `GOOGLE_*`, `SESSION_SECRET`, `ZALO_LINK_SECRET`).

### Prompt 6: Đưa lên mạng

Bước làm tay, chỉ cần khi code đã merge vào `main`:

1. Chạy `npm run build` trên máy, phải không lỗi.
2. Vào vercel.com, đăng nhập bằng GitHub, **Add New → Project** chọn repo đội; hoặc trên máy chạy `npx --yes vercel login` rồi `npx --yes vercel link`.
3. Ở **Project Settings → Environment Variables** (Production), nhập mọi biến trong `.env.example` với giá trị thật. Đặt `USE_MOCK=true` cho lần đầu.
4. Bấm **Deploy** hoặc chạy `npx --yes vercel --prod`. Chép địa chỉ web chính thức (hiện là `https://crowflow.vercel.app`), **đặt `NEXT_PUBLIC_APP_URL` trên Vercel (Production)** cho khớp địa chỉ này rồi **Redeploy**. File `.env.local` trên máy chỉ có tác dụng với `npm run dev`, không đổi được link bot trên mạng.
5. Gắn webhook (thay `TOKEN` và `MA_BI_MAT`; `MA_BI_MAT` phải trùng `ZALO_WEBHOOK_SECRET` trên Vercel, trước khi dùng chính thức thì đổi mã demo):

```bash
curl -X POST "https://bot-api.zaloplatforms.com/botTOKEN/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://crowflow.vercel.app/api/zalo/webhook","secret_token":"MA_BI_MAT"}'
```

- **Mong đợi:** phản hồi có `"ok":true`. Nhắn bot trong nhóm thì có trả lời.
- **Lỗi thường gặp:** bot im lặng. Xem mục **Logs** trên Vercel. `403` là mã bí mật hai bên khác nhau.

```text
Build trên Vercel lỗi. Log: [dán]. Lỗi này ở file của ai theo quy tắc sở hữu? Nếu của tôi thì sửa, nếu không thì viết lời nhắn cho người đó.
```

> ⚠️ Khi `USE_MOCK=true`, dữ liệu là dữ liệu giả (`mockStore`), nhưng **vẫn phải đăng nhập** qua `/api/auth/register` hoặc `/api/auth/login` để có cookie phiên; `getCurrentUser()` không còn tự động coi mọi người là admin. Khi ghép Google Sheet thật, đổi `USE_MOCK=false`, bổ sung `SESSION_SECRET` và các biến `GOOGLE_*` trên Vercel rồi Redeploy.

---

## 7. Bàn giao và review

### Bàn giao
1. Commit dạng `feat: ...`, push nhánh `dung` (hoặc `feature/<ten>`), tạo PR có `Closes #...` + cách kiểm tra và kết quả, đảm bảo CI (`typecheck`, `lint`, `test`, `build`) xanh, nhờ Huy review; merge bằng **Squash and merge** (xem `CONTRIBUTING.md`).
2. Nhắn Huy: API nào đã chạy, lệnh `curl` mẫu.
3. Nhắn Duyên: tin Zalo thật trông thế nào, chữ `@bot` xuất hiện trong `text` ra sao.
4. Nhắn Kiên: địa chỉ web Vercel.

### Bạn review Huy
- [ ] PR chỉ sửa `(web)`, `components`, `layout.tsx`, `globals.css`, có `Closes #...` và CI xanh
- [ ] Không có khóa bí mật trong code
- [ ] Đăng nhập, xem danh sách, tạo task, mở chi tiết đều chạy
- [ ] Bỏ trống ô rồi bấm lưu: có báo lỗi dễ hiểu
- [ ] Trạng thái viết đúng 4 giá trị
- [ ] Member không thấy nút tạo, sửa, xóa, duyệt
- [ ] Thu nhỏ cửa sổ bằng cỡ điện thoại: vẫn bấm được

### Huy review bạn
- [ ] PR có `Closes #...`, chỉ chạm `api/tasks`, `api/zalo`, `lib/zalo` (và khung ngày 1 nếu có), CI xanh
- [ ] 8 dòng `PASS` ở Prompt 1
- [ ] Các lệnh `curl` cho kết quả đúng
- [ ] PR không có `.env.local`, token, khóa

---

## 8. Câu hỏi thường gặp

**Tắt máy chủ rồi task mới biến mất?** Dữ liệu giả nằm trong bộ nhớ. Đúng như thiết kế.

**Sau khi ghép Kiên, `curl` trả 401?** Đúng. Lúc này phải đăng nhập. Test bằng web.

**Phần của người khác lỗi làm mình không build được?** Nhắn người đó kèm nguyên văn lỗi. Không tự sửa.

**Bot trong nhóm không chạy?** Thử chat riêng với bot để tách lỗi: riêng chạy mà nhóm không chạy là do tính năng nhóm. Khi đó dùng chat riêng hoặc form web.

**Trễ lịch thì bỏ gì?** Bỏ bot nhắc hạn trong nhóm và phần làm đẹp. Giữ tạo task, duyệt, email.
