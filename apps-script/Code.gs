/**
 * CrowFlow — Google Apps Script gửi email task mới và nhắc hạn tự động (Kiên).
 * Đặc tả: docs/CrowFlow-TaiLieu1-TongQuyTrinh.md (mục d5, e2, i).
 *
 * Cách cài đặt trên Google Sheet:
 * 1. Mở Google Sheet -> Tiện ích mở rộng (Extensions) -> Apps Script.
 * 2. Dán toàn bộ nội dung file này vào Code.gs rồi bấm Lưu.
 * 3. Vào Cài đặt dự án (Project Settings) -> Thuộc tính tập lệnh (Script Properties):
 *    Thêm khóa `APP_URL` với giá trị là link web Vercel (ví dụ: https://crowflow.vercel.app).
 * 4. Chạy hàm `setupTrigger()` một lần và cấp quyền gửi email để bật lịch tự chạy 5 phút/lần.
 */

var TAB_USERS = "Users";
var TAB_TASKS = "Tasks";
var DEFAULT_APP_URL = "http://localhost:3000";
var REMIND_STATUSES = {
  "Đã giao": true,
  "Đang làm": true,
};
var REMINDER_RATIO = 0.25; // Nhắc khi còn <= 25% thời gian (hạn - 25% * (hạn - lúc tạo))

/**
 * Hàm chính chạy định kỳ 5 phút/lần (Time-driven Trigger).
 * - Đọc tab Users và Tasks.
 * - Bỏ qua dòng deleted = TRUE hoặc thiếu dữ liệu bắt buộc.
 * - Gửi email task mới nếu `notified_at` trống.
 * - Gửi email nhắc hạn nếu status là "Đã giao"/"Đang làm", `reminded_at` trống và vào 25% thời gian cuối.
 */
function processTaskNotifications() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    Logger.log("Bỏ qua lượt chạy vì tiến trình trước chưa kết thúc.");
    return;
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var usersSheet = ss.getSheetByName(TAB_USERS);
    var tasksSheet = ss.getSheetByName(TAB_TASKS);

    if (!usersSheet || !tasksSheet) {
      Logger.log(
        'Thiếu tab bắt buộc ("Users" hoặc "Tasks"). Hãy kiểm tra lại tên tab trên Google Sheet.'
      );
      return;
    }

    var userMap = buildUserEmailMap_(usersSheet);
    var appUrl = getAppUrl_();
    var now = new Date();
    var nowMs = now.getTime();

    var values = tasksSheet.getDataRange().getValues();
    if (values.length < 2) {
      return;
    }

    var headers = buildHeaderMap_(values[0]);
    var requiredCols = [
      "id",
      "title",
      "assignee",
      "deadline",
      "status",
      "created_at",
      "notified_at",
      "reminded_at",
      "deleted",
    ];

    for (var c = 0; c < requiredCols.length; c++) {
      if (headers[requiredCols[c]] === undefined) {
        Logger.log(
          'Tab Tasks thiếu cột "' +
            requiredCols[c] +
            '". Hãy kiểm tra dòng 1 theo Tài liệu 1 mục d5.'
        );
        return;
      }
    }

    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      var rowNumber = i + 1;

      if (isDeleted_(row[headers["deleted"]])) {
        continue;
      }

      var id = readText_(row[headers["id"]]);
      var title = readText_(row[headers["title"]]);
      var assignee = readText_(row[headers["assignee"]]);
      var status = readText_(row[headers["status"]]);
      var deadlineRaw = row[headers["deadline"]];
      var createdAtRaw = row[headers["created_at"]];
      var notifiedAt = readText_(row[headers["notified_at"]]);
      var remindedAt = readText_(row[headers["reminded_at"]]);

      if (!id || !title || !assignee) {
        continue;
      }

      var recipient = findRecipient_(userMap, assignee);
      if (!recipient || !recipient.email) {
        Logger.log(
          "Bỏ qua task #" +
            id +
            ': không tìm thấy email cho người nhận "' +
            assignee +
            '".'
        );
        continue;
      }

      var taskUrl = appUrl + "/tasks/" + encodeURIComponent(id);
      var deadlineDate = parseDateValue_(deadlineRaw);
      var deadlineDisplay = deadlineDate
        ? formatVietnamReadable_(deadlineDate)
        : readText_(deadlineRaw) || "Chưa xác định";

      // Nếu Admin gõ tay task trực tiếp vào Sheet mà để trống created_at -> tự ghi thời điểm hiện tại
      var createdAtDate = parseDateValue_(createdAtRaw);
      if (!createdAtDate) {
        createdAtDate = now;
        writePlainCell_(
          tasksSheet,
          rowNumber,
          headers["created_at"] + 1,
          formatVietnamIso_(now)
        );
      }

      // 1. Gửi email thông báo task mới nếu notified_at đang trống
      if (!notifiedAt) {
        try {
          sendNewTaskEmail_(
            recipient,
            id,
            title,
            deadlineDisplay,
            taskUrl
          );
          writePlainCell_(
            tasksSheet,
            rowNumber,
            headers["notified_at"] + 1,
            formatVietnamIso_(now)
          );
        } catch (err) {
          Logger.log(
            "Lỗi gửi email task mới #" + id + ": " + String(err)
          );
        }
      }

      // 2. Gửi email nhắc hạn khi còn <= 25% thời gian (chỉ trạng thái Đã giao / Đang làm)
      if (!remindedAt && REMIND_STATUSES[status] && deadlineDate) {
        var deadlineMs = deadlineDate.getTime();
        var createdAtMs = createdAtDate.getTime();
        var totalDurationMs = deadlineMs - createdAtMs;

        if (totalDurationMs > 0) {
          var remindAtMs = deadlineMs - REMINDER_RATIO * totalDurationMs;
          if (nowMs >= remindAtMs && nowMs <= deadlineMs) {
            try {
              var remainingText = formatRemainingTime_(deadlineMs - nowMs);
              sendReminderEmail_(
                recipient,
                id,
                title,
                status,
                deadlineDisplay,
                remainingText,
                taskUrl
              );
              writePlainCell_(
                tasksSheet,
                rowNumber,
                headers["reminded_at"] + 1,
                formatVietnamIso_(now)
              );
            } catch (err) {
              Logger.log(
                "Lỗi gửi email nhắc hạn task #" + id + ": " + String(err)
              );
            }
          }
        }
      }
    }
  } finally {
    lock.releaseLock();
  }
}

/**
 * Chạy hàm này 1 lần trong trình soạn thảo Apps Script để cài Trigger tự chạy mỗi 5 phút.
 * Tự động xóa Trigger cũ trùng tên để không gửi lặp email.
 */
function setupTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "processTaskNotifications") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  ScriptApp.newTrigger("processTaskNotifications")
    .timeBased()
    .everyMinutes(5)
    .create();

  Logger.log("Đã cài Trigger chạy processTaskNotifications mỗi 5 phút.");
}

// ============================================================================
// CÁC HÀM HỖ TRỢ NỘI BỘ
// ============================================================================

function getAppUrl_() {
  var configured =
    PropertiesService.getScriptProperties().getProperty("APP_URL") || "";
  var url = configured.trim() || DEFAULT_APP_URL;
  return url.replace(/\/+$/, "");
}

function buildHeaderMap_(headerRow) {
  var map = {};
  for (var i = 0; i < headerRow.length; i++) {
    var key = readText_(headerRow[i]);
    if (key) {
      map[key] = i;
    }
  }
  return map;
}

function buildUserEmailMap_(usersSheet) {
  var values = usersSheet.getDataRange().getValues();
  var byUsername = {};
  var byEmail = {};

  if (values.length < 2) {
    return { byUsername: byUsername, byEmail: byEmail };
  }

  var headers = buildHeaderMap_(values[0]);
  var usernameCol = headers["username"];
  var emailCol = headers["email"];
  var displayNameCol = headers["display_name"];

  if (usernameCol === undefined || emailCol === undefined) {
    Logger.log('Tab Users thiếu cột "username" hoặc "email".');
    return { byUsername: byUsername, byEmail: byEmail };
  }

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var username = readText_(row[usernameCol]).toLowerCase();
    var email = readText_(row[emailCol]);
    var displayName =
      displayNameCol !== undefined ? readText_(row[displayNameCol]) : "";

    if (!username || !email) {
      continue;
    }

    var record = {
      username: username,
      email: email,
      displayName: displayName || username,
    };
    byUsername[username] = record;
    byEmail[email.toLowerCase()] = record;
  }

  return { byUsername: byUsername, byEmail: byEmail };
}

function findRecipient_(userMap, assignee) {
  var key = assignee.trim().toLowerCase();
  return userMap.byUsername[key] || userMap.byEmail[key] || null;
}

function sendNewTaskEmail_(recipient, id, title, deadlineDisplay, taskUrl) {
  var subject = "[CrowFlow] Bạn được giao việc mới #" + id + ": " + title;
  var body = [
    "Xin chào " + recipient.displayName + ",",
    "",
    "Bạn vừa được giao một công việc mới trên CrowFlow:",
    "- Mã việc: #" + id,
    "- Nội dung: " + title,
    "- Hạn hoàn thành: " + deadlineDisplay + " (giờ Việt Nam)",
    "- Xem chi tiết & nộp bài: " + taskUrl,
    "",
    'Hãy mở link trên để chuyển trạng thái sang "Đang làm" và nộp link sản phẩm trước hạn nhé.',
    "",
    "-- CrowFlow · CLB ITSC",
  ].join("\n");

  MailApp.sendEmail(recipient.email, subject, body);
}

function sendReminderEmail_(
  recipient,
  id,
  title,
  status,
  deadlineDisplay,
  remainingText,
  taskUrl
) {
  var subject = "[CrowFlow] Nhắc hạn công việc #" + id + ": " + title;
  var body = [
    "Xin chào " + recipient.displayName + ",",
    "",
    "Công việc của bạn trên CrowFlow sắp đến hạn (" + remainingText + "):",
    "- Mã việc: #" + id,
    "- Nội dung: " + title,
    "- Trạng thái hiện tại: " + status,
    "- Hạn hoàn thành: " + deadlineDisplay + " (giờ Việt Nam)",
    "- Mở công việc để nộp bài: " + taskUrl,
    "",
    'Vui lòng hoàn thành và nộp link sản phẩm để chuyển sang trạng thái "Chờ kiểm tra".',
    "",
    "-- CrowFlow · CLB ITSC",
  ].join("\n");

  MailApp.sendEmail(recipient.email, subject, body);
}

function writePlainCell_(sheet, rowNumber, colNumber, value) {
  var cell = sheet.getRange(rowNumber, colNumber);
  cell.setNumberFormat("@");
  cell.setValue(value);
}

function readText_(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function isDeleted_(value) {
  if (typeof value === "boolean") return value;
  return readText_(value).toUpperCase() === "TRUE";
}

function parseDateValue_(value) {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }
  var text = readText_(value);
  if (!text) return null;
  var parsed = new Date(text);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function formatVietnamIso_(date) {
  return Utilities.formatDate(
    date,
    "Asia/Ho_Chi_Minh",
    "yyyy-MM-dd'T'HH:mm:ss'+07:00'"
  );
}

function formatVietnamReadable_(date) {
  return Utilities.formatDate(date, "Asia/Ho_Chi_Minh", "HH:mm dd/MM/yyyy");
}

function formatRemainingTime_(remainingMs) {
  var totalMinutes = Math.max(1, Math.round(remainingMs / 60000));
  var hours = Math.floor(totalMinutes / 60);
  var minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return "còn khoảng " + hours + " giờ " + minutes + " phút";
  }
  if (hours > 0) {
    return "còn khoảng " + hours + " giờ";
  }
  return "còn khoảng " + minutes + " phút";
}
