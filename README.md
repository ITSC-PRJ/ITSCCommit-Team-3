# ITSC Commit · Template Webapp Đội Thi

> **Tech stack chuẩn:** Next.js 15 (App Router) · TypeScript · Tailwind CSS 3.4 · shadcn/ui · **Google Sheets** · Vercel.
> **Sản phẩm: CrowFlow** — web + bot Zalo giao việc và theo dõi việc cho CLB ITSC. **KHÔNG dùng Supabase hay database.**
> Repo đã có khung, hợp đồng dữ liệu, dữ liệu giả và các file tạm theo [Tài liệu 1](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md) (mục d1, f); đội 4 người clone về là làm được ngay theo đúng quy chế cuộc thi.
> **Mới vào đội / chưa biết bắt đầu từ đâu?** Đọc [mục 2.1 Bắt đầu theo vùng của mình](#21-bắt-đầu-theo-vùng-của-mình) và [AGENTS.md](AGENTS.md) mục 4.

---

## Cấu trúc thư mục (Repository Tree)

```text
crowflow/
├── README.md                          # Hướng dẫn chạy, deploy Vercel & thông tin đội
├── CONTRIBUTING.md                    # Quy định nhánh, commit, review & >= 2 PR hợp lệ/người
├── AGENTS.md                          # Luật cho AI + bản đồ vùng làm việc của 4 người
├── components.json                    # Cấu hình shadcn/ui (style new-york, alias @/)
├── package.json                       # Scripts: dev, build, lint, typecheck, test; thư viện đã cài sẵn
├── tsconfig.json                      # TypeScript strict mode, path alias @/* -> ./src/*
├── next.config.ts                     # Cấu hình Next.js
├── tailwind.config.ts                 # Cấu hình Tailwind CSS 3.4 + theme variables
├── .env.example                       # Mẫu 11 biến môi trường CrowFlow (Tài liệu 1, d7)
├── docs/
│   ├── CrowFlow-TaiLieu1-TongQuyTrinh.md  # Tổng quy trình, contract d1-d7, luồng e, mock f, lịch i
│   ├── CrowFlow-TaiLieu2-Dung.md          # Dũng: backend, API task, bot Zalo
│   ├── CrowFlow-TaiLieu2-Huy.md           # Huy: giao diện web (5 trang)
│   ├── CrowFlow-TaiLieu2-Duyen.md         # Duyên: Gemini & luồng hỏi y/n
│   ├── CrowFlow-TaiLieu2-Kien.md          # Kiên: Google Sheet, auth, email & Apps Script
│   ├── design.md                      # Chốt đề, routes, lưu trữ Sheet & UI tokens
│   └── team-progress.md               # Bảng theo dõi Issue & PR đã merge của 4 thành viên
├── .agent/
│   └── skills/                        # Bộ skill cho AI làm việc đúng quy trình đội
│       ├── issue-to-pr/SKILL.md       # Issue -> code -> typecheck/lint/build -> PR
│       ├── vibe-code-review/SKILL.md  # Review diff, bảo mật secret & hiểu code AI
│       └── demo-readiness/SKILL.md    # Fresh clone, deploy Vercel, Slide 10 trang, Video 2 phút
├── .github/
│   ├── workflows/ci.yml               # CI tự động chạy lint, typecheck, test & build trên PR
│   ├── PULL_REQUEST_TEMPLATE.md       # Mẫu PR kèm bảng bằng chứng kiểm tra
│   └── ISSUE_TEMPLATE/                # Mẫu Bug Report, Feature, Task
├── apps-script/
│   └── Code.gs                        # (Kiên, tuần 3) Gửi email task mới & nhắc hạn
├── src/
│   ├── contracts/
│   │   └── types.ts                   # HỢP ĐỒNG chung (d1) — Dũng KHÓA sau ngày 1
│   ├── mocks/
│   │   ├── data.ts                    # mockUsers, mockTasks (f)
│   │   └── mockStore.ts               # Store giả theo interface Store (f)
│   ├── app/
│   │   ├── globals.css                # Tailwind & CSS variables của shadcn/ui
│   │   ├── layout.tsx                 # Root layout & metadata (Huy)
│   │   ├── (web)/                     # Các trang web (Huy); (web) không xuất hiện trong URL
│   │   │   └── page.tsx               # Trang "/" (danh sách task)
│   │   └── api/
│   │       ├── tasks/                 # (Dũng) API xem/tạo/sửa/xóa task + permissions.test.ts
│   │       ├── zalo/webhook/          # (Dũng) Nơi Zalo gửi tin đến
│   │       └── auth/                  # (Kiên) API đăng ký, đăng nhập, phiên
│   ├── components/
│   │   ├── crowflow/                  # (Huy) Store UI, types, mock-data, diff, utils
│   │   ├── layout/                    # (Huy) AppShell & khung trang
│   │   ├── admin/                     # (Huy) Màn hình quản trị
│   │   └── ui/                        # shadcn/ui (Badge, Button, ...)

│   └── lib/
│       ├── utils.ts                   # Hàm cn() dùng cho Tailwind/shadcn
│       ├── store.ts                   # getStore(): USE_MOCK ? mockStore : sheetStore (KHÓA)
│       ├── zalo/                      # (Dũng) Gửi tin Zalo
│       ├── ai/                        # (Duyên) extractTask.ts + file tạm
│       ├── chat/                      # (Duyên) handleChatMessage.ts + file tạm
│       ├── sheets/                    # (Kiên) sheetStore.ts tạm -> đọc/ghi Sheet thật
│       └── auth/                      # (Kiên) session.ts tạm -> cookie + jose
└── tests/
    └── smoke.test.mjs                 # Kiểm thử smoke mặc định (chạy bằng `npm test`)
```

---

## 1. Khi mới nhận link repo

1. Mở link repo BTC gửi. Nếu không truy cập được, báo người gửi link để được cấp quyền.
2. Clone repo về máy và kiểm tra `git status`. [Hướng dẫn trên Windows](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/windows-setup.md)
3. Bình luận vào Issue **Xác nhận môi trường của từng thành viên** do BTC mở sẵn.
4. Một bạn mở PR đầu tiên để điền bảng thành viên bên dưới.

## 2. Cài đặt và chạy local (Windows / PowerShell)

**Yêu cầu công cụ:** Node.js **22+** (khớp với CI).

```powershell
# 1. Cài đặt thư viện (đã gồm google-spreadsheet, google-auth-library, bcryptjs, jose, tsx)
npm install

# 2. Tạo file biến môi trường
Copy-Item .env.example .env.local
# Bắt đầu để USE_MOCK=true và NEXT_PUBLIC_UI_MOCK=true; chỉ điền khóa thật khi tới tuần ghép (xem Tài liệu 1, d7)

# 3. Chạy ứng dụng ở chế độ phát triển
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`. *(Giao diện dùng localStorage mẫu khi `NEXT_PUBLIC_UI_MOCK=true`, nên vẫn thấy dữ liệu mẫu dù chưa có `.env.local`. Riêng API `/api/tasks` cần `USE_MOCK=true` trong `.env.local` **và đã đăng nhập** qua `/api/auth/register` hoặc `/api/auth/login` để có cookie phiên; nếu thiếu một trong hai sẽ trả `401 UNAUTHORIZED`.)*

**Các lệnh kiểm tra trước khi mở PR (CI cũng chạy đúng 4 lệnh này):**

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

Test riêng của từng vùng chạy bằng `npx tsx` (ví dụ `npx tsx src/app/api/tasks/permissions.test.ts`).

**Thêm component `shadcn/ui` mới:**

```powershell
npx shadcn@latest add card input dialog
```

### 2.1 Bắt đầu theo vùng của mình

Đọc [Tài liệu 1: Tổng quy trình](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md) một lần, rồi đọc **Tài liệu 2 của mình**. Không cài thêm thư viện, không đổi `src/contracts/types.ts`, không sửa vùng người khác.

| Bạn là | Đọc | Làm trước | File tạm ngày 1 cần thay |
|---|---|---|---|
| **Dũng** | `docs/CrowFlow-TaiLieu2-Dung.md` | Giữ khung + contract/mock; làm `src/app/api/tasks/`, `src/lib/zalo/`, webhook | `src/lib/store.ts` (giữ nguyên) |
| **Huy** | `docs/CrowFlow-TaiLieu2-Huy.md` | Lớp gọi API ở `src/components/crowflow/`, `/login`, `/register`, danh sách task | `src/app/(web)/page.tsx` (Prompt 3) |
| **Duyên** | `docs/CrowFlow-TaiLieu2-Duyen.md` | Lấy `GEMINI_API_KEY`, làm `extractTask`, test 8 câu | `src/lib/ai/extractTask.ts`, `src/lib/chat/handleChatMessage.ts` |
| **Kiên** | `docs/CrowFlow-TaiLieu2-Kien.md` + Tài liệu 1 mục **d5, e2, g4, i** | Tạo Sheet 3 tab, lấy service account, làm `sheetStore`, auth + Apps Script | `src/lib/sheets/sheetStore.ts`, `src/lib/auth/session.ts` |

Contract đọc/ghi nằm ở `src/contracts/types.ts` (`Store`, `Task`, `User`, `ApiResponse`, `ExtractResult`); dữ liệu giả nằm ở `src/mocks/data.ts` và `src/mocks/mockStore.ts`. `sheetStore` và `/api/auth/*` đã có bản thật (PR #9, #10); khi ghép Sheet thật, đổi `USE_MOCK=false` (và `NEXT_PUBLIC_UI_MOCK=false` khi UI sẵn sàng) trong `.env.local` và trên Vercel, đồng thời cấu hình `SESSION_SECRET` + các biến `GOOGLE_*`.

## 3. Deploy lên Vercel

1. Kết nối repo đội trên [Vercel](https://vercel.com) (Framework Preset: **Next.js**, Node 22).
2. Trong **Project Settings → Environment Variables**, nhập **mọi biến** trong `.env.example` với giá trị thật (xem Tài liệu 1 mục d7 & g4 để lấy khóa). Đặt `USE_MOCK=true` và `NEXT_PUBLIC_UI_MOCK=true` cho lần deploy đầu.
3. Bấm **Deploy** (hoặc chạy `npx --yes vercel --prod`), chép link Vercel dán vào **`NEXT_PUBLIC_APP_URL` trên Vercel → Production** rồi **Redeploy** (bot dùng link này để gửi `/tasks/{id}`). Chỉ sửa `.env.local` trên máy thì không đổi được link bot trên mạng.
4. Gắn webhook Zalo tới `https://<link-vercel>/api/zalo/webhook` theo [Tài liệu 2-Dũng, Prompt 6](docs/CrowFlow-TaiLieu2-Dung.md) (có `ZALO_WEBHOOK_SECRET`).
5. Sau khi phần Sheet của Kiên merge, đổi `USE_MOCK=false` (và `NEXT_PUBLIC_UI_MOCK=false` khi API sẵn sàng) rồi Redeploy.
6. Sau khi vào **Vercel → Settings → Git → Connect Git Repository** (nhánh Production: `main`), mỗi lần merge PR vào `main` Vercel tự deploy bản mới nhất. Nếu chưa nối Git thì mỗi lần cập nhật chạy `npx --yes vercel --prod`.

## 4. Quy tắc làm việc & Vibe Coding

- Đọc [đề chính thức](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/project-brief.md), [Tài liệu 1](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md) và điền [docs/design.md](docs/design.md) trước khi chia Issue song song.
- **Không push thẳng lên `main`**. Nhánh làm việc theo tên người (`dung`, `huy`, `duyen`, `kien`); nhánh PR dùng `feature/<ten-tinh-nang>` hoặc `fix/<ten-loi>`, commit `feat:/fix:/docs:/test:/chore:`. Chi tiết: [CONTRIBUTING.md](CONTRIBUTING.md) và [Tài liệu 1 mục h](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md).
- Mỗi thành viên cần **tối thiểu 2 PR hợp lệ** được merge vào `main` với review chéo của đồng đội; PR ghi `Closes #...` và đề xuất **Squash and merge**.
- Khi dùng AI vibe code: AI tự đọc [AGENTS.md](AGENTS.md), [docs/design.md](docs/design.md), [Tài liệu 1](docs/CrowFlow-TaiLieu1-TongQuyTrinh.md) và Tài liệu 2 của mình. Tác giả bắt buộc đọc `git diff`, chạy thử luồng chính + lỗi, và giải thích được code trước khi merge.
- Tài liệu chi tiết: [Quy trình GitHub](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/github-workflow.md) · [Playbook 4 thành viên](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/team-playbook.md) · [Bảng tiến độ](docs/team-progress.md).

---

## Thông tin sản phẩm và đội

| Nội dung | Thông tin |
|---|---|
| Sản phẩm | **CrowFlow** — web + bot Zalo giao việc và theo dõi tiến độ cho CLB ITSC. Admin giao việc qua bot/form web, người nhận báo "Đang làm", nộp link sang "Chờ kiểm tra", Admin duyệt "Hoàn thành". Dữ liệu lưu ở Google Sheets (3 tab `Users`, `Tasks`, `Pending`), không dùng database. |
| Hồ sơ bàn giao | Repo: https://github.com/ITSC-PRJ/ITSCCommit-Team-3 · Web: https://crowflow.vercel.app · Slide (tối đa 10 trang) và video demo dự phòng (tối đa 2 phút): chuẩn bị ở WS3 |

| Thành viên | Link GitHub cá nhân | Phần việc phụ trách |
|---|---|---|
| Dũng | https://github.com/WindyDo-coding | Khung dự án, contract/mock, API `/api/tasks`, webhook & gửi tin Zalo, deploy Vercel |
| Huy | https://github.com/LeNhatHuy812 | Giao diện web (`src/app/(web)/`, `src/components/`), layout & CSS |
| Duyên | https://github.com/duyennhm | Gemini `extractTask`, luồng hỏi y/n `handleChatMessage` |
| Kiên | https://github.com/TKien2808 | Google Sheet `sheetStore`, đăng nhập/phiên, email & Apps Script |
