# Hướng dẫn thiết kế Google Sheet công khai (Tối giản cho nhiều sự kiện)

File này đi kèm với [`database/schema.sql`](./schema.sql).
Mục tiêu: **MySQL** giữ toàn bộ dữ liệu gốc và thông tin nhạy cảm (`password_hash`, `email`, `zalo_id`, `pending_tasks`); **Google Sheet** chỉ nhận bản đồng bộ 1 chiều, **cố định đúng 3 tab**, sạch gọn kể cả khi CLB có hàng chục sự kiện.

---

## 1. Quyền truy cập & Nguyên tắc bảo mật

- **Service Account:** Quyền **Người chỉnh sửa (Editor)** — chỉ dùng để backend đồng bộ 1 chiều từ 2 View `v_public_events` và `v_public_tasks` sang tab `Su_Kien` và `Du_Lieu_Viec`.
- **Thành viên CLB (Member):** Quyền **Người xem (Viewer)** (hoặc chọn **Chế độ xem bộ lọc / Filter Views** để tự lọc việc của bản thân mà không ảnh hưởng người khác).
- **Tuyệt đối không đưa lên Sheet:** `password_hash`, `email`, `username`, `zalo_id`, `pending_tasks`, các dòng đã xóa (`deleted_at IS NOT NULL`).

---

## 2. Cấu trúc 3 tab cố định

### Tab 2: `Su_Kien` *(Đồng bộ từ `v_public_events`)*

Dòng 1 (cố định, đóng băng hàng 1):

| Cột | Tên cột (Dòng 1) | Ví dụ | Ghi chú |
|---|---|---|---|
| **A** | `Mã SK` | `WS-26` | `event_code` |
| **B** | `Tên sự kiện` | `Workshop AI 2026` | `event_name` |
| **C** | `Nhãn lọc` | `[WS-26] Workshop AI 2026` | `event_label` — làm nguồn Dropdown cho `Xem_Viec` |
| **D** | `Trạng thái` | `Đang diễn ra` | `Đang diễn ra` hoặc `Hoàn thành` |
| **E** | `Hạn sự kiện` | `15/01/2027` | Đổi từ `deadline_utc` sang giờ Việt Nam (`+07:00`) |
| **F** | `Tiến độ` | `11 / 24` | `done_tasks` / `total_tasks` |
| **G** | `% Hoàn thành` | `46%` | `progress_ratio` (định dạng `%`) |
| **H** | `Thanh tiến độ` | *(biểu đồ ngang)* | Công thức ô `H2`: `=IF(A2=""; ""; SPARKLINE(G2; {"charttype"\"bar"; "max"\1; "color1"\"#22c55e"}))` |

---

### Tab 3: `Du_Lieu_Viec` *(Đồng bộ từ `v_public_tasks` — có thể ẩn tab này nếu chỉ muốn Member xem ở `Xem_Viec`)*

Dòng 1 (cố định, đóng băng hàng 1):

| Cột | Tên cột (Dòng 1) | Ví dụ | Ghi chú |
|---|---|---|---|
| **A** | `ID` | `15` | `task_id` (số nguyên) |
| **B** | `Sự kiện` | `[WS-26] Workshop AI 2026` | `event_label` (hoặc `Việc lẻ`) |
| **C** | `Trạng thái SK` | `Đang diễn ra` | `event_status` (dùng để ẩn sự kiện đã đóng ở bộ lọc mặc định) |
| **D** | `Công việc` | `Làm slide khai mạc` | `task_title` |
| **E** | `Phụ trách` | `Minh, Lan` | Chỉ hiện `display_name`, không hiện email/zalo |
| **F** | `Hạn chót` | `20:00 08/01/2027` | Đổi từ `deadline_utc` sang giờ Việt Nam (`+07:00`) |
| **G** | `Trạng thái` | `Đang làm` | `Đã giao` / `Đang làm` / `Chờ kiểm tra` / `Hoàn thành` |
| **H** | `Link nộp` | `Mở bài` | Khi có URL, ghi `=HYPERLINK("https://...", "Mở bài")`; rỗng nếu chưa nộp |

---

### Tab 1: `Xem_Viec` *(Giao diện chính tối giản cho Member)*

#### Bố cục các ô
- **Dòng 1 (`A1:G1`, gộp ô):** `CROWFLOW · BẢNG THEO DÕI CÔNG VIỆC CLB ITSC`
- **Dòng 2 (Thanh lọc):**
  - `A2`: `Chọn sự kiện:`
  - `B2`: **Dropdown** *(Dữ liệu → Xác thực dữ liệu → Trình đơn thả xuống)* gồm các lựa chọn cố định:
    - `Tất cả (đang diễn ra)` *(đặt làm giá trị mặc định)*
    - `Tất cả (kể cả đã xong)`
    - `Việc lẻ`
    - Kèm danh sách sự kiện từ cột `Su_Kien!C2:C` *(có thể tạo 1 cột phụ ẩn liệt kê 3 mục đầu + `=Su_Kien!C2:C` để làm nguồn Dropdown động)*.
  - `D2`: `Trạng thái:`
  - `E2`: **Dropdown** gồm: `Tất cả` *(mặc định)*, `Chưa xong`, `Đã giao`, `Đang làm`, `Chờ kiểm tra`, `Hoàn thành`.
- **Dòng 4 (4 thẻ KPI tự động theo đúng bộ lọc hiện tại):**
  - `A4`: `="Tổng việc: " & COUNT(A7:A)`
  - `B4`: `="Đang làm: " & COUNTIF(F7:F, "Đang làm")`
  - `C4`: `="Chờ kiểm tra: " & COUNTIF(F7:F, "Chờ kiểm tra")`
  - `D4`: `="Hoàn thành: " & COUNTIF(F7:F, "Hoàn thành") & IF(COUNT(A7:A)>0, " (" & TEXT(COUNTIF(F7:F, "Hoàn thành")/COUNT(A7:A), "0%") & ")", "")`
- **Dòng 6 (`A6:G6`, đóng băng từ dòng 1 đến dòng 6):**
  `ID | Sự kiện | Công việc | Phụ trách | Hạn chót | Trạng thái | Link nộp`

#### Công thức đổ bảng tại ô `A7`

> **Lưu ý dấu ngăn cách trên Google Sheets:**
> - Nếu Google Sheet của bạn dùng ngôn ngữ **Tiếng Anh (United States)**: dùng dấu phẩy `,` như bản dưới đây.
> - Nếu Google Sheet dùng ngôn ngữ **Tiếng Việt**: đổi toàn bộ dấu `,` ngăn cách tham số thành dấu chấm phẩy `;`.

**Bản chuẩn (Google Sheets ngôn ngữ Tiếng Anh — dấu `,`):**

```excel
=IFERROR(
  FILTER(
    CHOOSECOLS(Du_Lieu_Viec!A2:H, 1, 2, 4, 5, 6, 7, 8),
    Du_Lieu_Viec!A2:A <> "",
    IF(B2 = "Tất cả (đang diễn ra)",
      Du_Lieu_Viec!C2:C <> "Hoàn thành",
      IF(B2 = "Tất cả (kể cả đã xong)",
        Du_Lieu_Viec!A2:A <> "",
        Du_Lieu_Viec!B2:B = B2
      )
    ),
    IF(E2 = "Tất cả",
      Du_Lieu_Viec!A2:A <> "",
      IF(E2 = "Chưa xong",
        Du_Lieu_Viec!G2:G <> "Hoàn thành",
        Du_Lieu_Viec!G2:G = E2
      )
    )
  ),
  "Không có công việc phù hợp với bộ lọc hiện tại."
)
```

**Bản cho Google Sheets ngôn ngữ Tiếng Việt (dấu `;`):**

```excel
=IFERROR(
  FILTER(
    CHOOSECOLS(Du_Lieu_Viec!A2:H; 1; 2; 4; 5; 6; 7; 8);
    Du_Lieu_Viec!A2:A <> "";
    IF(B2 = "Tất cả (đang diễn ra)";
      Du_Lieu_Viec!C2:C <> "Hoàn thành";
      IF(B2 = "Tất cả (kể cả đã xong)";
        Du_Lieu_Viec!A2:A <> "";
        Du_Lieu_Viec!B2:B = B2
      )
    );
    IF(E2 = "Tất cả";
      Du_Lieu_Viec!A2:A <> "";
      IF(E2 = "Chưa xong";
        Du_Lieu_Viec!G2:G <> "Hoàn thành";
        Du_Lieu_Viec!G2:G = E2
      )
    )
  );
  "Không có công việc phù hợp với bộ lọc hiện tại."
)
```

---

## 3. Định dạng có điều kiện (Conditional Formatting) cho cột `F7:F` (`Trạng thái`)

Vào **Định dạng → Định dạng có điều kiện**, áp dụng cho vùng `F7:F1000`:

| Điều kiện (`Văn bản chính xác là`) | Màu nền | Màu chữ |
|---|---|---|
| `Đã giao` | `#F1F5F9` (Xám nhạt) | `#334155` |
| `Đang làm` | `#DBEAFE` (Xanh dương nhạt) | `#1D4ED8` |
| `Chờ kiểm tra` | `#FEF3C7` (Vàng nhạt) | `#B45309` |
| `Hoàn thành` | `#DCFCE7` (Xanh lá nhạt) | `#15803D` |

*(Gợi ý thêm để giao diện gọn đẹp: tắt đường lưới ở **Xem → Hiển thị → Đường lưới**, cố định chiều cao dòng `32px`, và căn giữa các cột `ID`, `Hạn chót`, `Trạng thái`, `Link nộp`.)*
