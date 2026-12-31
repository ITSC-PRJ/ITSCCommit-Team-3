import assert from "node:assert/strict";
import {
  createSheetStore,
  formatVietnamIso,
  type SheetClient,
  type SheetRowLike,
  type WorksheetLike,
} from "@/lib/sheets/sheetStore";

function createFakeWorksheet(
  initialRows: Record<string, string>[] = []
): {
  worksheet: WorksheetLike;
  rawRows: Record<string, string>[];
} {
  const rawRows = initialRows.map((row) => ({ ...row }));

  const toRowLike = (record: Record<string, string>): SheetRowLike => {
    const draft = { ...record };
    return {
      get(key: string): unknown {
        return draft[key] ?? "";
      },
      set(key: string, value: string): void {
        draft[key] = value;
      },
      async save(): Promise<void> {
        Object.assign(record, draft);
      },
      async delete(): Promise<void> {
        const index = rawRows.indexOf(record);
        if (index >= 0) {
          rawRows.splice(index, 1);
        }
      },
    };
  };

  const worksheet: WorksheetLike = {
    async getRows(): Promise<SheetRowLike[]> {
      return rawRows.map(toRowLike);
    },
    async addRow(values: Record<string, string>): Promise<void> {
      const record = { ...values };
      rawRows.push(record);
    },
  };

  return { worksheet, rawRows };
}

async function runTests(): Promise<void> {
  // 1. formatVietnamIso
  const formatted = formatVietnamIso(new Date("2027-01-08T13:00:00.000Z"));
  assert.equal(formatted, "2027-01-08T20:00:00+07:00");
  console.log("PASS 1: formatVietnamIso chuyển đổi giờ +07:00 chính xác");

  const usersSheet = createFakeWorksheet([
    {
      id: "1",
      username: "dung",
      email: "dung@example.com",
      password_hash: "$2b$10$secretHash1",
      display_name: "Dũng",
      role: "admin",
      zalo_id: "zalo-admin",
      created_at: "2027-01-01T08:00:00+07:00",
    },
    // Dòng lỗi (thiếu username & role sai) phải bị bỏ qua, không sập
    {
      id: "bad-id",
      username: "",
      email: "broken@example.com",
      password_hash: "",
      display_name: "Lỗi",
      role: "superadmin",
      zalo_id: "",
      created_at: "",
    },
  ]);

  const tasksSheet = createFakeWorksheet([
    {
      id: "1",
      title: "Làm slide khai mạc",
      assignee: "minh",
      deadline: "2027-01-08T20:00:00+07:00",
      status: "Đã giao",
      progress_note: "",
      submission_url: "",
      created_by: "dung",
      created_at: "2027-01-04T08:00:00+07:00",
      notified_at: "2027-01-04T08:05:00+07:00",
      reminded_at: "2027-01-07T20:05:00+07:00",
      deleted: "",
    },
    {
      id: "2",
      title: "Task đã xóa mềm",
      assignee: "minh",
      deadline: "2027-01-09T20:00:00+07:00",
      status: "Đã giao",
      progress_note: "",
      submission_url: "",
      created_by: "dung",
      created_at: "2027-01-04T08:00:00+07:00",
      notified_at: "",
      reminded_at: "",
      deleted: "TRUE",
    },
    // Dòng lỗi (status không hợp lệ) phải bị bỏ qua
    {
      id: "99",
      title: "Dòng sai trạng thái",
      assignee: "minh",
      deadline: "2027-01-09T20:00:00+07:00",
      status: "KhongTonTai",
      progress_note: "",
      submission_url: "",
      created_by: "dung",
      created_at: "",
      notified_at: "",
      reminded_at: "",
      deleted: "",
    },
  ]);

  const pendingSheet = createFakeWorksheet([
    // Dòng draft_json hỏng phải bị bỏ qua, không sập
    {
      sender_zalo_id: "zalo-broken",
      chat_id: "chat-1",
      message_id: "msg-1",
      draft_json: "{khong-phai-json",
      created_at: "2027-01-04T08:00:00+07:00",
    },
  ]);

  const client: SheetClient = {
    async getWorksheet(title: string): Promise<WorksheetLike> {
      if (title === "Users") return usersSheet.worksheet;
      if (title === "Tasks") return tasksSheet.worksheet;
      if (title === "Pending") return pendingSheet.worksheet;
      throw new Error(`Unexpected tab: ${title}`);
    },
  };

  const store = createSheetStore(client);

  // 2. listUsers & findUserByLogin & createUser
  const users = await store.listUsers();
  assert.equal(users.length, 1);
  assert.equal(users[0].username, "dung");
  assert.equal("passwordHash" in users[0], false);

  const byEmail = await store.findUserByLogin("DUNG@EXAMPLE.COM");
  assert.ok(byEmail);
  assert.equal(byEmail.passwordHash, "$2b$10$secretHash1");

  const createdUser = await store.createUser({
    username: "Minh",
    email: "Minh@Example.com",
    displayName: "Minh",
    passwordHash: "$2b$10$secretHash2",
  });
  assert.equal(createdUser.id, 2);
  assert.equal(createdUser.username, "minh");
  assert.equal(createdUser.email, "minh@example.com");
  assert.equal(createdUser.role, "member");
  assert.equal("passwordHash" in createdUser, false);
  console.log("PASS 2: Users (listUsers, findUserByLogin, createUser) đúng contract & ẩn passwordHash");

  // 3. listTasks & getTask & createTask
  const tasks = await store.listTasks();
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].id, 1);

  assert.equal(await store.getTask(2), null); // đã xóa mềm

  const createdTask = await store.createTask({
    title: "Viết báo cáo",
    assignee: "minh",
    deadline: "2027-01-10T20:00:00+07:00",
    createdBy: "dung",
  });
  // Max id trong rawRows là 99, nên id mới là 100 (không trùng id cũ hay dòng đã xóa)
  assert.equal(createdTask.id, 100);
  assert.equal(createdTask.status, "Đã giao");
  console.log("PASS 3: Tasks (listTasks, getTask, createTask) bỏ qua dòng lỗi/đã xóa & tăng id an toàn");

  // 4. updateTask: đổi status giữ reminded_at, đổi deadline xóa reminded_at
  const updatedStatus = await store.updateTask(1, {
    status: "Đang làm",
    progressNote: "Đang làm slide 50%",
  });
  assert.ok(updatedStatus);
  assert.equal(updatedStatus.status, "Đang làm");
  assert.equal(tasksSheet.rawRows[0].reminded_at, "2027-01-07T20:05:00+07:00");

  const updatedDeadline = await store.updateTask(1, {
    deadline: "2027-01-12T20:00:00+07:00",
  });
  assert.ok(updatedDeadline);
  assert.equal(updatedDeadline.deadline, "2027-01-12T20:00:00+07:00");
  assert.equal(tasksSheet.rawRows[0].reminded_at, "");
  console.log("PASS 4: updateTask giữ reminded_at khi đổi status và xóa reminded_at khi đổi deadline");

  // 5. deleteTask: xóa mềm, giữ nguyên dòng
  const countBeforeDelete = tasksSheet.rawRows.length;
  assert.equal(await store.deleteTask(1), true);
  assert.equal(tasksSheet.rawRows.length, countBeforeDelete);
  assert.equal(tasksSheet.rawRows[0].deleted, "TRUE");
  assert.equal(await store.getTask(1), null);
  assert.equal(await store.deleteTask(1), false);
  console.log("PASS 5: deleteTask đánh dấu deleted=TRUE, không xóa dòng");

  // 6. Pending: bỏ qua JSON lỗi, setPending ghi đè, clearPending xóa
  assert.equal(await store.getPending("zalo-broken"), null);

  await store.setPending({
    senderZaloId: "zalo-admin",
    chatId: "chat-1",
    messageId: "msg-1",
    draft: {
      title: "Nháp 1",
      assignee: "minh",
      deadline: "2027-01-10T20:00:00+07:00",
      createdBy: "dung",
    },
  });
  await store.setPending({
    senderZaloId: "zalo-admin",
    chatId: "chat-1",
    messageId: "msg-2",
    draft: {
      title: "Nháp 2 ghi đè",
      assignee: "minh",
      deadline: "2027-01-11T20:00:00+07:00",
      createdBy: "dung",
    },
  });

  const pending = await store.getPending("zalo-admin");
  assert.ok(pending);
  assert.equal(pending.draft.title, "Nháp 2 ghi đè");
  assert.equal(pending.messageId, "msg-2");

  await store.clearPending("zalo-admin");
  assert.equal(await store.getPending("zalo-admin"), null);
  console.log("PASS 6: Pending (getPending, setPending ghi đè, clearPending) hoạt động chính xác");

  // 7. setUserZaloId: ghi zalo_id, chặn trùng user khác, hủy liên kết, không lộ passwordHash
  const linked = await store.setUserZaloId(2, "zalo-minh-new");
  assert.ok(linked);
  assert.equal(linked.id, 2);
  assert.equal(linked.zaloId, "zalo-minh-new");
  assert.equal(linked.role, "member");
  assert.equal("passwordHash" in linked, false);
  assert.equal(usersSheet.rawRows[2].zalo_id, "zalo-minh-new");

  assert.equal(await store.setUserZaloId(1, "zalo-minh-new"), null); // đang thuộc user 2
  assert.equal(usersSheet.rawRows[0].zalo_id, "zalo-admin");

  const unlinked = await store.setUserZaloId(2, "");
  assert.ok(unlinked);
  assert.equal(unlinked.zaloId, "");
  assert.equal(usersSheet.rawRows[2].zalo_id, "");

  assert.equal(await store.setUserZaloId(999, "zalo-ghost"), null);
  console.log("PASS 7: setUserZaloId ghi/hủy zalo_id, chặn trùng user khác & ẩn passwordHash");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
