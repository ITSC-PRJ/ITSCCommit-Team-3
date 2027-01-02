# CrowFlow — Rà soát vấn đề tồn đọng

> **Ngày rà soát:** 31/12/2026  
> **Phạm vi:** toàn bộ repo (backend, frontend, thư viện, tests, CI, tài liệu, cấu hình).  
> **Trạng thái:** Ghi nhận ngày 31/12/2026. **Cập nhật 03/01/2027:** #1 đã sửa qua PR #35 (Kiên bỏ fallback `SESSION_SECRET`, Dũng đã đặt `SESSION_SECRET` trên Vercel Production); #3–#7, #10, #11 đã merge qua PR #33 (commit `397fedd`); xử lý trùng tên A0 (D6) đã merge qua PR #37; card “Liên kết Zalo” đã merge qua PR #34. Còn lại: #2, #8, #9 (phần chat nhóm / Pending mồ côi), #12, #13, #14.  
> **Loại trừ:** các vấn đề đã có trong tài liệu/đã biết: UI chạy `localStorage` chưa nối API thật toàn bộ (`store.tsx`, `api.ts` chưa được import), production còn thiếu 3 biến Google Sheets (`GOOGLE_*`) nên `/api/auth/login` chưa chạy được, tách mật khẩu sang SQL/Sheet không lộ mật khẩu, một số tài liệu tiến độ có thể chưa đồng bộ.

---

## 1. Cao — nên xử lý trước demo/deploy

| # | Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|---|
| 1 | **Lỗ hổng giả mạo JWT phiên khi production vẫn `USE_MOCK=true`**: `getSessionSecretKey` chỉ `throw` khi `NODE_ENV === "production"` **và** `USE_MOCK !== "true"`. Nếu Vercel production còn `USE_MOCK=true` mà thiếu `SESSION_SECRET` thì dùng secret hardcode `DEV_FALLBACK_SECRET`; ai đọc repo cũng ký được JWT `sub=1` để thành admin. | `src/lib/auth/session.ts:7,14-24`; README khuyến nghị lần deploy đầu đặt `USE_MOCK=true` | Chặn tuyệt đối khi `NODE_ENV=production` thiếu `SESSION_SECRET` (bỏ điều kiện `USE_MOCK !== "true"`), hoặc bắt buộc đặt `SESSION_SECRET` thật trên Vercel trước khi deploy. **Đã sửa (PR #35):** `getSessionSecretKey()` throw khi `NODE_ENV=production` thiếu `SESSION_SECRET` kể cả `USE_MOCK=true`; Dũng đã đặt `SESSION_SECRET` thật trên Vercel Production (03/01/2027). |
| 2 | **Tài liệu SQL mâu thuẫn trực tiếp với quyết định “chỉ dùng Google Sheets”**: `database/schema.sql` mô tả MySQL/TiDB (9 bảng, view `v_public_events`/`v_public_tasks`), `database/sheet-view-guide.md` dùng 3 tab `Su_Kien / Du_Lieu_Viec / Xem_Viec`; trong khi AGENTS/README/design chốt “KHÔNG dùng database” và 3 tab `Users / Tasks / Pending`. Dễ gây hiểu nhầm cho thành viên/mentor. | `database/schema.sql:1-9`; `database/sheet-view-guide.md:8-12,29-58` | Nhóm chốt: chuyển vào `docs/archive/`, xóa khỏi nhánh chính, hoặc ghi rõ đầu file “đề xuất cũ, không áp dụng”. |
| 3 | **CI/`npm test` không chạy test thật**: `npm test` chỉ chạy `tests/smoke.test.mjs` (2 test kiểm tra file tồn tại). Toàn bộ `auth.test.ts`, `permissions.test.ts`, `sheetStore.test.ts`, `chat.test.ts`, `link.test.ts`, `linkToken.test.ts`, `route.test.ts`, AI tests đều không nằm trong CI; `smoke.test.mjs` cũng chưa kiểm tra `ZALO_LINK_SECRET`. | `package.json:8`; `.github/workflows/ci.yml:26-32`; `tests/smoke.test.mjs:55-66` | Thêm bước chạy test `npx tsx` (hoặc script `test:unit`) vào CI/`package.json`; bổ sung `ZALO_LINK_SECRET=` vào smoke test. **Đã sửa (PR #33, merge commit `397fedd`):** `npm test` chạy thêm `tests/run-unit.mjs` cho các test `.test.ts`; `tests/smoke.test.mjs` kiểm `ZALO_LINK_SECRET=`. |

---

## 2. Trung bình — logic / bảo mật / vận hành

| # | Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|---|
| 4 | **Lệnh `link` bắt nhầm mọi tin bắt đầu bằng chữ “link”**: `parseZaloLinkCommand` chỉ kiểm tra token đầu là `link`; tin như `"link https://drive..."` hay `"link slide cho Minh..."` bị trả lời lỗi mã liên kết thay vì đi tiếp luồng AI giao việc. | `src/lib/zalo/linkToken.ts:143-148`; `src/lib/chat/handleChatMessage.ts` (Bước 0) | Chỉ coi là lệnh link khi đúng cú pháp (ví dụ token thứ 2 bắt đầu bằng `ZL1.`, hoặc đúng 1 tham số trông giống mã); trường hợp khác trả `null` để đi luồng thường. **Đã sửa (PR #33, merge commit `397fedd`):** `parseZaloLinkCommand` chỉ nhận lệnh `link` khi token thứ 2 bắt đầu bằng `ZL1.` hoặc đúng một từ `link`; test trong `linkToken.test.ts`. |
| 5 | **`mockStore.findUserByLogin` phân biệt hoa/thường, khác `sheetStore`**: route `/api/auth/login` không lowercase `login`; `sheetStore` có lowercase còn `mockStore` so sánh `===` → demo `USE_MOCK=true` đăng nhập `"Dung"` hoặc email viết hoa sẽ fail, nhưng khi dùng Sheet thật lại thành công. | `src/app/api/auth/login/route.ts:21`; `src/mocks/mockStore.ts:18-19`; `src/lib/sheets/sheetStore.ts:312-316` | Chuẩn hoá `login` lowercase/trim trong route hoặc trong `mockStore.findUserByLogin` (vùng khóa của Dũng, cần đồng ý). **Đã sửa (PR #33, merge commit `397fedd`):** chuẩn hóa `trim().toLowerCase()` trong `mockStore.findUserByLogin` + test `src/mocks/mockStore.test.ts`. |
| 6 | **`PATCH /api/tasks/[id]` cho phép đặt deadline quá khứ** trong khi `POST /api/tasks` chặn; admin sửa deadline qua API có thể tạo task hết hạn ngay, ảnh hưởng logic nhắc hạn Apps Script/trạng thái. | `src/app/api/tasks/[id]/route.ts:62-65,158-162`; `src/app/api/tasks/route.ts:42-47` | Thêm kiểm tra `Date.parse(deadline) > Date.now()` như POST (hoặc ghi rõ nếu spec cho phép quá khứ). **Đã sửa (PR #33, merge commit `397fedd`):** PATCH từ chối deadline quá khứ (`400`) + test `src/app/api/tasks/[id]/route.test.ts`; đã cập nhật Tài liệu 2-Dũng. |
| 7 | **`sendZaloMessage` ghi nguyên nội dung tin trả lời vào log khi thiếu `ZALO_BOT_TOKEN`**: log có thể chứa Zalo ID người gửi, tên task, người nhận, link... Mâu thuẫn với nỗ lực chỉ log metadata của webhook. | `src/lib/zalo/sendMessage.ts:4-7`; `src/app/api/zalo/webhook/route.ts:45-56` | Khi thiếu token chỉ log `chatId`/độ dài hoặc không log nội dung ở production. **Đã sửa (PR #33, merge commit `397fedd`):** `sendZaloMessage` khi thiếu token chỉ log `chatId` + số ký tự + test `src/lib/zalo/sendMessage.test.ts`. |
| 8 | **Ghi Google Sheet không nguyên tử**: `register` quét `listUsers()` rồi `createUser`; `sheetStore` sinh `id = max + 1` và đọc-sửa-ghi từng dòng, không có lock/transaction → 2 request đồng thời có thể trùng username/id hoặc ghi đè bản chờ. | `src/app/api/auth/register/route.ts:76-94`; `src/lib/sheets/sheetStore.ts:315-332,437-468` | Chấp nhận cho MVP nhưng nên ghi chú rủi ro; nếu cần dùng lock Apps Script/Sheet hoặc kiểm tra lại sau khi ghi. |
| 9 | **Liên kết Zalo chấp nhận trong chat nhóm và Pending mồ côi khi đổi Zalo**: `IncomingMessage` không có loại chat nên bot vẫn nhận `link` trong nhóm (trả lời công khai tên/role); Pending lưu theo `zalo_id` cũ sẽ không còn chủ nếu admin đổi Zalo. | `src/contracts/types.ts` (`IncomingMessage`); `src/lib/chat/handleChatMessage.ts` (Bước 0); `src/lib/sheets/sheetStore.ts` (`getPending`) | Ghi nhận giới hạn; muốn chặt hơn cần thêm loại chat vào contract hoặc dọn Pending khi `DELETE /api/zalo/link` (vùng Dũng/Kiên, cần chốt). **Cập nhật:** phần xử lý trùng tên A0 đã làm ở PR #37; phần chat nhóm / Pending mồ côi vẫn mở. |

---

## 3. Thấp — lệch tài liệu / cấu hình / UI

| # | Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|---|
| 10 | ~~`.env.example` đã có 12 biến (thêm `ZALO_LINK_SECRET`), nhưng README vẫn ghi “11 biến”, Tài liệu 1 mục d7 chưa liệt kê `ZALO_LINK_SECRET`~~ — **đã sửa README (12 biến) + Tài liệu 1 d7 (thêm `ZALO_LINK_SECRET=`).** Còn lại: `tests/smoke.test.mjs` vẫn chỉ kiểm 11 tên biến (chưa sửa vì là code). | `.env.example:26`; `README.md:22`; `docs/CrowFlow-TaiLieu1-TongQuyTrinh.md:360-377`; `tests/smoke.test.mjs:55-66` | Bổ sung `ZALO_LINK_SECRET=` vào smoke test khi sửa code/tests. **Đã sửa (PR #33, merge commit `397fedd`):** `tests/smoke.test.mjs` kiểm `ZALO_LINK_SECRET=`; `npm test` đã chạy test `.ts`. |
| 11 | ~~Tài liệu 2-Dũng còn đoạn ghi Cách 3 “Chưa triển khai code — chờ phê duyệt phạm vi” trong khi code đã viết xong (chưa commit).~~ — **đã cập nhật trạng thái “Đã triển khai code (chưa commit)” + mô tả file/test đã thêm.** | `docs/CrowFlow-TaiLieu2-Dung.md:354` | — **Đã merge qua PR #31** (merge commit `51d0944`), Tài liệu 2-Dũng và `CrowFlow-ZaloId-Setup.md` đã cập nhật trạng thái. |
| 12 | `npm run lint` có 4 warning cũ: 2 `react-hooks/exhaustive-deps` (`store.tsx:577,1262`), 2 `<img>` (`Badge.tsx`, `CrowMascot.tsx`); thêm cảnh báo `next lint` sắp bị bỏ ở Next 16. Không chặn build. | Kết quả `npx next lint` | Dọn khi tiện; không ưu tiên trước demo. |
| 13 | Mock gán sẵn `dung` ↔ `zalo-admin`, nên khi demo local `USE_MOCK=true` admin phải bấm hủy liên kết (hoặc sửa mock) trước khi liên kết Zalo thật; nếu không bot báo “tài khoản đang liên kết với Zalo ID khác”. | `src/mocks/data.ts:12`; `src/lib/chat/handleChatMessage.ts` (nhánh `currentZaloId !== ""`) | Ghi chú trong kịch bản demo hoặc đổi `zaloId` mock rỗng (cần Dũng thống nhất vì `chat.test.ts` dùng `zalo-admin`). |
| 14 | **Cần nhóm chốt quyền đọc task**: `GET /api/tasks` và `GET /api/tasks/[id]` cho mọi user đã đăng nhập xem toàn bộ task (đúng bảng API hiện tại trong Tài liệu 2-Dũng), nhưng UI lọc member chỉ thấy task của mình (`visibleTasks`). Khi nối API thật, member có thể đọc task người khác qua API nếu gọi trực tiếp. | `src/app/api/tasks/route.ts:49-55`; `src/app/api/tasks/[id]/route.ts:118-130`; `src/components/crowflow/store.tsx:359-364` | Nhóm chốt: giữ “mọi thành viên xem được task của CLB” hay siết API theo `assignee === username` (sửa vùng Dũng, cập nhật spec/test). |

---

## 4. Ghi chú cho người xử lý

- Các mục thuộc vùng khóa (`src/contracts/`, `src/mocks/`, `.env.example`, `package.json`) hoặc vùng thành viên khác cần người phụ trách đồng ý trước khi sửa.
- Ưu tiên đề xuất: **(1) → (3) → (4) → (5) → (6) → (7)**; các mục còn lại ghi nhận để xử lý sau demo.
- Không ghi giá trị secret thật của `.env.local` vào tài liệu hoặc log.
