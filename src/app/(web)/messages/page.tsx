"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, RefreshCw } from "lucide-react";
import type { User } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { getMe, logout } from "@/components/api";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { ActionButton } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";

type MessageFilter = "all" | "report" | "update" | "system";

const FILTER_OPTIONS: Array<{ id: MessageFilter; label: string }> = [
  { id: "all", label: "Tất cả" },
  { id: "report", label: "Báo cáo" },
  { id: "update", label: "Cập nhật" },
  { id: "system", label: "Hệ thống" },
];

export default function MessagesPage() {
  const router = useRouter();
  const { addToast } = useTheme();

  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<MessageFilter>("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const currentUser = await getMe();
      setMe(currentUser);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tải dữ liệu";
      if (/chưa đăng nhập|phiên đăng nhập|401/i.test(message)) {
        router.replace("/login");
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLogout = async () => {
    try {
      await logout();
      addToast({ title: "Đã đăng xuất", variant: "info" });
    } catch (err) {
      addToast({
        title: "Không thể đăng xuất",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        variant: "error",
      });
    } finally {
      router.push("/login");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center px-4">
        <div className="soft-card flex items-center gap-3 rounded-2xl px-6 py-4 text-sm text-ink-secondary">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--brand-accent)] border-t-transparent"
            aria-hidden="true"
          />
          <span>Đang tải...</span>
        </div>
      </div>
    );
  }

  if (error || !me) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center px-4">
        <div className="soft-card max-w-md space-y-4 rounded-2xl p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-[#e5484d]" strokeWidth={1.5} />
          <div className="space-y-1">
            <h1 className="text-lg font-medium text-ink-primary">Không thể mở tin nhắn</h1>
            <p className="text-sm text-ink-secondary">{error || "Đã xảy ra lỗi không xác định"}</p>
          </div>
          <div className="flex justify-center gap-2">
            <ActionButton variant="primary" onClick={() => void loadData()}>
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              Thử lại
            </ActionButton>
            <Link href="/">
              <ActionButton variant="secondary">Về trang chủ</ActionButton>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header user={me} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <section className="animate-fade-up">
          <h1 className="text-2xl font-medium text-ink-primary">Tin nhắn</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Thông báo cập nhật tiến độ và trao đổi công việc
          </p>
        </section>

        <div
          role="group"
          aria-label="Lọc loại thông báo"
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={filter === opt.id}
              onClick={() => setFilter(opt.id)}
              className={cn(
                "h-8 rounded-lg border px-3 text-xs font-medium transition-colors",
                filter === opt.id
                  ? "active-step"
                  : "border-hairline bg-card-solid text-ink-secondary hover:text-ink-primary"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <EmptyState
          title="Chưa có tin nhắn nào"
          description="Thông báo tiến độ và trao đổi công việc sẽ hiển thị tại đây khi kết nối hệ thống"
          action={
            filter !== "all" ? (
              <ActionButton variant="secondary" onClick={() => setFilter("all")}>
                Xem tất cả
              </ActionButton>
            ) : undefined
          }
        />
      </main>
    </div>
  );
}
