-- ============================================================================
-- CrowFlow — MySQL 8 / TiDB Cloud Database Schema (Kiên)
-- Kiến trúc đề xuất:
--   - MySQL là nguồn dữ liệu gốc (lưu toàn bộ thông tin, kể cả dữ liệu nhạy cảm:
--     password_hash, email, zalo_id, pending_tasks, deleted_at).
--   - Google Sheet chỉ đồng bộ 1 chiều từ 2 View công khai (v_public_events,
--     v_public_tasks) để Member xem mà không tiếp cận thông tin nhạy cảm.
--   - Mọi cột DATETIME lưu theo chuẩn UTC.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS crowflow
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE crowflow;

-- ----------------------------------------------------------------------------
-- 1. USERS — Tài khoản & hồ sơ thành viên CLB (chứa thông tin nhạy cảm)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  display_name VARCHAR(50) NOT NULL UNIQUE,
  position VARCHAR(80) NOT NULL DEFAULT 'Ban Chuyên môn',
  role ENUM('admin', 'member') NOT NULL DEFAULT 'member',
  avatar_color VARCHAR(32) NOT NULL DEFAULT '#6366f1',
  avatar_url VARCHAR(500) NULL,
  zalo_id VARCHAR(64) NULL UNIQUE,
  zalo_code VARCHAR(64) NULL,
  zalo_linked BOOLEAN NOT NULL DEFAULT FALSE,
  in_club BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_in_club (in_club)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. EVENTS — Sự kiện / Dự án (khớp Project trên Frontend /events & /events/[code])
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  deadline DATETIME NOT NULL,
  status ENUM('in_progress', 'completed') NOT NULL DEFAULT 'in_progress',
  keywords JSON NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_events_created_by
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_events_status_deleted (status, deleted_at),
  INDEX idx_events_deadline (deadline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. EVENT_MEMBERS — Thành viên tham gia từng sự kiện (quan hệ N-N)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_members (
  event_id INT NOT NULL,
  user_id INT NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id, user_id),
  CONSTRAINT fk_event_members_event
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_event_members_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_event_members_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. TASKS — Công việc (thuộc 1 sự kiện hoặc việc lẻ khi event_id IS NULL)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  deadline DATETIME NOT NULL,
  status ENUM('Đã giao', 'Đang làm', 'Chờ kiểm tra', 'Hoàn thành') NOT NULL DEFAULT 'Đã giao',
  progress_note TEXT NULL,
  submission_url VARCHAR(500) NULL,
  created_by INT NOT NULL,
  last_updated_by INT NULL,
  has_unread_changes BOOLEAN NOT NULL DEFAULT FALSE,
  notified_at DATETIME NULL,
  reminded_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_tasks_event
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_created_by
    FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_tasks_last_updated_by
    FOREIGN KEY (last_updated_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_tasks_event_deleted (event_id, deleted_at),
  INDEX idx_tasks_status_deadline (status, deadline),
  INDEX idx_tasks_reminder (deleted_at, status, reminded_at, deadline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. TASK_ASSIGNEES — Người phụ trách công việc (hỗ trợ 1 hoặc nhiều người)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS task_assignees (
  task_id INT NOT NULL,
  user_id INT NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (task_id, user_id),
  CONSTRAINT fk_task_assignees_task
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  CONSTRAINT fk_task_assignees_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_task_assignees_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. TASK_CHECKLISTS — Danh sách đầu việc con trong từng task (TaskChecklist UI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS task_checklists (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_id INT NOT NULL,
  content VARCHAR(255) NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_highlighted BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_task_checklists_task
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  INDEX idx_task_checklists_task_order (task_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. TASK_REPORTS — Lịch sử nộp bài & duyệt của Admin (ReportSection UI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS task_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_id INT NOT NULL,
  author_id INT NOT NULL,
  link VARCHAR(500) NULL,
  file_name VARCHAR(255) NULL,
  file_size INT NULL,
  message TEXT NULL,
  status ENUM('pending', 'approved', 'needs_revision') NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_task_reports_task
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  CONSTRAINT fk_task_reports_author
    FOREIGN KEY (author_id) REFERENCES users(id),
  INDEX idx_task_reports_task_created (task_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. PENDING_TASKS — Bản nháp chờ xác nhận y/n của Bot Zalo (chỉ lưu ở MySQL)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pending_tasks (
  sender_zalo_id VARCHAR(64) PRIMARY KEY,
  chat_id VARCHAR(64) NOT NULL,
  message_id VARCHAR(100) NOT NULL DEFAULT '',
  event_id INT NULL,
  draft_json JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pending_tasks_event
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. BOT_MESSAGES — Nhật ký tin nhắn bot & hệ thống (MessagesCenter UI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bot_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NULL,
  sender_name VARCHAR(100) NOT NULL,
  sender_role_label VARCHAR(80) NOT NULL DEFAULT 'Bot Zalo',
  content TEXT NOT NULL,
  type ENUM('zalo_command', 'system', 'update', 'report') NOT NULL DEFAULT 'system',
  unread BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bot_messages_event
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
  INDEX idx_bot_messages_event_created (event_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PUBLIC VIEWS — Chỉ lấy dữ liệu an toàn để đồng bộ 1 chiều sang Google Sheet
-- (Tuyệt đối KHÔNG xuất password_hash, email, zalo_id, pending_tasks)
-- ============================================================================

-- View 1: Đổ dữ liệu sang tab `Su_Kien` trên Google Sheet
CREATE OR REPLACE VIEW v_public_events AS
SELECT
  e.code AS event_code,
  e.name AS event_name,
  CONCAT('[', e.code, '] ', e.name) AS event_label,
  CASE e.status
    WHEN 'in_progress' THEN 'Đang diễn ra'
    ELSE 'Hoàn thành'
  END AS status_label,
  e.deadline AS deadline_utc,
  COALESCE(SUM(CASE WHEN t.id IS NOT NULL AND t.status = 'Hoàn thành' THEN 1 ELSE 0 END), 0) AS done_tasks,
  COUNT(DISTINCT t.id) AS total_tasks,
  CASE
    WHEN COUNT(DISTINCT t.id) = 0 THEN 0
    ELSE ROUND(
      SUM(CASE WHEN t.id IS NOT NULL AND t.status = 'Hoàn thành' THEN 1 ELSE 0 END)
      / COUNT(DISTINCT t.id),
      4
    )
  END AS progress_ratio,
  (
    SELECT COUNT(*)
    FROM event_members em
    WHERE em.event_id = e.id
  ) AS member_count
FROM events e
LEFT JOIN tasks t
  ON t.event_id = e.id
  AND t.deleted_at IS NULL
WHERE e.deleted_at IS NULL
GROUP BY e.id, e.code, e.name, e.status, e.deadline
ORDER BY
  CASE e.status WHEN 'in_progress' THEN 0 ELSE 1 END,
  e.deadline ASC;

-- View 2: Đổ dữ liệu sang tab `Du_Lieu_Viec` trên Google Sheet
CREATE OR REPLACE VIEW v_public_tasks AS
SELECT
  t.id AS task_id,
  CASE
    WHEN e.id IS NULL THEN 'Việc lẻ'
    ELSE CONCAT('[', e.code, '] ', e.name)
  END AS event_label,
  CASE
    WHEN e.id IS NULL THEN 'Việc lẻ'
    WHEN e.status = 'in_progress' THEN 'Đang diễn ra'
    ELSE 'Hoàn thành'
  END AS event_status,
  t.title AS task_title,
  COALESCE(
    GROUP_CONCAT(u.display_name ORDER BY u.display_name SEPARATOR ', '),
    'Chưa phân công'
  ) AS assignees_display,
  t.deadline AS deadline_utc,
  t.status AS task_status,
  COALESCE(t.submission_url, '') AS submission_url
FROM tasks t
LEFT JOIN events e
  ON e.id = t.event_id
  AND e.deleted_at IS NULL
LEFT JOIN task_assignees ta
  ON ta.task_id = t.id
LEFT JOIN users u
  ON u.id = ta.user_id
WHERE t.deleted_at IS NULL
GROUP BY
  t.id,
  e.id,
  e.code,
  e.name,
  e.status,
  t.title,
  t.deadline,
  t.status,
  t.submission_url
ORDER BY
  CASE
    WHEN e.id IS NOT NULL AND e.status = 'completed' THEN 1
    ELSE 0
  END,
  CASE t.status
    WHEN 'Hoàn thành' THEN 1
    ELSE 0
  END,
  t.deadline ASC;
