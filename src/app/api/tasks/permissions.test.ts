import type { Task, TaskPatch, User } from "@/contracts/types";
import { checkPatch } from "./permissions";

type Case = {
  name: string;
  user: User;
  task: Task;
  patch: TaskPatch;
  expect: { ok: true } | { ok: false; code: "FORBIDDEN" | "BAD_REQUEST" };
};

const admin: User = {
  id: 1,
  username: "dung",
  email: "dung@example.com",
  displayName: "Dũng",
  role: "admin",
  zaloId: "zalo-admin",
};

const member: User = {
  id: 2,
  username: "minh",
  email: "minh@example.com",
  displayName: "Minh",
  role: "member",
  zaloId: "",
};

const other: User = {
  id: 3,
  username: "lan",
  email: "lan@example.com",
  displayName: "Lan",
  role: "member",
  zaloId: "",
};

const baseTask: Task = {
  id: 1,
  title: "Làm slide khai mạc",
  assignee: "minh",
  deadline: "2027-01-08T20:00:00+07:00",
  status: "Đã giao",
  progressNote: "",
  submissionUrl: "",
  createdBy: "dung",
  createdAt: "2027-01-04T08:00:00+07:00",
};

const cases: Case[] = [
  {
    name: "1. admin được đổi trạng thái tùy ý",
    user: admin,
    task: { ...baseTask, status: "Chờ kiểm tra", submissionUrl: "https://example.com/a" },
    patch: { status: "Hoàn thành", title: "Đổi tên" },
    expect: { ok: true },
  },
  {
    name: "2. người nhận chuyển Đã giao -> Đang làm",
    user: member,
    task: { ...baseTask },
    patch: { status: "Đang làm", progressNote: "Bắt đầu làm" },
    expect: { ok: true },
  },
  {
    name: "3. người nhận chuyển Đang làm -> Chờ kiểm tra khi có link hợp lệ",
    user: member,
    task: { ...baseTask, status: "Đang làm", progressNote: "Đã xong" },
    patch: { status: "Chờ kiểm tra", submissionUrl: "https://example.com/nop-bai" },
    expect: { ok: true },
  },
  {
    name: "4. người nhận không được sửa title (field cấm)",
    user: member,
    task: { ...baseTask },
    patch: { title: "Tên mới" },
    expect: { ok: false, code: "FORBIDDEN" },
  },
  {
    name: "5. người khác không được sửa task",
    user: other,
    task: { ...baseTask },
    patch: { status: "Đang làm" },
    expect: { ok: false, code: "FORBIDDEN" },
  },
  {
    name: "6. người nhận chuyển Chờ kiểm tra nhưng thiếu link nộp",
    user: member,
    task: { ...baseTask, status: "Đang làm", progressNote: "Đã xong", submissionUrl: "" },
    patch: { status: "Chờ kiểm tra" },
    expect: { ok: false, code: "BAD_REQUEST" },
  },
  {
    name: "7. người khác gửi link sai vẫn nhận FORBIDDEN (kiểm quyền trước)",
    user: other,
    task: { ...baseTask },
    patch: { submissionUrl: "ftp://example.com/a" },
    expect: { ok: false, code: "FORBIDDEN" },
  },
  {
    name: "8. người nhận gửi link sai nhận BAD_REQUEST",
    user: member,
    task: { ...baseTask },
    patch: { submissionUrl: "ftp://example.com/a" },
    expect: { ok: false, code: "BAD_REQUEST" },
  },
];

async function main() {
  let failed = 0;
  for (const c of cases) {
    const actual = checkPatch(c.user, c.task, c.patch);
    const pass =
      actual.ok === c.expect.ok &&
      (actual.ok ? true : actual.code === (c.expect as { ok: false; code: string }).code);
    if (pass) {
      console.log(`PASS - ${c.name}`);
    } else {
      failed += 1;
      console.log(`FAIL - ${c.name}`);
      console.log(`  expected: ${JSON.stringify(c.expect)}`);
      console.log(`  actual:   ${JSON.stringify(actual)}`);
    }
  }

  if (failed > 0) {
    console.log(`\n${failed}/${cases.length} case FAILED`);
    process.exit(1);
  }
  console.log(`\n${cases.length}/${cases.length} case PASS`);
}

main();
