"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";
import type { User } from "@/contracts/types";
import { getMe, getUsers, logout } from "@/components/api";
import { Header } from "@/components/Header";
import { TaskFormFields } from "@/components/TaskFormModal";
import { ActionButton } from "@/components/ui/ActionButton";

export default function NewTaskPage() {
  const router = useRouter();

  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const currentUser = await getMe();
      if (currentUser.role !== "admin") {
        router.replace("/");
        return;
      }
      setMe(currentUser);
      const list = await getUsers();
      setUsers(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tải dữ liệu";
      if (/chưa đăng nhập|phiên đăng nhập|401/i.test(message)) {
        router.replace("/login");
        return;
      }
      setLoadError(message);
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

  if (loadError || !me) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center px-4">
        <div className="soft-card max-w-md space-y-4 rounded-2xl p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-[#e5484d]" strokeWidth={1.5} />
          <div className="space-y-1">
            <h1 className="text-lg font-medium text-ink-primary">Không thể mở trang tạo task</h1>
            <p className="text-sm text-ink-secondary">{loadError || "Đã xảy ra lỗi"}</p>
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

      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex min-h-9 sm:min-h-0 items-center gap-1.5 text-sm text-ink-secondary transition-colors hover:text-ink-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            Quay lại trang chủ
          </Link>
          <div>
            <h1 className="text-2xl font-medium text-ink-primary">Tạo công việc mới</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Giao việc cho thành viên kèm hạn chót theo múi giờ Việt Nam (GMT+7)
            </p>
          </div>
        </div>

        <section className="soft-card animate-fade-up rounded-2xl p-6">
          <TaskFormFields
            mode="create"
            users={users}
            onSaved={(created) => router.push(`/tasks/${created.id}`)}
            onCancel={() => router.push("/")}
          />
        </section>
      </main>
    </div>
  );
}
