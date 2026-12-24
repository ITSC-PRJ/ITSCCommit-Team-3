import type { Store } from "@/contracts/types";
import { mockStore } from "@/mocks/mockStore";
import { sheetStore } from "@/lib/sheets/sheetStore";

/** Dũng giữ và KHÓA sau ngày 1. USE_MOCK=true thì dùng dữ liệu giả. */
export function getStore(): Store {
  return process.env.USE_MOCK === "true" ? mockStore : sheetStore;
}
