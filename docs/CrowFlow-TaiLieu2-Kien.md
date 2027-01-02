# CrowFlow – Tài liệu 2: Kiên (Google Sheet, đăng nhập, email)

Đọc Tài liệu 1 trước. Người bạn review: **Duyên**. Duyên cũng review bạn.

---

## 1. Phần việc của bạn

Bạn giữ **kho dữ liệu và chìa khóa cửa** của CrowFlow:

- Tạo Google Sheet và cho web đọc, ghi vào đó.
- Đăng ký, đăng nhập.
- Email báo task mới và nhắc hạn.
- Đảm bảo chỉ Admin mở và sửa được Sheet.

| Bạn nhận | Từ ai |
|---|---|
| Khung dự án, mock, thư viện đã cài | Dũng |
| Địa chỉ web Vercel | Dũng (tuần 2) |

| Bạn giao | Cho ai |
|---|---|
| `sheetStore` | Dũng, Duyên |
| `getCurrentUser` | Dũng |
| API `/api/auth/*` | Huy |

---

## 2. Checklist (21 giờ)

> **Cập nhật tiến độ (02/01/2027):** Đã hoàn thành và merge 3 PR cốt lõi: **PR #9** (`sheetStore.ts` + `sheetStore.test.ts`), **PR #10** (`session.ts` + 5 API `/api/auth/*` + `auth.test.ts`), **PR #23** (`apps-script/Code.gs`), và đã bỏ fallback `SESSION_SECRET` ở môi trường `production` trong `src/lib/auth/session.ts`.

### Tuần 1 (28/12 – 3/1): 8 giờ
- [x] (3h) Tạo Google Sheet 3 tab (`Users`, `Tasks`, `Pending`), chuẩn hóa cột theo mục `d5` và chuẩn bị Service Account (Tài liệu 1: g1, g3, g4)
- [x] (3h) `sheetStore` (Prompt 1, 2) — đã merge ở PR #9 (`src/lib/sheets/sheetStore.ts`, `sheetStore.test.ts`)
- [x] (2h) Đăng ký, đăng nhập (Prompt 3) — đã merge ở PR #10 (`src/app/api/auth/register`, `login`, `logout`)

Tuần này nặng hơn các bạn khác 1 giờ, vì M1 cần đăng nhập được.

### Tuần 2 (4/1 – 10/1): 6 giờ
- [x] (2h) Phiên đăng nhập, danh sách người dùng (Prompt 4) — đã merge ở PR #10 (`src/lib/auth/session.ts`, `/api/auth/me`, `/api/auth/users`); đã bỏ fallback `SESSION_SECRET` ở production
- [ ] (1h) Cấp quyền Sheet (Bị hạn chế), gửi 3 biến Google Sheets + `SESSION_SECRET` cho nhóm, tạo Admin thật (mục 6)
- [x] (2h) Apps Script (mục 7) — đã merge ở PR #23 (`apps-script/Code.gs`)
- [ ] (1h) Ghép M2

### Tuần 3 (11/1 – 17/1): 7 giờ
- [ ] (2h) Dán `apps-script/Code.gs` vào Sheet thật, bật Trigger 5 phút và test email / nhắc hạn
- [ ] (1h) Sửa lỗi (nếu có khi ghép thật)
- [ ] (2h) Review & bấm Approve phần của Duyên
- [ ] (2h) Test M3

---

## 3. Vùng được sửa

| Được sửa | Không được sửa |
|---|---|
| `src/lib/sheets/**` | `src/app/(web)/`, `src/components/` |
| `src/lib/auth/**` | `src/app/api/tasks/`, `src/app/api/zalo/` |
| `src/app/api/auth/**` | `src/lib/ai/`, `src/lib/chat/`, `src/lib/zalo/` |
| `apps-script/**` | `src/contracts/`, `src/mocks/`, `src/lib/store.ts`, `package.json` |

---

## 4. Contract liên quan (chép nguyên văn)

```ts
export type Role = "admin" | "member";
export type TaskStatus = "Đã giao" | "Đang làm" | "Chờ kiểm tra" | "Hoàn thành";

export interface User {
  id: number;
  username: string;      // duy nhất, chữ thường, không dấu
  email: string;         // duy nhất
  displayName: string;   // duy nhất
  role: Role;
  zaloId: string;        // rỗng nếu chưa khai
}
export interface UserWithSecret extends User { passwordHash: string; }

export interface Task {
  id: number;
  title: string;
  assignee: string;
  deadline: string;      // "2026-12-31T20:00:00+07:00"
  status: TaskStatus;
  progressNote: string;
  submissionUrl: string;
  createdBy: string;
  createdAt: string;
}
export interface NewTask { title: string; assignee: string; deadline: string; createdBy: string; }
export type TaskPatch = Partial<
  Pick<Task, "title" | "assignee" | "deadline" | "status" | "progressNote" | "submissionUrl">
>;
export interface Pending { senderZaloId: string; chatId: string; messageId: string; draft: NewTask; }

export interface Store {
  listUsers(): Promise<User[]>;
  findUserByLogin(login: string): Promise<UserWithSecret | null>;
  createUser(input: { username: string; email: string; displayName: string; passwordHash: string; }): Promise<User>;
  listTasks(): Promise<Task[]>;
  getTask(id: number): Promise<Task | null>;
  createTask(input: NewTask): Promise<Task>;
  updateTask(id: number, patch: TaskPatch): Promise<Task | null>;
  deleteTask(id: number): Promise<boolean>;
  getPending(senderZaloId: string): Promise<Pending | null>;
  setPending(p: Pending): Promise<void>;
  clearPending(senderZaloId: string): Promise<void>;
}
```

**Cột trong Sheet:**

```text
Users:   id | username | email | password_hash | display_name | role | zalo_id | created_at
Tasks:   id | title | assignee | deadline | status | progress_note | submission_url | created_by | created_at | notified_at | reminded_at | deleted
Pending: sender_zalo_id | chat_id | message_id | draft_json | created_at
```

| API | Ai | Vào | `data` | Lỗi |
|---|---|---|---|---|
| POST `/api/auth/register` | Ai cũng được | username, email, password, displayName | `{user}` (201) | 400, 409 |
| POST `/api/auth/login` | Ai cũng được | login, password | `{user}` | 400, 401 |
| POST `/api/auth/logout` | Đã đăng nhập | không | `{}` | |
| GET `/api/auth/me` | Đã đăng nhập | không | `{user}` | 401 |
| GET `/api/auth/users` | Admin | không | `{users}` | 401, 403 |

---

## 5. Prompt khởi động và chuỗi prompt

### Prompt khởi động (dán đầu mỗi phiên)

```text
Bạn là lập trình viên hướng dẫn tôi. Tôi không biết code. Trả lời bằng tiếng Việt, ngắn gọn.

Dự án CrowFlow: web và bot giao việc. Next.js App Router, TypeScript. Không dùng database: dữ liệu lưu ở Google Sheets.
Thư viện đã cài: google-spreadsheet, google-auth-library, bcryptjs, jose, tsx. Không cài thêm.

Tôi là Kiên. Tôi CHỈ được sửa src/lib/sheets/, src/lib/auth/, src/app/api/auth/, apps-script/.

[dán mục 4]

API trả { ok:true, data } hoặc { ok:false, error:{code,message} }.
Mỗi lần một bước, đưa TOÀN BỘ file, ghi đường dẫn, chỉ cách kiểm tra.
Không in mật khẩu, khóa bí mật. Không trả passwordHash về trình duyệt.
File test chạy bằng "npx tsx", code đặt trong async function main().
```

### Prompt 1: Đọc ghi Sheet

```text
Viết src/lib/sheets/sheetStore.ts, export const sheetStore: Store.
Kết nối bằng google-spreadsheet và JWT của google-auth-library, biến môi trường GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY (đổi chuỗi \n thành xuống dòng thật).
Chỉ kết nối khi hàm được gọi, không kết nối lúc import.
Luật:
- Không lưu đệm: mỗi lần đọc lấy mới từ Sheet.
- Ghi với tùy chọn raw để Google không đổi ngày giờ hay hiểu chữ thành công thức.
- id mới = id lớn nhất (kể cả dòng đã xóa) + 1.
- deleted = "TRUE" là đã xóa: listTasks, getTask, updateTask coi như không có.
- Dòng thiếu id, title, assignee hoặc status sai: bỏ qua, không làm sập.
- role khác "admin" thì là "member".
- createdAt dạng +07:00.
- createTask: status "Đã giao", notified_at và reminded_at trống.
- updateTask: đổi deadline thì xóa reminded_at; đổi assignee thì xóa notified_at và reminded_at.
- setPending: mỗi người chỉ có một dòng. draft lưu dạng JSON.
```

### Prompt 2: Test Sheet

```text
Viết src/lib/sheets/sheetStore.test.ts: liệt kê user, tạo 1 task "TEST", đọc lại, đổi trạng thái, xóa, đọc lại phải ra null; setPending, getPending, clearPending. In PASS/FAIL.
```

```bash
npx tsx --env-file=.env.local src/lib/sheets/sheetStore.test.ts
```

- **Mong đợi:** mọi dòng `PASS`. Trên Sheet có dòng `TEST` với `deleted = TRUE`.
- **Lỗi thường gặp:** `403` là chưa chia sẻ Sheet cho service account. `404` là sai `GOOGLE_SHEET_ID`. Lỗi `DECODER` là khóa dán sai.

### Prompt 3: Đăng ký, đăng nhập

```text
Viết:
1. src/lib/auth/password.ts: băm và so mật khẩu bằng bcryptjs.
2. src/lib/auth/session.ts: createSessionCookie(username), clearSessionCookie(), và getCurrentUser(request): Promise<User|null>.
   Cookie tên crowflow_session, ký bằng jose HS256 với SESSION_SECRET (trống thì báo lỗi), HttpOnly, SameSite=Lax, Secure khi production, hạn 7 ngày.
   getCurrentUser đọc user mới nhất từ getStore() để đổi chức vụ có hiệu lực ngay.
3. src/app/api/auth/register/route.ts, login/route.ts, logout/route.ts, me/route.ts.
Luật: username ^[a-z0-9_.]{3,20}$; mật khẩu từ 8 ký tự; email đúng dạng; username, email, displayName không trùng (không phân biệt hoa thường) thì 409. Sai đăng nhập: 401 với một câu chung.
Dùng getStore() từ "@/lib/store", không gọi thẳng sheetStore.
```

Tạo `SESSION_SECRET` bằng lệnh sau, chép kết quả vào `.env.local` và gửi Dũng đưa lên Vercel:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Đặt `USE_MOCK=false`, chạy `npm run dev`, rồi ở Terminal thứ hai:

```bash
curl -i -c /tmp/cf.txt -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"minh","email":"minh@example.com","password":"matkhau123","displayName":"Minh"}'

curl -i -c /tmp/cf.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"login":"minh","password":"matkhau123"}'

curl -b /tmp/cf.txt http://localhost:3000/api/auth/me
```

- **Mong đợi:** `201`, rồi `200`, rồi thông tin user không có `passwordHash`. Đăng ký lần hai ra `409`.

### Prompt 4: Danh sách người dùng

```text
Viết src/app/api/auth/users/route.ts: chưa đăng nhập 401, không phải admin 403, trả { users } không có passwordHash. Đặt dynamic = "force-dynamic".
```

```bash
curl -i -b /tmp/cf.txt http://localhost:3000/api/auth/users
```

- **Mong đợi:** `403`. Đổi `role` của `minh` trên Sheet thành `admin`, chạy lại thấy `200`.

### Prompt sửa lỗi dùng chung

```text
Tôi chạy: [..]. Tôi mong: [..]. Tôi thấy: [..].
Lỗi trong Terminal: [dán nguyên văn, đã che khóa bí mật]
File: [đường dẫn và nội dung]
Giải thích ngắn rồi sửa, chỉ trong vùng của tôi.
```

---

## 6. Cấp quyền Sheet

1. Bấm **Chia sẻ**. Thêm Gmail của từng Admin và email service account, quyền **Người chỉnh sửa**.
2. Truy cập chung: **Bị hạn chế**.
3. Trong cài đặt chia sẻ, bỏ tick cho phép người chỉnh sửa chia sẻ tiếp.
4. Tạo dropdown: cột `status` (4 trạng thái), cột `role` (`admin`, `member`).
5. Đăng ký Admin trên web, đổi `role` thành `admin`.
6. `zalo_id`: người đó @bot một câu. Bot trả lại ID. Dán ID vào cột này.
7. Test: mở link Sheet bằng Gmail lạ, phải bị chặn.

---

## 7. Apps Script: email và nhắc hạn

1. Lưu code sau vào file `apps-script/Code.gs` trong dự án.
2. Mở Sheet → **Tiện ích mở rộng → Apps Script**, dán cùng code, bấm lưu.
3. **Project Settings → Script properties**, thêm `WEB_URL` (địa chỉ Vercel, không có `/` ở cuối).
4. Chọn hàm `setup`, bấm **Run**, cho phép quyền. Email sẽ gửi từ Gmail đang đăng nhập.

```js
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('run').timeBased().everyMinutes(5).create();
}

function nowVN() {
  return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
}

function readTab(name) {
  var sheet = SpreadsheetApp.getActive().getSheetByName(name);
  var values = sheet.getDataRange().getDisplayValues();
  var head = values.shift();
  var rows = values.map(function (v, i) {
    var o = { _row: i + 2 };
    head.forEach(function (h, j) { o[h] = String(v[j]).trim(); });
    return o;
  });
  return { sheet: sheet, head: head, rows: rows };
}

function run() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var props = PropertiesService.getScriptProperties();
    var emails = {};
    readTab('Users').rows.forEach(function (u) { emails[u.username] = u.email; });
    var tasks = readTab('Tasks');
    function write(t, col, value) {
      tasks.sheet.getRange(t._row, tasks.head.indexOf(col) + 1).setValue(value);
    }
    tasks.rows.forEach(function (t) {
      try {
        if (!t.id || String(t.deleted ?? '').toUpperCase() === 'TRUE') return;
        if (t.status !== 'Đã giao' && t.status !== 'Đang làm') return;
        var to = emails[t.assignee];
        var due = new Date(t.deadline).getTime();
        if (!to || isNaN(due)) return;
        if (!t.created_at) { t.created_at = nowVN(); write(t, 'created_at', t.created_at); }
        var dueText = Utilities.formatDate(new Date(due), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM/yyyy');
        var body = 'Việc: ' + t.title + '\nHạn: ' + dueText + '\nXem tại: ' +
          props.getProperty('WEB_URL') + '/tasks/' + t.id;

        if (!t.notified_at) {
          MailApp.sendEmail(to, '[CrowFlow] Bạn có việc mới: ' + t.title, body);
          write(t, 'notified_at', nowVN());
          return;
        }
        var created = new Date(t.created_at).getTime();
        if (t.reminded_at || isNaN(created)) return;
        if (Date.now() >= due - 0.25 * (due - created)) {
          MailApp.sendEmail(to, '[CrowFlow] Nhắc hạn: ' + t.title, body);
          write(t, 'reminded_at', nowVN());
          sendZalo('Nhắc hạn: ' + t.title + ' (' + t.assignee + '), hạn ' + dueText);
        }
      } catch (e) {
        console.error('Task ' + t.id + ': ' + e);
      }
    });
  } finally {
    lock.releaseLock();
  }
}

// "Nên có": chỉ chạy khi đã khai 2 thuộc tính dưới đây
function sendZalo(text) {
  var p = PropertiesService.getScriptProperties();
  var token = p.getProperty('ZALO_BOT_TOKEN');
  var chatId = p.getProperty('ZALO_GROUP_CHAT_ID');
  if (!token || !chatId) return;
  UrlFetchApp.fetch('https://bot-api.zaloplatforms.com/bot' + token + '/sendMessage', {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify({ chat_id: chatId, text: text }),
    muteHttpExceptions: true
  });
}
```

`ZALO_GROUP_CHAT_ID` là `message.chat.id` của nhóm. Hỏi Dũng.

**Test:**
1. Tạo task giao cho chính bạn, hạn sau 40 phút. Trong khoảng 5 phút có email mới.
2. Khi còn khoảng 10 phút, có email nhắc (lệch tối đa vài phút).
3. Tạo task khác, chuyển ngay sang "Chờ kiểm tra" trên Sheet: không bị nhắc.

- **Không thấy email:** xem hộp Spam, rồi xem mục **Executions** trong Apps Script.
- Gmail giới hạn số email mỗi ngày. Đủ cho test, nhưng đừng tạo hàng loạt.

---

## 8. Bàn giao và review

### Bàn giao
1. Test Sheet `PASS`, `npm run build` không lỗi.
2. `git status`: không có file khóa JSON. **Để file JSON ngoài thư mục dự án.**
3. Push nhánh `kien`, tạo PR, nhờ Duyên review.
4. Nhắn cả nhóm: đã có Sheet thật. Gửi khóa bằng tin nhắn riêng.

### Bạn review Duyên
- [ ] PR chỉ có `lib/ai`, `lib/chat`
- [ ] Không có khóa Gemini trong code
- [ ] `npx tsx --env-file=.env.local src/lib/ai/extractTask.test.ts`: ít nhất 7/8 `PASS`
- [ ] Test hội thoại: 5 dòng `PASS`
- [ ] Người không phải admin không giao việc được

### Duyên review bạn
Theo checklist ở mục 7 trong file của Duyên.

---

## 9. Câu hỏi thường gặp

**Admin thấy được cột `password_hash`?** Có. Đó là chuỗi đã băm. Vẫn nên dặn mọi người dùng mật khẩu riêng cho CrowFlow.

**Hai người tạo task cùng lúc?** Hiếm khi có thể trùng `id`. Với MVP, Admin sửa `id` của dòng tạo sau thành số mới.

**Ai đó xóa nhầm dữ liệu trên Sheet?** Tệp → Nhật ký phiên bản → khôi phục.

**Quên mật khẩu?** MVP chưa có chức năng đặt lại. Admin xóa trắng ba ô `username`, `email`, `display_name` ở dòng cũ, rồi người đó đăng ký lại đúng username cũ. Sau đó điền lại `role` và `zalo_id` nếu là Admin.
