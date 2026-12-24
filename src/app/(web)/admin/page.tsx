"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, RefreshCw, Search, ShieldAlert, UserPlus, X } from "lucide-react";
import type { User } from "@/contracts/types";
import { getMe, getUsers, logout } from "@/components/api";
import {
  CLUB_POSITIONS,
  type ClubPosition,
  getUserUiPref,
  setUserUiPref,
  stripVietnameseTones,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { Avatar, RoleBadge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/ui/ActionButton";

export default function AdminPage() {
  const router = useRouter();
  const { addToast, avatarTick } = useTheme();

  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [positions, setPositions] = useState<Record<string, ClubPosition>>({});
  const [avatarPrefs, setAvatarPrefs] = useState<Record<string, { color: string; url: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [addError, setAddError] = useState("");

  const syncPrefs = useCallback((list: User[]) => {
    const posMap: Record<string, ClubPosition> = {};
    const avMap: Record<string, { color: string; url: string }> = {};
    for (const u of list) {
      const pref = getUserUiPref(u.username);
      posMap[u.username] = pref.position;
      avMap[u.username] = { color: pref.avatarColor, url: pref.avatarUrl ?? "" };
    }
    setPositions(posMap);
    setAvatarPrefs(avMap);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const currentUser = await getMe();
      setMe(currentUser);

      if (currentUser.role === "admin") {
        const list = await getUsers();
        setUsers(list);
        syncPrefs(list);
      } else {
        setUsers([]);
      }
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
  }, [router, syncPrefs]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (users.length > 0) syncPrefs(users);
  }, [avatarTick, users, syncPrefs]);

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

  const handlePositionChange = (user: User, nextPosition: ClubPosition) => {
    setUserUiPref(user.username, { position: nextPosition });
    setPositions((prev) => ({ ...prev, [user.username]: nextPosition }));
    addToast({
      title: `Đã cập nhật chức vụ cho ${user.displayName}`,
      description: `${nextPosition} (lưu cục bộ trên trình duyệt)`,
      variant: "success",
    });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setAddError("Vui lòng nhập email thành viên");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAddError("Email không hợp lệ");
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      setAddError("Email này đã có trong danh sách thành viên");
      return;
    }

    const baseLocal = cleanEmail.split("@")[0] || "member";
    const cleanUsername = baseLocal.replace(/[^a-z0-9._-]/g, "").slice(0, 32) || "member";
    const nextUser: User = {
      id: Math.max(0, ...users.map((u) => u.id)) + 1,
      username: cleanUsername,
      email: cleanEmail,
      displayName: baseLocal,
      role: "member",
      zaloId: "",
    };

    const nextList = [...users, nextUser];
    setUsers(nextList);
    syncPrefs(nextList);
    setNewEmail("");
    addToast({
      title: "Đã thêm thành viên vào giao diện",
      description: `${cleanEmail} (sẽ đồng bộ khi nối API)`,
      variant: "success",
    });
  };

  const filteredUsers = useMemo(() => {
    const q = stripVietnameseTones(searchQuery.trim().toLowerCase());
    if (!q) return users;
    return users.filter((u) => {
      const pos = positions[u.username] ?? "Chuyên môn";
      const hay = stripVietnameseTones(
        `${u.displayName} ${u.username} ${u.email} ${pos}`.toLowerCase()
      );
      return hay.includes(q);
    });
  }, [users, searchQuery, positions]);

  const adminCount = useMemo(
    () => users.filter((u) => u.role === "admin").length,
    [users]
  );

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
            <h1 className="text-lg font-medium text-ink-primary">Không thể mở trang quản lý</h1>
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

  if (me.role !== "admin") {
    return (
      <div className="flex min-h-screen flex-1 flex-col">
        <Header user={me} onLogout={handleLogout} />
        <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12">
          <div className="soft-card w-full space-y-4 rounded-2xl p-8 text-center">
            <div className="bg-raised border-hairline mx-auto flex h-12 w-12 items-center justify-center rounded-xl border">
              <ShieldAlert className="h-5 w-5 text-[#dc2626] dark:text-[#e5484d]" strokeWidth={1.5} />
            </div>
            <h1 className="text-xl font-medium text-ink-primary">
              Khu vực chỉ dành cho Admin
            </h1>
            <p className="text-sm text-ink-secondary">
              Tài khoản hiện tại không có quyền xem danh sách và quản lý chức vụ thành viên.
            </p>
            <div className="pt-2">
              <Link href="/">
                <ActionButton variant="primary">Quay lại trang chủ</ActionButton>
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header user={me} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <section className="animate-fade-up flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-medium text-ink-primary">Quản lý thành viên</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Tra cứu thành viên và gắn nhãn chức vụ hiển thị trên trình duyệt
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <span className="border-hairline bg-card-solid rounded-lg border px-3 py-2 font-mono tabular-nums">
              {users.length} thành viên
            </span>
            <span className="border-hairline bg-card-solid rounded-lg border px-3 py-2 font-mono tabular-nums">
              {adminCount} Admin
            </span>
          </div>
        </section>

        <section className="soft-card space-y-4 rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <span className="border-hairline bg-raised flex h-9 w-9 items-center justify-center rounded-lg border">
              <UserPlus className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
            </span>
            <div>
              <h2 className="text-base font-medium text-ink-primary">Thêm thành viên</h2>
              <p className="text-xs text-ink-secondary">
                Chỉ cần nhập email — thông tin thành viên sẽ tự động đồng bộ khi kết nối hệ thống
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddMember}
            className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end"
            noValidate
          >
            <div className="flex-1">
              <label
                htmlFor="admin-add-email"
                className="mb-2 block text-xs font-medium text-ink-secondary"
              >
                Email thành viên <span className="text-[#e5484d]">*</span>
              </label>
              <input
                id="admin-add-email"
                name="addMemberEmail"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="minh.tran@gmail.com"
                className="input-field h-10 w-full rounded-lg px-3 text-sm"
              />
            </div>
            <ActionButton type="submit" variant="primary" size="md" className="h-10 shrink-0 sm:px-6">
              <UserPlus className="h-4 w-4" strokeWidth={1.5} />
              Thêm thành viên
            </ActionButton>
          </form>

          {addError && (
            <p
              role="alert"
              className="rounded-lg border border-[#dc2626]/30 bg-[#dc2626]/10 px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/35 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
            >
              {addError}
            </p>
          )}
        </section>

        <section className="soft-card overflow-hidden rounded-2xl">
          <div className="border-hairline flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-medium text-ink-primary">
                Danh sách thành viên ({filteredUsers.length})
              </h2>
              <p className="text-xs text-ink-secondary">
                Tách biệt Chức vụ CLB (lưu cục bộ) và Vai trò hệ thống (Admin / Member)
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
              />
              <input
                id="member-search"
                name="memberSearch"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên, username, email hoặc chức vụ"
                aria-label="Tìm kiếm thành viên"
                className="input-field h-9 w-full rounded-lg pl-9 pr-8 text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="bg-raised border-hairline border-b text-xs font-medium text-ink-muted">
                  <th className="py-3 pl-5 pr-3">Thành viên</th>
                  <th className="px-3 py-3">Username</th>
                  <th className="px-3 py-3">Email</th>
                  <th className="px-3 py-3">Chức vụ CLB</th>
                  <th className="py-3 pl-3 pr-5 text-right">Vai trò hệ thống</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                {filteredUsers.map((user) => {
                  const av = avatarPrefs[user.username] ?? { color: "#5B5BD6", url: "" };
                  const pos = positions[user.username] ?? "Chuyên môn";
                  return (
                    <tr key={user.id} className="hover:bg-raised/40 transition-colors">
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={user.displayName}
                            color={av.color}
                            avatarUrl={av.url || undefined}
                            size="sm"
                          />
                          <span className="whitespace-nowrap font-medium text-ink-primary">
                            {user.displayName}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-ink-secondary">
                        @{user.username}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-sm text-ink-secondary">
                        {user.email}
                      </td>
                      <td className="px-3 py-3">
                        <select
                          id={`position-${user.id}`}
                          name={`position-${user.id}`}
                          aria-label={`Chọn chức vụ cho ${user.displayName}`}
                          value={pos}
                          onChange={(e) =>
                            handlePositionChange(user, e.target.value as ClubPosition)
                          }
                          className="input-field h-8 rounded-lg px-2.5 text-xs"
                        >
                          {CLUB_POSITIONS.map((item) => (
                            <option
                              key={item}
                              value={item}
                              className="bg-card-solid text-ink-primary"
                            >
                              {item}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <RoleBadge role={user.role} />
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-ink-muted">
                      Không tìm thấy thành viên khớp với từ khóa
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
