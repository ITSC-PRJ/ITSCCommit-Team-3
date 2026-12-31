import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("repository template has required documentation and config files", () => {
  const root = process.cwd();
  const requiredFiles = [
    "README.md",
    "CONTRIBUTING.md",
    "AGENTS.md",
    "docs/design.md",
    "docs/team-progress.md",
    "components.json",
    ".env.example",
  ];

  for (const relPath of requiredFiles) {
    assert.equal(
      fs.existsSync(path.join(root, relPath)),
      true,
      `Missing required file: ${relPath}`
    );
  }
});

test("CrowFlow scaffold has contract, mocks, stubs and env example", () => {
  const root = process.cwd();
  const requiredFiles = [
    "docs/CrowFlow-TaiLieu1-TongQuyTrinh.md",
    "docs/CrowFlow-TaiLieu2-Dung.md",
    "docs/CrowFlow-TaiLieu2-Huy.md",
    "docs/CrowFlow-TaiLieu2-Duyen.md",
    "docs/CrowFlow-TaiLieu2-Kien.md",
    "src/contracts/types.ts",
    "src/mocks/data.ts",
    "src/mocks/mockStore.ts",
    "src/lib/store.ts",
    "src/lib/sheets/sheetStore.ts",
    "src/lib/auth/session.ts",
    "src/lib/ai/extractTask.ts",
    "src/lib/chat/handleChatMessage.ts",
    "src/app/(web)/page.tsx",
  ];

  for (const relPath of requiredFiles) {
    assert.equal(
      fs.existsSync(path.join(root, relPath)),
      true,
      `Missing required file: ${relPath}`
    );
  }

  const envExample = fs.readFileSync(path.join(root, ".env.example"), "utf8");
  for (const key of [
    "USE_MOCK=",
    "NEXT_PUBLIC_UI_MOCK=",
    "NEXT_PUBLIC_APP_URL=",
    "SESSION_SECRET=",
    "GOOGLE_SHEET_ID=",
    "GOOGLE_SERVICE_ACCOUNT_EMAIL=",
    "GOOGLE_PRIVATE_KEY=",
    "ZALO_BOT_TOKEN=",
    "ZALO_WEBHOOK_SECRET=",
    "ZALO_LINK_SECRET=",
    "GEMINI_API_KEY=",
    "GEMINI_MODEL=",
  ]) {
    assert.equal(envExample.includes(key), true, `Missing env variable: ${key}`);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  for (const dep of [
    "google-spreadsheet",
    "google-auth-library",
    "bcryptjs",
    "jose",
  ]) {
    assert.equal(Boolean(pkg.dependencies[dep]), true, `Missing dependency: ${dep}`);
  }
  assert.equal(Boolean(pkg.devDependencies.tsx), true, "Missing devDependency: tsx");
  assert.equal(Boolean(pkg.dependencies["@supabase/supabase-js"]), false, "Supabase should be removed");
  assert.equal(Boolean(pkg.dependencies["@supabase/ssr"]), false, "Supabase should be removed");
});
