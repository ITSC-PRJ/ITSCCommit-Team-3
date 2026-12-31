import assert from "node:assert/strict";
import { sendZaloMessage } from "@/lib/zalo/sendMessage";

async function runTests(): Promise<void> {
  const savedToken = process.env.ZALO_BOT_TOKEN;
  delete process.env.ZALO_BOT_TOKEN;

  const logs: string[] = [];
  const originalLog = console.log;
  console.log = (...args: unknown[]) => {
    logs.push(args.map((arg) => String(arg)).join(" "));
  };

  try {
    await sendZaloMessage("chat-private-1", "Nội dung bí mật: mã liên kết ZL1.abc");
  } finally {
    console.log = originalLog;
    if (savedToken !== undefined) process.env.ZALO_BOT_TOKEN = savedToken;
  }

  const joined = logs.join("\n");
  assert.ok(joined.includes("chat-private-1"));
  assert.ok(joined.includes("ký tự"));
  assert.equal(joined.includes("bí mật"), false);
  assert.equal(joined.includes("ZL1.abc"), false);
  console.log("PASS: Thiếu ZALO_BOT_TOKEN chỉ log chatId + số ký tự, không log nội dung tin");
}

runTests().catch((error: unknown) => {
  console.error("FAIL:", error);
  process.exit(1);
});
