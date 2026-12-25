# CrowFlow – Tài liệu 2: Huy (Giao diện web)

Đọc Tài liệu 1 trước. Người bạn review: **Dũng**. Dũng cũng review bạn.

> **Khung ngày 1 đã có sẵn:** `src/contracts/types.ts`, `src/mocks/{data,mockStore}.ts`, `.env.example`, `package.json` (không dùng Supabase). Trang `src/app/(web)/page.tsx` là bản khởi đầu — bạn thay ở **Prompt 3**. Seed `.env.local` từ `.env.example` với `NEXT_PUBLIC_UI_MOCK=true` là thấy 2 task giả ngay. Xem thêm [README mục 2.1](../README.md#21-bắt-đầu-theo-vùng-của-mình) và [AGENTS mục 4](../AGENTS.md#4-bản-đồ-vùng-làm-việc-ai-đọc-file-nào-sửa-file-nào).

---

## 1. Phần việc của bạn

Bạn làm **mọi thứ người dùng nhìn thấy trên web**. Người dùng chỉ biết CrowFlow qua các màn hình của bạn. Web cũng là cách dự phòng khi bot Zalo không chạy.

Có 5 trang: đăng ký, đăng nhập, danh sách task, tạo task, chi tiết task.

| Bạn nhận | Từ ai | Khi chưa có thì dùng |
|---|---|---|
| Khung dự án, mock | Dũng | |
| API `/api/tasks` | Dũng | `NEXT_PUBLIC_UI_MOCK=true` |
| API `/api/auth` | Kiên | `NEXT_PUBLIC_UI_MOCK=true` |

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
4. Gửi nhóm ảnh chụp 5 trang.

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
