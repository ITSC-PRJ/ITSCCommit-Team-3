import {
  GoogleSpreadsheet,
  type GoogleSpreadsheetRow,
  type GoogleSpreadsheetWorksheet,
} from "google-spreadsheet";
import { JWT } from "google-auth-library";
import type {
  NewTask,
  Pending,
  Role,
  Store,
  Task,
  TaskPatch,
  TaskStatus,
  User,
  UserWithSecret,
} from "@/contracts/types";

const TAB_USERS = "Users";
const TAB_TASKS = "Tasks";
const TAB_PENDING = "Pending";

const VALID_ROLES: ReadonlySet<string> = new Set<Role>(["admin", "member"]);
const VALID_STATUSES: ReadonlySet<string> = new Set<TaskStatus>([
  "Đã giao",
  "Đang làm",
  "Chờ kiểm tra",
  "Hoàn thành",
]);

export interface SheetRowLike {
  get(key: string): unknown;
  set(key: string, value: string): void;
  save(): Promise<void>;
  delete(): Promise<void>;
}

export interface WorksheetLike {
  getRows(): Promise<SheetRowLike[]>;
  addRow(values: Record<string, string>): Promise<void>;
}

export interface SheetClient {
  getWorksheet(title: string): Promise<WorksheetLike>;
}

/**
 * Định dạng thời gian theo giờ Việt Nam (+07:00), ví dụ: 2027-01-08T20:00:00+07:00.
 * Không phụ thuộc múi giờ hệ điều hành (chạy nhất quán trên máy Windows lẫn Vercel UTC).
 */
export function formatVietnamIso(date: Date = new Date()): string {
  const vnDate = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = vnDate.getUTCFullYear();
  const month = pad(vnDate.getUTCMonth() + 1);
  const day = pad(vnDate.getUTCDate());
  const hours = pad(vnDate.getUTCHours());
  const minutes = pad(vnDate.getUTCMinutes());
  const seconds = pad(vnDate.getUTCSeconds());
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+07:00`;
}

function readCell(row: SheetRowLike, key: string): string {
  const raw = row.get(key);
  if (raw === undefined || raw === null) return "";
  return String(raw).trim();
}

function parsePositiveInt(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function isDeletedValue(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (value === undefined || value === null) return false;
  return String(value).trim().toUpperCase() === "TRUE";
}

function hideSecret({ passwordHash, ...user }: UserWithSecret): User {
  void passwordHash; // Không bao giờ trả passwordHash ra trình duyệt
  return user;
}

export function parseUserRow(row: SheetRowLike): UserWithSecret | null {
  const id = parsePositiveInt(readCell(row, "id"));
  const username = readCell(row, "username");
  const email = readCell(row, "email");
  const displayName = readCell(row, "display_name");
  const roleRaw = readCell(row, "role").toLowerCase();

  if (
    id === null ||
    !username ||
    !email ||
    !displayName ||
    !VALID_ROLES.has(roleRaw)
  ) {
    return null;
  }

  return {
    id,
    username,
    email,
    displayName,
    role: roleRaw as Role,
    zaloId: readCell(row, "zalo_id"),
    passwordHash: readCell(row, "password_hash"),
  };
}

export function parseTaskRow(row: SheetRowLike): Task | null {
  if (isDeletedValue(row.get("deleted"))) return null;

  const id = parsePositiveInt(readCell(row, "id"));
  const title = readCell(row, "title");
  const assignee = readCell(row, "assignee");
  const deadline = readCell(row, "deadline");
  const statusRaw = readCell(row, "status");

  if (
    id === null ||
    !title ||
    !assignee ||
    !deadline ||
    !VALID_STATUSES.has(statusRaw)
  ) {
    return null;
  }

  return {
    id,
    title,
    assignee,
    deadline,
    status: statusRaw as TaskStatus,
    progressNote: readCell(row, "progress_note"),
    submissionUrl: readCell(row, "submission_url"),
    createdBy: readCell(row, "created_by"),
    createdAt: readCell(row, "created_at"),
  };
}

export function parsePendingRow(row: SheetRowLike): Pending | null {
  const senderZaloId = readCell(row, "sender_zalo_id");
  const chatId = readCell(row, "chat_id");
  const messageId = readCell(row, "message_id");
  const draftJson = readCell(row, "draft_json");

  if (!senderZaloId || !chatId || !draftJson) return null;

  try {
    const parsed: unknown = JSON.parse(draftJson);
    if (typeof parsed !== "object" || parsed === null) return null;
    const candidate = parsed as Record<string, unknown>;
    if (
      typeof candidate.title !== "string" ||
      typeof candidate.assignee !== "string" ||
      typeof candidate.deadline !== "string" ||
      typeof candidate.createdBy !== "string"
    ) {
      return null;
    }

    const draft: NewTask = {
      title: candidate.title,
      assignee: candidate.assignee,
      deadline: candidate.deadline,
      createdBy: candidate.createdBy,
    };

    return {
      senderZaloId,
      chatId,
      messageId,
      draft,
    };
  } catch {
    return null;
  }
}

function getNextIdFromRows(rows: SheetRowLike[]): number {
  let maxId = 0;
  for (const row of rows) {
    const id = parsePositiveInt(readCell(row, "id"));
    if (id !== null && id > maxId) {
      maxId = id;
    }
  }
  return maxId + 1;
}

function normalizePrivateKey(raw: string): string {
  const trimmed = raw.trim();
  const unquoted =
    trimmed.startsWith('"') && trimmed.endsWith('"')
      ? trimmed.slice(1, -1)
      : trimmed;
  return unquoted.replace(/\\n/g, "\n");
}

function readGoogleSheetConfig(): {
  sheetId: string;
  serviceAccountEmail: string;
  privateKey: string;
} {
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim() ?? "";
  const serviceAccountEmail =
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() ?? "";
  const privateKeyRaw = process.env.GOOGLE_PRIVATE_KEY ?? "";

  const missing: string[] = [];
  if (!sheetId) missing.push("GOOGLE_SHEET_ID");
  if (!serviceAccountEmail) missing.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  if (!privateKeyRaw.trim()) missing.push("GOOGLE_PRIVATE_KEY");

  if (missing.length > 0) {
    throw new Error(
      `Thiếu biến môi trường Google Sheets: ${missing.join(", ")}. Hãy kiểm tra file .env.local hoặc đặt USE_MOCK=true.`
    );
  }

  return {
    sheetId,
    serviceAccountEmail,
    privateKey: normalizePrivateKey(privateKeyRaw),
  };
}

function wrapRow(row: GoogleSpreadsheetRow): SheetRowLike {
  return {
    get(key: string): unknown {
      return row.get(key);
    },
    set(key: string, value: string): void {
      row.set(key, value);
    },
    async save(): Promise<void> {
      await row.save();
    },
    async delete(): Promise<void> {
      await row.delete();
    },
  };
}

function wrapWorksheet(sheet: GoogleSpreadsheetWorksheet): WorksheetLike {
  return {
    async getRows(): Promise<SheetRowLike[]> {
      const rows = await sheet.getRows();
      return rows.map(wrapRow);
    },
    async addRow(values: Record<string, string>): Promise<void> {
      await sheet.addRow(values);
    },
  };
}

interface CachedDoc {
  cacheKey: string;
  doc: GoogleSpreadsheet;
}

let cachedDoc: CachedDoc | null = null;

async function getLoadedDoc(): Promise<GoogleSpreadsheet> {
  const { sheetId, serviceAccountEmail, privateKey } = readGoogleSheetConfig();
  const cacheKey = `${sheetId}\0${serviceAccountEmail}\0${privateKey}`;

  if (cachedDoc && cachedDoc.cacheKey === cacheKey) {
    return cachedDoc.doc;
  }

  const auth = new JWT({
    email: serviceAccountEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const doc = new GoogleSpreadsheet(sheetId, auth);
  await doc.loadInfo();
  cachedDoc = { cacheKey, doc };
  return doc;
}

const googleSheetClient: SheetClient = {
  async getWorksheet(title: string): Promise<WorksheetLike> {
    const doc = await getLoadedDoc();
    let sheet = doc.sheetsByTitle[title];

    if (!sheet) {
      await doc.loadInfo();
      sheet = doc.sheetsByTitle[title];
    }

    if (!sheet) {
      throw new Error(
        `Không tìm thấy tab "${title}" trong Google Sheet. Tên 3 tab bắt buộc: Users, Tasks, Pending.`
      );
    }

    return wrapWorksheet(sheet);
  },
};

/**
 * Tạo Store đọc/ghi Google Sheets theo interface Store (src/contracts/types.ts).
 * Tách SheetClient để dễ kiểm thử bằng unit test không cần kết nối mạng.
 */
export function createSheetStore(client: SheetClient): Store {
  return {
    async listUsers(): Promise<User[]> {
      const sheet = await client.getWorksheet(TAB_USERS);
      const rows = await sheet.getRows();
      const users: User[] = [];
      for (const row of rows) {
        const parsed = parseUserRow(row);
        if (parsed) {
          users.push(hideSecret(parsed));
        }
      }
      return users;
    },

    async findUserByLogin(login: string): Promise<UserWithSecret | null> {
      const normalized = login.trim().toLowerCase();
      if (!normalized) return null;

      const sheet = await client.getWorksheet(TAB_USERS);
      const rows = await sheet.getRows();
      for (const row of rows) {
        const parsed = parseUserRow(row);
        if (!parsed) continue;
        if (
          parsed.username.toLowerCase() === normalized ||
          parsed.email.toLowerCase() === normalized
        ) {
          return parsed;
        }
      }
      return null;
    },

    async createUser(input: {
      username: string;
      email: string;
      displayName: string;
      passwordHash: string;
    }): Promise<User> {
      const sheet = await client.getWorksheet(TAB_USERS);
      const rows = await sheet.getRows();
      const id = getNextIdFromRows(rows);
      const username = input.username.trim().toLowerCase();
      const email = input.email.trim().toLowerCase();
      const displayName = input.displayName.trim();
      const createdAt = formatVietnamIso();

      await sheet.addRow({
        id: String(id),
        username,
        email,
        password_hash: input.passwordHash,
        display_name: displayName,
        role: "member",
        zalo_id: "",
        created_at: createdAt,
      });

      return {
        id,
        username,
        email,
        displayName,
        role: "member",
        zaloId: "",
      };
    },

    async setUserZaloId(userId: number, zaloId: string): Promise<User | null> {
      if (!Number.isInteger(userId) || userId <= 0) return null;
      const clean = zaloId.trim();
      const rowId = String(userId);
      const sheet = await client.getWorksheet(TAB_USERS);
      const rows = await sheet.getRows();

      // Chặn trùng zalo_id của user khác (kể cả dòng lỗi mà parseUserRow bỏ qua),
      // đồng thời tìm dòng đích theo cột id có sẵn.
      let targetRow: SheetRowLike | null = null;
      for (const row of rows) {
        const currentId = readCell(row, "id");
        if (
          clean !== "" &&
          currentId !== rowId &&
          readCell(row, "zalo_id") === clean
        ) {
          return null;
        }
        if (currentId === rowId) {
          targetRow = row;
        }
      }
      if (!targetRow) return null;

      targetRow.set("zalo_id", clean);
      await targetRow.save();

      const updated = parseUserRow(targetRow);
      return updated ? hideSecret(updated) : null;
    },

    async listTasks(): Promise<Task[]> {
      const sheet = await client.getWorksheet(TAB_TASKS);
      const rows = await sheet.getRows();
      const tasks: Task[] = [];
      for (const row of rows) {
        const parsed = parseTaskRow(row);
        if (parsed) {
          tasks.push(parsed);
        }
      }
      return tasks;
    },

    async getTask(id: number): Promise<Task | null> {
      if (!Number.isInteger(id) || id <= 0) return null;
      const sheet = await client.getWorksheet(TAB_TASKS);
      const rows = await sheet.getRows();
      for (const row of rows) {
        const parsed = parseTaskRow(row);
        if (parsed && parsed.id === id) {
          return parsed;
        }
      }
      return null;
    },

    async createTask(input: NewTask): Promise<Task> {
      const sheet = await client.getWorksheet(TAB_TASKS);
      const rows = await sheet.getRows();
      // Đếm tất cả dòng (kể cả dòng đã deleted=TRUE) để không bao giờ trùng id cũ
      const id = getNextIdFromRows(rows);
      const title = input.title.trim();
      const assignee = input.assignee.trim();
      const deadline = input.deadline.trim();
      const createdBy = input.createdBy.trim();
      const createdAt = formatVietnamIso();

      await sheet.addRow({
        id: String(id),
        title,
        assignee,
        deadline,
        status: "Đã giao",
        progress_note: "",
        submission_url: "",
        created_by: createdBy,
        created_at: createdAt,
        notified_at: "",
        reminded_at: "",
        deleted: "",
      });

      return {
        id,
        title,
        assignee,
        deadline,
        status: "Đã giao",
        progressNote: "",
        submissionUrl: "",
        createdBy,
        createdAt,
      };
    },

    async updateTask(id: number, patch: TaskPatch): Promise<Task | null> {
      if (!Number.isInteger(id) || id <= 0) return null;
      const sheet = await client.getWorksheet(TAB_TASKS);
      const rows = await sheet.getRows();

      for (const row of rows) {
        const current = parseTaskRow(row);
        if (!current || current.id !== id) continue;

        if (patch.title !== undefined) {
          row.set("title", patch.title.trim());
        }
        if (patch.assignee !== undefined) {
          row.set("assignee", patch.assignee.trim());
        }
        if (patch.deadline !== undefined) {
          const nextDeadline = patch.deadline.trim();
          // Theo Tài liệu 1 mục d5: đổi hạn chót thì xóa ô reminded_at để được nhắc lại
          if (nextDeadline !== current.deadline) {
            row.set("reminded_at", "");
          }
          row.set("deadline", nextDeadline);
        }
        if (patch.status !== undefined) {
          row.set("status", patch.status);
        }
        if (patch.progressNote !== undefined) {
          row.set("progress_note", patch.progressNote);
        }
        if (patch.submissionUrl !== undefined) {
          row.set("submission_url", patch.submissionUrl.trim());
        }

        await row.save();
        return parseTaskRow(row);
      }

      return null;
    },

    async deleteTask(id: number): Promise<boolean> {
      if (!Number.isInteger(id) || id <= 0) return false;
      const sheet = await client.getWorksheet(TAB_TASKS);
      const rows = await sheet.getRows();

      for (const row of rows) {
        const current = parseTaskRow(row);
        if (!current || current.id !== id) continue;

        // Xóa mềm theo Tài liệu 1 mục d5: ghi TRUE vào cột deleted, không xóa dòng
        row.set("deleted", "TRUE");
        await row.save();
        return true;
      }

      return false;
    },

    async getPending(senderZaloId: string): Promise<Pending | null> {
      const target = senderZaloId.trim();
      if (!target) return null;

      const sheet = await client.getWorksheet(TAB_PENDING);
      const rows = await sheet.getRows();
      for (const row of rows) {
        if (readCell(row, "sender_zalo_id") !== target) continue;
        return parsePendingRow(row);
      }
      return null;
    },

    async setPending(p: Pending): Promise<void> {
      const target = p.senderZaloId.trim();
      const sheet = await client.getWorksheet(TAB_PENDING);
      const rows = await sheet.getRows();
      const matchingRows = rows.filter(
        (row) => readCell(row, "sender_zalo_id") === target
      );

      const draftJson = JSON.stringify(p.draft);
      const createdAt = formatVietnamIso();

      if (matchingRows.length > 0) {
        const primary = matchingRows[0];
        primary.set("chat_id", p.chatId.trim());
        primary.set("message_id", p.messageId.trim());
        primary.set("draft_json", draftJson);
        primary.set("created_at", createdAt);
        await primary.save();

        // Xóa ngược các dòng trùng dư (nếu có) để tránh lệch chỉ số dòng trên Sheet
        for (let i = matchingRows.length - 1; i >= 1; i -= 1) {
          await matchingRows[i].delete();
        }
        return;
      }

      await sheet.addRow({
        sender_zalo_id: target,
        chat_id: p.chatId.trim(),
        message_id: p.messageId.trim(),
        draft_json: draftJson,
        created_at: createdAt,
      });
    },

    async clearPending(senderZaloId: string): Promise<void> {
      const target = senderZaloId.trim();
      if (!target) return;

      const sheet = await client.getWorksheet(TAB_PENDING);
      const rows = await sheet.getRows();
      const matchingRows = rows.filter(
        (row) => readCell(row, "sender_zalo_id") === target
      );

      // Xóa ngược từ dưới lên để không làm lệch chỉ số dòng khi xóa nhiều dòng
      for (let i = matchingRows.length - 1; i >= 0; i -= 1) {
        await matchingRows[i].delete();
      }
    },
  };
}

/** Store thật đọc/ghi Google Sheets của CrowFlow (Kiên). */
export const sheetStore: Store = createSheetStore(googleSheetClient);
