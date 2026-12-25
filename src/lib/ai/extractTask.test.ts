import type { ExtractResult } from "@/contracts/types";
import { extractTask } from "@/lib/ai/extractTask";

const NOW_ISO = "2027-01-04T09:00:00+07:00"; // Thứ Hai
const DELAY_BETWEEN_CASES_MS = 5_000;
const MIN_PASS_COUNT = 7;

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

interface TestCase {
  id: number;
  text: string;
  required?: boolean;
  expectedLabel: string;
  expected: ExpectedSuccess | ExpectedMissing;
}

const TEST_CASES: TestCase[] = [
  {
    id: 1,
    text: "@bot Minh làm slide khai mạc, hạn 20h thứ Sáu nhé",
    expectedLabel: "Minh, 2027-01-08T20:00:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Minh",
      deadline: "2027-01-08T20:00:00+07:00",
    },
  },
  {
    id: 2,
    text: "Giao Lan đặt phòng trước 17h ngày mai",
    expectedLabel: "Lan, 2027-01-05T17:00:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Lan",
      deadline: "2027-01-05T17:00:00+07:00",
    },
  },
  {
    id: 3,
    text: "Huy viết kịch bản MC, nộp ngày 15/1",
    expectedLabel: "Huy, 2027-01-15T23:59:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "Huy",
      deadline: "2027-01-15T23:59:00+07:00",
    },
  },
  {
    id: 4,
    text: "Minh làm poster nhé",
    required: true,
    expectedLabel: "thiếu deadline",
    expected: {
      ok: false,
      reason: "missing",
      missing: ["deadline"],
    },
  },
  {
    id: 5,
    text: "Làm poster trước 20h thứ Năm",
    required: true,
    expectedLabel: "thiếu assignee",
    expected: {
      ok: false,
      reason: "missing",
      missing: ["assignee"],
    },
  },
  {
    id: 6,
    text: "Chào cả nhà",
    expectedLabel: "thiếu cả ba (title, assignee, deadline)",
    expected: {
      ok: false,
      reason: "missing",
      missing: ["title", "assignee", "deadline"],
    },
  },
  {
    id: 7,
    text: "minh in vé, 3 ngày nữa lúc 8h sáng",
    expectedLabel: "minh, 2027-01-07T08:00:00+07:00 (title không rỗng)",
    expected: {
      ok: true,
      assigneeName: "minh",
      deadline: "2027-01-07T08:00:00+07:00",
    },
  },
  {
    id: 8,
    text: "Minh thu tiền quỹ hạn 1/1/2025",
    required: true,
    expectedLabel: "thiếu deadline (đã qua)",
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
  const modelName = process.env.GEMINI_MODEL?.trim() || "(mặc định trong extractTask)";

  console.log("=== Bộ test extractTask (8 câu mẫu) ===");
  console.log(`nowIso: ${NOW_ISO} (Thứ Hai)`);
  console.log(
    `Chế độ: ${hasApiKey ? `Gemini thật (model: ${modelName})` : "Mock / chưa có GEMINI_API_KEY"}`
  );
  console.log("");

  let passedCount = 0;
  const failedRequiredIds: number[] = [];

  for (let index = 0; index < TEST_CASES.length; index += 1) {
    const testCase = TEST_CASES[index];
    const actual = await extractTask(testCase.text, NOW_ISO);
    const passed = isMatch(actual, testCase.expected);

    if (passed) {
      passedCount += 1;
    } else if (testCase.required) {
      failedRequiredIds.push(testCase.id);
    }

    const status = passed ? "PASS" : "FAIL";
    const requiredTag = testCase.required ? " [BẮT BUỘC]" : "";

    console.log(`[${status}] Câu ${testCase.id}${requiredTag}: "${testCase.text}"`);
    console.log(`  Mong đợi: ${testCase.expectedLabel}`);
    console.log(`  Thực tế : ${formatActual(actual)}`);

    if (index < TEST_CASES.length - 1) {
      await sleep(DELAY_BETWEEN_CASES_MS);
    }
  }

  console.log("");
  console.log(`Tổng kết: ${passedCount}/${TEST_CASES.length} PASS (mục tiêu >= ${MIN_PASS_COUNT}/8)`);

  if (failedRequiredIds.length > 0) {
    console.log(`Các câu bắt buộc (4, 5, 8) bị FAIL: ${failedRequiredIds.join(", ")}`);
  } else {
    console.log("Các câu bắt buộc (4, 5, 8): ĐỀU PASS");
  }

  const allGoalsMet =
    passedCount >= MIN_PASS_COUNT && failedRequiredIds.length === 0;
  console.log(`Kết luận: ${allGoalsMet ? "ĐẠT MỤC TIÊU" : "CHƯA ĐẠT MỤC TIÊU"}`);

  if (!allGoalsMet) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error("Lỗi khi chạy test:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
