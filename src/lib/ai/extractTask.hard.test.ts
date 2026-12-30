import type { ExtractResult } from "@/contracts/types";
import { extractTask } from "@/lib/ai/extractTask";

const NOW_ISO = "2027-01-04T09:00:00+07:00"; // Thứ Hai
const DELAY_BETWEEN_CASES_MS = 5_000;

type MissingField = "title" | "assignee" | "deadline";

interface ExpectedSuccess {
  ok: true;
  assigneeName: string;
  deadline: string;
}

interface ExpectedMissing {
  ok: false;
  reason: "missing";
  missing: MissingField[];
}

interface HardTestCase {
  id: number;
  category: string;
  text: string;
  expectedLabel: string;
  expected: ExpectedSuccess | ExpectedMissing;
}

const HARD_TEST_CASES: HardTestCase[] = [
  {
    id: 1,
    category: "Viết tắt + thiếu dấu + @bot",
    text: "@bot Minh lm slide tong ket trc 8h toi t6 nha",
    expectedLabel: "Minh, 2027-01-08T20:00:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Minh",
      deadline: "2027-01-08T20:00:00+07:00",
    },
  },
  {
    id: 2,
    category: "Thiếu dấu hoàn toàn + không có giờ (mặc định 23:59)",
    text: "giao Lan gui form dang ky ngay 10/1",
    expectedLabel: "Lan, 2027-01-10T23:59:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Lan",
      deadline: "2027-01-10T23:59:00+07:00",
    },
  },
  {
    id: 3,
    category: "Sai chính tả + viết tắt cn",
    text: "Huy đặc phong hop sang cn luc 9h nhe",
    expectedLabel: "Huy, 2027-01-10T09:00:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Huy",
      deadline: "2027-01-10T09:00:00+07:00",
    },
  },
  {
    id: 4,
    category: "Mention tên bot khác (@CrowFlow) + viết tắt hnay + 18h30",
    text: "@CrowFlow minh cap nhat ds tvien trc 18h30 hnay",
    expectedLabel: "minh, 2027-01-04T18:30:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "minh",
      deadline: "2027-01-04T18:30:00+07:00",
    },
  },
  {
    id: 5,
    category: "Sai chính tả + thiếu dấu + 12h trưa t3",
    text: "nho Tung sua pòster truoc 12h trua t3",
    expectedLabel: "Tung, 2027-01-05T12:00:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Tung",
      deadline: "2027-01-05T12:00:00+07:00",
    },
  },
  {
    id: 6,
    category: "Viết tắt ktra/dl/mai + thiếu dấu",
    text: "Kien ktra link nop bai, dl 21h mai",
    expectedLabel: "Kien, 2027-01-05T21:00:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Kien",
      deadline: "2027-01-05T21:00:00+07:00",
    },
  },
  {
    id: 7,
    category: "2 việc 2 người trong 1 tin (MVP lấy việc đầu tiên)",
    text: "Minh lam slide han 20h t5, con Lan in ve han 17h t6",
    expectedLabel: "Minh, 2027-01-07T20:00:00+07:00 (chỉ lấy việc đầu tiên)",
    expected: {
      ok: true,
      assigneeName: "Minh",
      deadline: "2027-01-07T20:00:00+07:00",
    },
  },
  {
    id: 8,
    category: "2 việc cùng 1 người trong 1 tin (MVP lấy việc đầu tiên)",
    text: "Huy viet bai PR trc 19h t4 va chup anh su kien trc 10h t7",
    expectedLabel: "Huy, 2027-01-06T19:00:00+07:00 (chỉ lấy việc đầu tiên)",
    expected: {
      ok: true,
      assigneeName: "Huy",
      deadline: "2027-01-06T19:00:00+07:00",
    },
  },
  {
    id: 9,
    category: "Viết tắt + hạn mơ hồ ('gấp lắm rồi') -> không đoán deadline",
    text: "@bot Minh kt lại danh sach thanh vien nhe, gap lam roi",
    expectedLabel: "thiếu deadline",
    expected: {
      ok: false,
      reason: "missing",
      missing: ["deadline"],
    },
  },
  {
    id: 10,
    category: "Hạn đã qua trong cùng ngày (07:00 < 09:00 nowIso)",
    text: "Minh gui mail moi thay co han 7h sang hnay",
    expectedLabel: "thiếu deadline (đã qua trong ngày)",
    expected: {
      ok: false,
      reason: "missing",
      missing: ["deadline"],
    },
  },
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeName(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

function sameMissingFields(
  actual: MissingField[],
  expected: MissingField[]
): boolean {
  if (actual.length !== expected.length) {
    return false;
  }
  const sortedActual = [...actual].sort();
  const sortedExpected = [...expected].sort();
  return sortedActual.every((field, index) => field === sortedExpected[index]);
}

function isMatch(
  actual: ExtractResult,
  expected: ExpectedSuccess | ExpectedMissing
): boolean {
  if (expected.ok) {
    if (!actual.ok) {
      return false;
    }
    const titleOk = actual.draft.title.trim().length > 0;
    const assigneeOk =
      normalizeName(actual.draft.assigneeName) ===
      normalizeName(expected.assigneeName);
    const deadlineOk = actual.draft.deadline === expected.deadline;
    return titleOk && assigneeOk && deadlineOk;
  }

  if (actual.ok || actual.reason !== "missing") {
    return false;
  }

  return sameMissingFields(actual.missing, expected.missing);
}

function formatActual(result: ExtractResult): string {
  if (result.ok) {
    return JSON.stringify(result.draft);
  }
  if (result.reason === "missing") {
    return `missing: [${result.missing.join(", ")}]`;
  }
  return `error: ${result.reason}`;
}

async function main(): Promise<void> {
  const hasApiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const modelName =
    process.env.GEMINI_MODEL?.trim() || "(mặc định trong extractTask)";

  console.log("=== Bộ test Prompt 5: 10 tin khó kiểu CLB ===");
  console.log(`nowIso: ${NOW_ISO} (Thứ Hai)`);
  console.log(
    `Chế độ: ${hasApiKey ? `Gemini thật (model: ${modelName})` : "Mock / chưa có GEMINI_API_KEY"}`
  );
  console.log("");

  let passedCount = 0;

  for (let index = 0; index < HARD_TEST_CASES.length; index += 1) {
    const testCase = HARD_TEST_CASES[index];
    const actual = await extractTask(testCase.text, NOW_ISO);
    const passed = isMatch(actual, testCase.expected);

    if (passed) {
      passedCount += 1;
    }

    const status = passed ? "PASS" : "FAIL";
    console.log(
      `[${status}] Câu ${testCase.id} (${testCase.category}): "${testCase.text}"`
    );
    console.log(`  Mong đợi: ${testCase.expectedLabel}`);
    console.log(`  Thực tế : ${formatActual(actual)}`);

    if (index < HARD_TEST_CASES.length - 1) {
      await sleep(DELAY_BETWEEN_CASES_MS);
    }
  }

  console.log("");
  console.log(`Tổng kết 10 tin khó: ${passedCount}/${HARD_TEST_CASES.length} PASS`);

  if (passedCount < HARD_TEST_CASES.length) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    "Lỗi khi chạy test tin khó:",
    error instanceof Error ? error.message : String(error)
  );
  process.exitCode = 1;
});
