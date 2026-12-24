"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Moon, Pipette, Save, Sun, User as UserIcon } from "lucide-react";
import type { User } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { getMe, logout } from "@/components/api";
import {
  AVATAR_PRESETS,
  CLUB_POSITIONS,
  type ClubPosition,
  getUserUiPref,
  isSafeHttpUrl,
  setUserUiPref,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { Avatar, RoleBadge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/ui/ActionButton";

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "5B5BD6";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export default function SettingsPage() {
  const router = useRouter();
  const { theme, toggleTheme, addToast, notifyAvatarChanged } = useTheme();

  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [position, setPosition] = useState<ClubPosition>("Chuyên môn");
  const [avatarColor, setAvatarColor] = useState<string>(AVATAR_PRESETS[0]);
  const [hexDraft, setHexDraft] = useState<string>(AVATAR_PRESETS[0]);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [customPickerOpen, setCustomPickerOpen] = useState(false);
  const [formError, setFormError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const user = await getMe();
      setMe(user);
      const prefs = getUserUiPref(user.username);
      setPosition(prefs.position);
      setAvatarColor(prefs.avatarColor);
      setHexDraft(prefs.avatarColor);
      setAvatarUrl(prefs.avatarUrl ?? "");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tải cài đặt";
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
    } finally {
      router.push("/login");
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!me) return;
    const cleanUrl = avatarUrl.trim();
    if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
      setFormError("URL ảnh đại diện cần bắt đầu bằng http:// hoặc https://");
      return;
    }
    setUserUiPref(me.username, { position, avatarColor, avatarUrl: cleanUrl });
    notifyAvatarChanged();
    addToast({
      title: "Đã lưu thay đổi",
      description: "Chức vụ và tùy chọn ảnh đại diện đã được cập nhật",
      variant: "success",
    });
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
            <h1 className="text-lg font-medium text-ink-primary">Không thể mở cài đặt</h1>
            <p className="text-sm text-ink-secondary">{error || "Đã xảy ra lỗi"}</p>
          </div>
          <div className="flex justify-center gap-2">
            <ActionButton variant="primary" onClick={() => void loadData()}>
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

  const { h, s, l } = hexToHsl(avatarColor);
  const applyHsl = (nextH: number, nextS: number, nextL: number) => {
    const nextHex = hslToHex(nextH, nextS, nextL);
    setAvatarColor(nextHex);
    setHexDraft(nextHex);
  };

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header user={me} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <div className="animate-fade-up">
          <h1 className="text-2xl font-medium text-ink-primary">Cài đặt tài khoản</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Quản lý hồ sơ hiển thị và giao diện Sáng / Tối cá nhân
          </p>
        </div>

        {/* Section 1: Unified Profile Card matching original CrowFlow */}
        <section className="soft-card space-y-5 rounded-2xl p-6">
          <div className="border-hairline flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div className="flex items-center gap-3">
              <span className="border-hairline bg-raised flex h-9 w-9 items-center justify-center rounded-lg border">
                <UserIcon className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              </span>
              <div>
                <h2 className="text-base font-medium text-ink-primary">Thông tin tài khoản</h2>
                <p className="text-xs text-ink-secondary">
                  Hiển thị trên thẻ công việc và thanh điều hướng
                </p>
              </div>
            </div>
            <RoleBadge role={me.role} />
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5" noValidate>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <Avatar
                name={me.displayName}
                color={avatarColor}
                avatarUrl={avatarUrl && isSafeHttpUrl(avatarUrl) ? avatarUrl : undefined}
                size="lg"
                className="sm:mt-1"
              />
              <div className="min-w-0 flex-1 space-y-3">
                <p className="text-xs font-medium text-ink-secondary">Màu ảnh đại diện</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {AVATAR_PRESETS.map((hex) => {
                    const selected = avatarColor.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Chọn màu avatar ${hex}`}
                        aria-pressed={selected}
                        onClick={() => {
                          setAvatarColor(hex);
                          setHexDraft(hex);
                        }}
                        className={cn(
                          "inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 transition-[transform,opacity] duration-150 hover:scale-105",
                          selected
                            ? "opacity-100 ring-2 ring-[var(--brand-accent)] ring-offset-2 ring-offset-[var(--bg-card)]"
                            : "opacity-85 hover:opacity-100"
                        )}
                        style={{ backgroundColor: hex }}
                      >
                        {selected && <Check className="h-3.5 w-3.5 text-white" strokeWidth={2} />}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    aria-expanded={customPickerOpen}
                    onClick={() => setCustomPickerOpen((v) => !v)}
                    className={cn(
                      "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors",
                      customPickerOpen
                        ? "border-accent-token bg-accent-soft text-accent-brand"
                        : "border-hairline bg-raised text-ink-secondary hover:border-strong-token hover:text-ink-primary"
                    )}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                      style={{ backgroundColor: avatarColor }}
                      aria-hidden="true"
                    />
                    <Pipette className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    <span>Tự chọn</span>
                  </button>
                </div>

                {customPickerOpen && (
                  <div className="floating-panel max-w-md space-y-3.5 rounded-xl p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-8 w-8 shrink-0 rounded-lg border border-white/20"
                          style={{ backgroundColor: avatarColor }}
                        />
                        <div>
                          <p className="text-xs font-medium text-ink-primary">Tự chọn màu</p>
                          <p className="text-[11px] text-ink-muted">
                            Kéo thanh màu hoặc nhập mã Hex
                          </p>
                        </div>
                      </div>
                      <input
                        id="avatar-hex-input"
                        name="avatarHex"
                        type="text"
                        maxLength={7}
                        value={hexDraft}
                        aria-label="Mã màu Hex"
                        onChange={(e) => {
                          const v = e.target.value.toUpperCase();
                          setHexDraft(v);
                          if (/^#[0-9A-F]{6}$/.test(v)) setAvatarColor(v);
                        }}
                        className="input-field h-8 w-24 rounded-lg px-2.5 text-center font-mono text-xs uppercase tabular-nums"
                      />
                    </div>

                    <div className="space-y-2.5">
                      <label htmlFor="avatar-hue" className="block space-y-1">
                        <div className="flex justify-between text-[11px] text-ink-muted">
                          <span>Tông màu (Hue)</span>
                          <span className="font-mono tabular-nums">{h}°</span>
                        </div>
                        <input
                          id="avatar-hue"
                          name="avatarHue"
                          type="range"
                          min={0}
                          max={360}
                          value={h}
                          onChange={(e) => applyHsl(Number(e.target.value), s, l)}
                          className="h-2.5 w-full cursor-pointer appearance-none rounded-full outline-none"
                          style={{
                            background:
                              "linear-gradient(90deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #5856d6, #af52de, #ff2d55, #ff3b30)",
                          }}
                        />
                      </label>

                      <label htmlFor="avatar-sat" className="block space-y-1">
                        <div className="flex justify-between text-[11px] text-ink-muted">
                          <span>Độ bão hòa</span>
                          <span className="font-mono tabular-nums">{s}%</span>
                        </div>
                        <input
                          id="avatar-sat"
                          name="avatarSat"
                          type="range"
                          min={15}
                          max={100}
                          value={s}
                          onChange={(e) => applyHsl(h, Number(e.target.value), l)}
                          className="h-2.5 w-full cursor-pointer appearance-none rounded-full outline-none"
                          style={{
                            background: `linear-gradient(90deg, hsl(${h}, 15%, ${l}%), hsl(${h}, 100%, ${l}%))`,
                          }}
                        />
                      </label>

                      <label htmlFor="avatar-light" className="block space-y-1">
                        <div className="flex justify-between text-[11px] text-ink-muted">
                          <span>Độ sáng</span>
                          <span className="font-mono tabular-nums">{l}%</span>
                        </div>
                        <input
                          id="avatar-light"
                          name="avatarLight"
                          type="range"
                          min={20}
                          max={75}
                          value={l}
                          onChange={(e) => applyHsl(h, s, Number(e.target.value))}
                          className="h-2.5 w-full cursor-pointer appearance-none rounded-full outline-none"
                          style={{
                            background: `linear-gradient(90deg, hsl(${h}, ${s}%, 20%), hsl(${h}, ${s}%, 50%), hsl(${h}, ${s}%, 75%))`,
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-name"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Họ tên
                </label>
                <input
                  id="settings-name"
                  name="displayName"
                  type="text"
                  value={me.displayName}
                  readOnly
                  className="input-field h-10 w-full cursor-default rounded-lg px-3 text-sm opacity-75"
                />
              </div>
              <div>
                <label
                  htmlFor="settings-username"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Username
                </label>
                <input
                  id="settings-username"
                  name="username"
                  type="text"
                  value={`@${me.username}`}
                  readOnly
                  className="input-field h-10 w-full cursor-default rounded-lg px-3 font-mono text-sm opacity-75"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="settings-email"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Email
                </label>
                <input
                  id="settings-email"
                  name="email"
                  type="email"
                  value={me.email}
                  readOnly
                  className="input-field h-10 w-full cursor-default rounded-lg px-3 text-sm opacity-75"
                />
              </div>
              <div>
                <label
                  htmlFor="settings-position"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Chức vụ trong CLB
                </label>
                <select
                  id="settings-position"
                  name="position"
                  value={position}
                  onChange={(e) => setPosition(e.target.value as ClubPosition)}
                  className="input-field h-10 w-full rounded-lg px-3 text-sm"
                >
                  {CLUB_POSITIONS.map((pos) => (
                    <option key={pos} value={pos} className="bg-card-solid text-ink-primary">
                      {pos}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="settings-avatar-url"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  URL ảnh đại diện (tùy chọn)
                </label>
                <input
                  id="settings-avatar-url"
                  name="avatarUrl"
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="input-field h-10 w-full rounded-lg px-3 text-sm"
                />
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex justify-end">
              <ActionButton type="submit" variant="primary">
                <Save className="h-4 w-4" strokeWidth={1.5} />
                Lưu thay đổi
              </ActionButton>
            </div>
          </form>
        </section>

        {/* Section 2: Theme Toggle */}
        <section className="soft-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
          <div className="flex items-center gap-3">
            <span className="border-hairline bg-raised flex h-9 w-9 items-center justify-center rounded-lg border">
              {theme === "dark" ? (
                <Moon className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              ) : (
                <Sun className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              )}
            </span>
            <div>
              <h2 className="text-base font-medium text-ink-primary">Giao diện Sáng / Tối</h2>
              <p className="text-xs text-ink-secondary">
                Đang sử dụng chế độ {theme === "dark" ? "tối" : "sáng"}
              </p>
            </div>
          </div>

          <ActionButton variant="secondary" onClick={toggleTheme}>
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4" strokeWidth={1.5} />
                Chuyển sang sáng
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" strokeWidth={1.5} />
                Chuyển sang tối
              </>
            )}
          </ActionButton>
        </section>
      </main>
    </div>
  );
}
