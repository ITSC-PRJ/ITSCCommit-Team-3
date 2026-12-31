import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Chạy các file test TypeScript trong src/ bằng tsx, mỗi file một tiến trình riêng
 * để globalThis.db của mockStore không dùng chung giữa các test.
 * Không chạy extractTask.test.ts / extractTask.hard.test.ts ở đây vì cần gọi Gemini thật
 * (dùng `npm run test:ai` khi có GEMINI_API_KEY).
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const testFiles = [
  "src/lib/zalo/linkToken.test.ts",
  "src/app/api/zalo/link/route.test.ts",
  "src/lib/auth/auth.test.ts",
  "src/app/api/tasks/permissions.test.ts",
  "src/app/api/tasks/[id]/route.test.ts",
  "src/lib/sheets/sheetStore.test.ts",
  "src/mocks/mockStore.test.ts",
  "src/lib/zalo/sendMessage.test.ts",
  "src/lib/chat/link.test.ts",
  "src/lib/chat/chat.test.ts",
];

const env = {
  ...process.env,
  USE_MOCK: "true",
  // Ép rỗng để chat.test.ts luôn chạy nhánh mock, không gọi Gemini thật khi CI/máy có sẵn biến.
  GEMINI_API_KEY: "",
};

let failed = false;

for (const relativePath of testFiles) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    console.error(`Không tìm thấy file test: ${relativePath}`);
    failed = true;
    continue;
  }

  console.log(`\n=== ${relativePath} ===`);
  const result = spawnSync(process.execPath, ["--import", "tsx", absolutePath], {
    cwd: root,
    env,
    stdio: "inherit",
  });

  if (result.error) {
    console.error(`Không chạy được ${relativePath}:`, result.error.message);
    failed = true;
  } else if (result.status !== 0) {
    console.error(`FAIL ${relativePath} (exit code ${result.status ?? "unknown"})`);
    failed = true;
  }
}

if (failed) {
  process.exitCode = 1;
}
