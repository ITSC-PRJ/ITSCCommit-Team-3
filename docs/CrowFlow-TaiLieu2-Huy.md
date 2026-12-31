# CrowFlow – Tài liệu 2: Huy (Giao diện web)

Đọc Tài liệu 1 trước. Người bạn review: **Dũng**. Dũng cũng review bạn.

> **Khung ngày 1 đã có sẵn:** `src/contracts/types.ts`, `src/mocks/{data,mockStore}.ts`, `.env.example`, `package.json` (không dùng Supabase). Trang `src/app/(web)/page.tsx` là bản khởi đầu — bạn thay ở **Prompt 3**. Seed `.env.local` từ `.env.example` với `NEXT_PUBLIC_UI_MOCK=true` là thấy 2 task giả ngay. Xem thêm [README mục 2.1](../README.md#21-bắt-đầu-theo-vùng-của-mình) và [AGENTS mục 4](../AGENTS.md#4-bản-đồ-vùng-làm-việc-ai-đọc-file-nào-sửa-file-nào).

---

## 1. Phần việc của bạn

Bạn làm **mọi thứ người dùng nhìn thấy trên web**. Người dùng chỉ biết CrowFlow qua các màn hình của bạn. Web cũng là cách dự phòng khi bot Zalo không chạy.

Có 5 trang: đăng ký, đăng nhập, danh sách task, tạo task, chi tiết task. Ngoài ra có **card "Liên kết Zalo"** đặt trong `/settings` (Prompt 8) để mọi thành viên tự lấy mã liên kết mà không gõ tay Zalo ID.

| Bạn nhận | Từ ai | Khi chưa có thì dùng |
|---|---|---|
| Khung dự án, mock | Dũng | |
| API `/api/tasks` | Dũng | `NEXT_PUBLIC_UI_MOCK=true` |
| API `/api/auth` | Kiên | `NEXT_PUBLIC_UI_MOCK=true` |
| API `/api/zalo/link` (tạo/hủy mã liên kết) | Dũng | Xem [CrowFlow-ZaloId-Setup.md](CrowFlow-ZaloId-Setup.md) mục 3 (Cách 3) |

Bạn giao: các trang web cho cả nhóm. Đường dẫn `/tasks/[id]` còn được bot và email gửi cho người dùng, nên **không đổi đường dẫn**.

---

## 2. Checklist (21 giờ)

### Tuần 1 (28/12 – 3/1): 7 giờ
- [ ] (3h) Cài máy, tải dự án (Tài liệu 1, g1 và g3)
- [ ] (1h) Lớp gọi API (Prompt 1)
- [ ] (2h) Đăng nhập, đăng ký (Prompt 2)
- [ ] (1h) Danh sách task (Prompt 3)

### Tuần 2 (4/1 – 10/1): 7 giờ
- [ ] (1,5h) Tạo task (Prompt 4)
- [ ] (3h) Chi tiết task (Prompt 5)
- [ ] (1,5h) Nối API thật (Prompt 6)
- [ ] (1h) Ghép M2

### Tuần 3 (11/1 – 17/1): 7 giờ
- [ ] (2h) Sửa lỗi
- [ ] (1h) Giao diện điện thoại (Prompt 7)
- [ ] (2h) Review phần của Dũng
- [ ] (2h) Test M3 cùng nhóm

### Việc bổ sung (sau khi Backend/Bot Cách 3 sẵn sàng)
- [ ] Card "Liên kết Zalo" trong `/settings` (Prompt 8, dùng **D5-B**: card tự đăng nhập API thật, không đụng `store.tsx`)
- [ ] *(Tùy chọn, tách PR riêng)* Nối toàn bộ auth UI sang `/api/auth/*` (**D5-A**, xem mục 4.3 của [bản thiết kế](de-xuat-lien-ket-zalo-va-xu-ly-trung-ten.md))

---

## 3. Vùng được sửa

| Được sửa | Không được sửa |
|---|---|
| `src/app/(web)/**` | `src/app/api/**` |
| `src/components/**` | `src/lib/**` |
| `src/app/layout.tsx` | `src/contracts/`, `src/mocks/` |
| `src/app/globals.css` | `package.json`, `apps-script/` |

Không cài thêm thư viện. Cần thì hỏi Dũng.

---

## 4. Contract liên quan (chép nguyên văn)

```ts
export type Role = "admin" | "member";
export type TaskStatus = "Đã giao" | "Đang làm" | "Chờ kiểm tra" | "Hoàn thành";

export interface User {
  id: number;
  username: string;      // duy nhất, chữ thường, không dấu
  email: string;
  displayName: string;
  role: Role;
  zaloId: string;
}

export interface Task {
  id: number;
  title: string;
  assignee: string;      // username người nhận
  deadline: string;      // "2026-12-31T20:00:00+07:00"
  status: TaskStatus;
  progressNote: string;
  submissionUrl: string;
  createdBy: string;
  createdAt: string;
}

export type TaskPatch = Partial<
  Pick<Task, "title" | "assignee" | "deadline" | "status" | "progressNote" | "submissionUrl">
>;

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
```

| API | Ai | Vào | `data` trả ra | Lỗi |
|---|---|---|---|---|
| POST `/api/auth/register` | Ai cũng được | username, email, password, displayName | `{user}` | 400, 409 |
| POST `/api/auth/login` | Ai cũng được | login, password | `{user}` | 400, 401 |
| POST `/api/auth/logout` | Đã đăng nhập | không | `{}` | |
| GET `/api/auth/me` | Đã đăng nhập | không | `{user}` | 401 |
| GET `/api/auth/users` | Admin | không | `{users}` | 401, 403 |
| GET `/api/tasks` | Đã đăng nhập | không | `{tasks}` | 401 |
| POST `/api/tasks` | Admin | title, assignee, deadline | `{task}` | 400, 401, 403 |
| GET `/api/tasks/[id]` | Đã đăng nhập | không | `{task}` | 401, 404 |
| PATCH `/api/tasks/[id]` | Admin, người nhận | TaskPatch | `{task}` | 400, 401, 403, 404 |
| DELETE `/api/tasks/[id]` | Admin | không | `{}` | 401, 403, 404 |
| POST `/api/zalo/link` | Đã đăng nhập (admin hoặc member) | **không cần body** | `{code, expiresAt}` (`code` dạng `ZL1.<payload>.<sig>`, `expiresAt` ISO, hạn 10 phút) | 401 `UNAUTHORIZED`, 500 `INTERNAL_ERROR` (chưa cấu hình `ZALO_LINK_SECRET`) |
| DELETE `/api/zalo/link` | Đã đăng nhập | không | `{user}` với `user.zaloId === ""` | 401, 404, 500 |
| DELETE `/api/zalo/link?userId=<số>` | Chỉ Admin | `userId` số nguyên dương | `{user}` | 400, 401, 403 (member hủy hộ), 404, 500 |

> **Lưu ý quan trọng về cookie:** các endpoint `/api/zalo/link` **luôn cần cookie phiên thật** `crowflow_session` do `POST /api/auth/login` cấp. Card Liên kết Zalo phải gọi thẳng `fetch(..., { credentials: 'include' })`, **không** đi qua `api.ts` khi `NEXT_PUBLIC_UI_MOCK=true` (vì `api.ts` lúc đó trả dữ liệu giả, không tạo cookie). Server lấy `user.id` từ cookie, **không tin** `userId`/`role` gửi từ client; `POST` không nhận `userId` trong body.

| Từ | Sang | Ai | Điều kiện |
|---|---|---|---|
| Đã giao | Đang làm | Người nhận, Admin | |
| Đang làm | Chờ kiểm tra | Người nhận, Admin | Đã có link nộp |
| Chờ kiểm tra | Hoàn thành | Admin | |
| Chờ kiểm tra | Đang làm | Admin | |

---

## 5. Prompt khởi động (dán đầu mỗi phiên AI)

```text
Bạn là lập trình viên front-end hướng dẫn tôi. Tôi không biết code. Trả lời bằng tiếng Việt, ngắn gọn.

Dự án CrowFlow: web giao và theo dõi việc cho CLB.
Công nghệ: Next.js (App Router), TypeScript, Tailwind CSS. Không dùng thư viện khác.

Tôi là Huy, phụ trách giao diện. Tôi CHỈ được sửa: src/app/(web)/, src/components/, src/app/layout.tsx, src/app/globals.css.
Không viết API, không đụng src/lib, src/contracts, src/mocks, package.json.

Kiểu dữ liệu lấy từ "@/contracts/types". Dữ liệu giả: mockTasks, mockUsers từ "@/mocks/data".
Trạng thái đúng nguyên văn: "Đã giao", "Đang làm", "Chờ kiểm tra", "Hoàn thành".
Vai trò: "admin" hoặc "member". Người nhận task là user có username === task.assignee.
API trả { ok:true, data } hoặc { ok:false, error:{code,message} }.

Quy tắc:
1. Mỗi lần một bước. Đưa TOÀN BỘ nội dung file, ghi rõ đường dẫn.
2. Chữ trên màn hình bằng tiếng Việt. Dùng được trên điện thoại.
3. Lỗi phải hiện cho người dùng đọc, khi đang tải thì hiện "Đang tải...".
4. Sau code, chỉ tôi cách kiểm tra trên trình duyệt.
```

---

## 6. Chuỗi prompt

Chạy `npm run dev`, mở `http://localhost:3000`. Trong `.env.local` để `NEXT_PUBLIC_UI_MOCK=true`.

### Prompt 1: Lớp gọi API

**Mục tiêu:** mọi việc lấy dữ liệu nằm trong một file. Sau này đổi từ giả sang thật chỉ cần đổi một dòng cấu hình.

```text
Viết src/components/crowflow/api.ts ("use client" không cần). Có các hàm:
register(input), login(login, password), logout(), getMe(), getUsers(), getTasks(), getTask(id), createTask(input), updateTask(id, patch), deleteTask(id).
Đường dẫn: [dán bảng API].
Khi process.env.NEXT_PUBLIC_UI_MOCK === "true": không gọi mạng, dùng bản sao của mockTasks và mockUsers trong bộ nhớ.
Có hằng số MOCK_USERNAME = "dung" để đổi người đang đăng nhập giả.
Khi false: gọi fetch thật. Nếu ok=false thì throw Error(error.message).
```

- **Mong đợi:** chưa thấy gì trên màn hình. `npm run build` không lỗi.

### Prompt 2: Đăng nhập, đăng ký

```text
Viết src/app/(web)/login/page.tsx và register/page.tsx, dùng hàm trong "@/components/crowflow/api".
Đăng nhập: ô "Username hoặc email", "Mật khẩu". Xong thì về "/".
Đăng ký: username (chữ thường không dấu, không cách), email, tên hiển thị, mật khẩu (từ 8 ký tự). Xong thì về "/login".
Nút bị khóa trong lúc gửi.
```

- **Kiểm tra:** vào `/login` và `/register`. Bỏ trống rồi bấm: hiện lời nhắc. Điền đủ thì chuyển trang.

### Prompt 3: Danh sách task

```text
Viết src/app/(web)/page.tsx và src/components/Header.tsx, TaskCard.tsx.
Gọi getMe(), lỗi thì chuyển về /login.
Header: tên hiển thị, nút Đăng xuất, nút "Tạo task" chỉ hiện với admin.
Danh sách: tên việc, người nhận (username), hạn theo giờ Việt Nam, trạng thái có màu. Bấm vào thì tới /tasks/{id}. Có lọc theo trạng thái. Quá hạn và chưa "Hoàn thành" thì tô đỏ.
```

- **Kiểm tra:** thấy 2 task giả. Đổi `MOCK_USERNAME` thành `minh`: nút "Tạo task" biến mất.

### Prompt 4: Tạo task

```text
Viết src/app/(web)/tasks/new/page.tsx. Chỉ admin, người khác bị chuyển về "/".
Ô: tên việc; người nhận (danh sách chọn từ getUsers(), hiện tên hiển thị, giá trị là username); hạn (input datetime-local).
Gửi deadline dạng "YYYY-MM-DDTHH:mm:00+07:00". Không cho chọn hạn trong quá khứ.
Tạo xong chuyển tới /tasks/{id}.
```

- **Kiểm tra:** tạo một task, được chuyển sang trang của nó.
- **Lưu ý:** trang chi tiết chưa làm nên có thể thấy 404. Làm tiếp Prompt 5.

### Prompt 5: Chi tiết task

```text
Viết src/app/(web)/tasks/[id]/page.tsx. Lấy id bằng useParams().
Hiện mọi thông tin task.
Người nhận: nút "Bắt đầu làm" khi "Đã giao"; ô ghi tiến độ và ô link nộp kèm nút "Lưu"; khi "Đang làm" có nút "Gửi kiểm tra" (bắt buộc có link).
Admin: khi "Chờ kiểm tra" có nút "Duyệt hoàn thành" và "Trả lại làm tiếp"; có phần sửa tên việc, người nhận, hạn, trạng thái; nút "Xóa" có hỏi lại.
Người khác: chỉ xem.
Link nộp chỉ hiện thành link bấm được nếu bắt đầu bằng http:// hoặc https://.
```

- **Kiểm tra** (đổi `MOCK_USERNAME`): với `minh`, task 1 đi từ "Đã giao" đến "Chờ kiểm tra". Với `dung`, duyệt được. Gõ `/tasks/999` thấy "Không tìm thấy".

### Prompt 6: Nối API thật

Làm sau khi phần của Dũng và Kiên đã merge.

1. `git pull origin main --no-rebase`, `npm install`.
2. Xin khóa từ nhóm, điền `.env.local`. Đặt `NEXT_PUBLIC_UI_MOCK=false` và `USE_MOCK=false`.
3. Tắt rồi chạy lại `npm run dev`.

```text
Giao diện chạy với dữ liệu giả nhưng lỗi với API thật.
Bước tôi làm: [..]
Tab Network của trình duyệt (F12), yêu cầu lỗi: [đường dẫn, mã số, nội dung Response]
File api.ts: [dán]
Lỗi ở giao diện hay ở API? Nếu ở giao diện thì sửa. Nếu ở API thì viết lời nhắn cho chủ file.
```

- **Mong đợi:** đăng ký, đăng nhập, thấy task trong Sheet.

### Prompt 7: Điện thoại

```text
Rà các file giao diện sau: [dán]. Sửa để dùng tốt ở màn hình rộng 375px: không cuộn ngang, nút đủ to, chữ dễ đọc. Không đổi chức năng.
```

- **Kiểm tra:** F12, bật chế độ điện thoại (`Ctrl + Shift + M`).

### Prompt 8: Card "Liên kết Zalo" (Cách 3 — phương án D5-B)

> Chạy sau khi Dũng/Duyên/Kiên đã xong phần backend + bot (xem [CrowFlow-ZaloId-Setup.md](CrowFlow-ZaloId-Setup.md)). Mục tiêu: **admin và member tự liên kết Zalo của chính mình chỉ với 1 nút Copy + 1 tin nhắn**, không nhập tay `zaloId`/`username`/`email`. **Chỉ sửa trong vùng của Huy** (`src/app/(web)/settings/page.tsx` + component mới `src/components/crowflow/ZaloLinkCard.tsx`); **không** đụng `api.ts`, `store.tsx`, `src/app/api/**`, `src/lib/**`, `src/contracts/`, `src/mocks/`, `package.json`.

```text
Bạn là lập trình viên front-end hướng dẫn tôi. Trả lời bằng tiếng Việt, ngắn gọn, mỗi lần một bước, đưa TOÀN BỘ nội dung file và ghi rõ đường dẫn.

Tôi là Huy, phụ trách giao diện CrowFlow. Tôi CHỈ được sửa: src/app/(web)/, src/components/, src/app/layout.tsx, src/app/globals.css. Không viết API, không đụng src/lib, src/contracts, src/mocks, package.json, không cài thư viện. Dùng shadcn/ui có sẵn, cn() từ "@/lib/utils" và icon lucide-react. Chữ trên màn hình tiếng Việt.

Nhiệm vụ: thêm card "Liên kết Zalo" vào trang /settings (component "use client" mới: src/components/crowflow/ZaloLinkCard.tsx) theo Cách 3 đã chốt.

A. Lấy phiên thật (phương án D5-B, không đụng store.tsx / AuthCard):
1. Khi mount, gọi thẳng fetch('/api/auth/me', { credentials: 'include' }).
   - 200 { ok:true, data:{ user } }: hiển thị displayName (username), quyền admin/member, trạng thái liên kết lấy từ data.user.zaloId ("" = "Chưa liên kết", khác rỗng = "Đã liên kết"; có thể che bớt ID, KHÔNG hiển thị passwordHash).
   - 401: hiện form nhỏ "Đăng nhập xác minh để liên kết với tài khoản trên hệ thống" gồm ô "Username hoặc email" + "Mật khẩu", nút "Đăng nhập", link sang /register nếu chưa có tài khoản. Gửi fetch('/api/auth/login', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({login, password}) }). Thành công thì lưu data.user vào state của card và cho bấm tạo mã. KHÔNG lưu mật khẩu vào localStorage, KHÔNG dùng zaloLinked / toggleZaloLink() mô phỏng trong store.tsx.
2. Mọi fetch trong card phải có credentials:'include' và gọi trực tiếp, KHÔNG đi qua api.ts (vì api.ts khi NEXT_PUBLIC_UI_MOCK=true chạy mock riêng, không tạo cookie). Khi NEXT_PUBLIC_UI_MOCK=false và auth UI chính đã có cookie, bước đăng nhập phụ này tự động không hiện.

B. Tạo mã & hướng dẫn (Happy path):
1. Nút "Tạo mã liên kết" gọi POST /api/zalo/link (không gửi body, không gửi userId/role). Khi chờ: nút bị khóa, hiện "Đang tạo mã...".
2. Thành công 200 { ok:true, data:{ code, expiresAt } }: hiện ô mã chỉ đọc (dễ bôi chọn, xuống dòng được), nút "Sao chép" (navigator.clipboard, báo "Đã sao chép"; nếu trình duyệt chặn thì hướng dẫn bôi tay), thời điểm hết hạn theo giờ Việt Nam + nhắc "Mã có hạn 10 phút".
3. Hiện cảnh báo nguyên ý: "Chỉ bạn được giữ mã này. Hãy mở chat riêng với bot CrowFlow và gửi đúng nội dung link <mã> từ Zalo của chính bạn. Không gửi nhờ người khác, không dán mã vào nhóm."
4. Nút "Làm mới trạng thái" gọi lại GET /api/auth/me sau khi đã nhắn bot (có thể tự kiểm tra cách 5 giây trong lúc chờ, dừng khi thành công hoặc khi rời trang). Từ "Chưa liên kết" đổi thành "Đã liên kết" phải đến từ API thật, không tự bật trong localStorage.

C. Hủy / đổi liên kết:
1. Khi đã liên kết: nút "Hủy liên kết Zalo" có hỏi lại xác nhận, gọi DELETE /api/zalo/link, rồi làm mới GET /api/auth/me. Ghi chú: "Hủy chỉ gỡ liên kết Zalo, không thay đổi quyền trên Sheet."
2. Muốn đổi số Zalo: hủy liên kết cũ rồi mới tạo mã mới (bot không tự ghi đè liên kết đang có).
3. (Tách bước riêng, chỉ khi làm panel admin) Nút hủy hộ gọi DELETE /api/zalo/link?userId=<số nguyên dương> với id số lấy từ GET /api/auth/users — TUYỆT ĐỐI không dùng id chuỗi trong localStorage mock.

D. Đủ 3 trạng thái UI:
- Thành công: đăng nhập xác minh → tạo mã → copy → gửi link <mã> trong chat riêng → làm mới thấy "Đã liên kết"; hủy thấy "Chưa liên kết".
- Lỗi / nhập thiếu: 401 → hiện form đăng nhập; 500 → "Chức năng liên kết Zalo chưa được cấu hình secret trên máy chủ."; 403 → "Chỉ admin được hủy liên kết của tài khoản khác."; 400/404 hoặc lỗi mạng → hiện error.message từ response hoặc "Không thể kết nối, vui lòng thử lại."; không tự đoán/hardcode secret, không giả vờ liên kết thành công.
- Trống / Mobile 375px: chưa liên kết → badge "Chưa liên kết" + hướng dẫn 3 bước (đăng nhập → tạo mã → nhắn bot); mã dài ~90-120 ký tự phải xuống dòng (break-all), không cuộn ngang; nút đủ to, chữ dễ đọc; lúc tải hiện "Đang tải..." / "Đang tạo mã...".

E. Sau khi viết xong: chạy npm run typecheck, npm run lint, npm test, npm run build và hướng dẫn tôi kiểm tra trên trình duyệt.
```

- **Kiểm tra trên máy local (một tiến trình Node, `USE_MOCK=true` dùng chung RAM giữa web và webhook):**
  1. Điền `ZALO_LINK_SECRET` (giá trị thật, chỉ trong `.env.local`, không commit) + `SESSION_SECRET`; chạy `npm run dev`.
  2. Vào `/settings` → đăng nhập xác minh `minh` / `itsc2026` (tài khoản member mock đang `zaloId: ""`) → bấm "Tạo mã liên kết" → Copy.
  3. Mở **chat riêng** với bot Zalo, gửi `link <mã>` → bot báo *"Đã liên kết Zalo với Minh (minh), quyền: member..."* → quay lại web bấm "Làm mới trạng thái" → hiện **"Đã liên kết"**. Thử nhắn giao việc từ Zalo này → bot chào Minh nhưng **không** tạo task.
  4. Bấm "Hủy liên kết Zalo" → "Chưa liên kết". Lặp với `dung` / `itsc2026` (mock đã có `zaloId: "zalo-admin"`, nên hủy liên kết cũ trước khi test tạo mã) → bot báo `quyền: admin` và giao việc `y/n` hoạt động lại.
  5. Thử mã hết hạn / mã sai / thiếu `ZALO_LINK_SECRET` → hiện đúng thông báo lỗi, không sập trang. F12 bật 375px: không cuộn ngang, mã xuống dòng.
- **Tránh lỗi hay gặp:** nếu `POST /api/zalo/link` trả `401`, card đang không có cookie thật (kiểm tra `credentials: 'include'` và đăng nhập qua `/api/auth/login`); nếu web báo "Đã liên kết" nhưng bot vẫn bảo "chưa được cấp quyền", UI đang đọc `zaloLinked` localStorage thay vì `GET /api/auth/me`, hoặc `USE_MOCK=true` trên Vercel làm web/webhook khác instance RAM.

### Prompt sửa lỗi dùng chung

```text
Tôi làm: [..]. Tôi mong: [..]. Tôi thấy: [..].
Lỗi trong Terminal hoặc Console (F12): [dán nguyên văn]
File: [đường dẫn và nội dung]
Giải thích ngắn rồi sửa, chỉ trong vùng của tôi.
```

| Lỗi hay gặp | Nguyên nhân |
|---|---|
| Nhắc tới `useState` và "Server Component" | Thiếu dòng `"use client"` ở đầu file |
| "Hydration failed" | Nội dung hiển thị ở máy chủ và trình duyệt khác nhau. Dán lỗi cho AI |
| Đổi `.env.local` không ăn | Chạy lại `npm run dev` |

---

## 7. Bàn giao và review

### Bàn giao
1. `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` không lỗi (CI xanh).
2. `git status`, chỉ thấy file trong vùng của bạn; không có khóa bí mật.
3. Commit dạng `feat: ...`, push nhánh `huy` (hoặc `feature/<ten>`), tạo PR có `Closes #...` + cách kiểm tra và kết quả, nhờ Dũng review; merge bằng **Squash and merge** (`CONTRIBUTING.md`).
4. Gửi nhóm ảnh chụp 5 trang (và thêm card "Liên kết Zalo" khi làm Prompt 8).

### Checklist riêng khi bàn giao card "Liên kết Zalo"
- [ ] Card gọi `GET /api/auth/me`, `POST /api/zalo/link`, `DELETE /api/zalo/link` bằng `fetch` trực tiếp có `credentials: "include"`, không đi qua nhánh mock của `api.ts`.
- [ ] Trạng thái "Đã liên kết" lấy từ `user.zaloId` của API thật; không dùng `zaloLinked` / `toggleZaloLink()` trong `store.tsx`; không lưu mật khẩu hay mã liên kết vào `localStorage`.
- [ ] Có đủ 3 trạng thái: thành công, lỗi/thiếu mã (401/403/404/500/mạng), trống & 375px (mã dài xuống dòng, không cuộn ngang).
- [ ] Không dán mã vào nhóm, không hiển thị `passwordHash`, không tự đổi `role`; PR chỉ chứa file trong vùng Huy.

### Bạn review Dũng
- [ ] PR chỉ có file trong `api/tasks`, `api/zalo`, `lib/zalo`, hoặc khung ngày 1
- [ ] Không có token, khóa, `.env.local`
- [ ] `npx tsx src/app/api/tasks/permissions.test.ts` ra 8 dòng `PASS`
- [ ] Mở `http://localhost:3000/api/tasks` thấy dữ liệu (khi `USE_MOCK=true` và đã đăng nhập qua `/api/auth/*`)
- [ ] Tên trường và trạng thái đúng contract
- [ ] Nhắn bot: có trả lời

---

## 8. Câu hỏi thường gặp

**Tải lại trang thì task vừa tạo mất?** Đang dùng dữ liệu giả. Đúng như thiết kế.

**Muốn thêm trang gán chức vụ?** Không nằm trong MVP. Chức vụ gán trên Sheet.

**Muốn đẹp hơn?** Làm đúng chức năng trước. Làm đẹp ở tuần 3 nếu còn giờ.

**API thiếu dữ liệu mình cần?** Đừng tự thêm. Nhắn chủ API và cả nhóm.

**Vì sao card "Liên kết Zalo" bắt đăng nhập lại dù web đã hiện tên tôi?** Web đang đăng nhập giả bằng `localStorage` (`NEXT_PUBLIC_UI_MOCK=true`), chưa có cookie phiên thật `crowflow_session`. Card cần phiên thật để `/api/zalo/link` biết đúng `user.id` của bạn; đây là bước xác minh một lần, không lưu mật khẩu. Khi làm xong D5-A (`NEXT_PUBLIC_UI_MOCK=false`), form phụ này tự biến mất.

**Vì sao bot vẫn báo "chưa được cấp quyền" dù web hiện "Đã liên kết"?** Kiểm tra trạng thái đang đọc từ `GET /api/auth/me` hay từ biến mô phỏng `zaloLinked`; trên Vercel nếu vẫn `USE_MOCK=true`, `mockStore` nằm trong RAM riêng của từng serverless instance nên web và webhook có thể không thấy nhau (cần `USE_MOCK=false` + Google Sheet thật).
