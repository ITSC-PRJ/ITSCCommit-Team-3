"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Moon, Sun } from "lucide-react";
import { register } from "@/components/api";
import { CLUB_POSITIONS, type ClubPosition, setUserUiPref } from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { AuthOwlPeekHands, AuthOwlPeekHead } from "@/components/AuthOwlPeek";
import { CrowFlowWordmark } from "@/components/CrowFlowWordmark";
import { ActionButton } from "@/components/ui/ActionButton";

function AuthEdgeStars() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full select-none opacity-45 dark:opacity-55"
    >
      <g transform="translate(180 240) rotate(-14) scale(0.9)">
        <path d="M0 -44 L11 -11 L44 0 L11 11 L0 44 L-11 11 L-44 0 L-11 -11 Z" fill="#9aa7f8" />
        <path d="M0 -44 L11 -11 L0 0 Z" fill="#e4e9ff" />
        <path d="M0 0 L44 0 L11 11 Z" fill="#6b5fd1" />
        <path d="M0 0 L11 11 L0 44 Z" fill="#5e53bc" />
        <path d="M0 -44 L0 0 L-11 -11 Z" fill="#cfd6ff" />
        <path d="M-44 0 L0 0 L-11 11 Z" fill="#7c72e0" />
      </g>
      <g transform="translate(1290 250) rotate(12) scale(1.25)">
        <path d="M0 -44 L11 -11 L44 0 L11 11 L0 44 L-11 11 L-44 0 L-11 -11 Z" fill="#9aa7f8" />
        <path d="M0 -44 L11 -11 L0 0 Z" fill="#e4e9ff" />
        <path d="M0 0 L44 0 L11 11 Z" fill="#6b5fd1" />
        <path d="M0 0 L11 11 L0 44 Z" fill="#5e53bc" />
        <path d="M0 -44 L0 0 L-11 -11 Z" fill="#cfd6ff" />
        <path d="M-44 0 L0 0 L-11 11 Z" fill="#7c72e0" />
      </g>
      <g transform="translate(120 690) rotate(-18) scale(1.15)">
        <path d="M0 -44 L11 -11 L44 0 L11 11 L0 44 L-11 11 L-44 0 L-11 -11 Z" fill="#9aa7f8" />
        <path d="M0 -44 L11 -11 L0 0 Z" fill="#e4e9ff" />
        <path d="M0 0 L44 0 L11 11 Z" fill="#6b5fd1" />
        <path d="M0 0 L11 11 L0 44 Z" fill="#5e53bc" />
        <path d="M0 -44 L0 0 L-11 -11 Z" fill="#cfd6ff" />
        <path d="M-44 0 L0 0 L-11 11 Z" fill="#7c72e0" />
      </g>
      <g transform="translate(1190 610) rotate(-8) scale(0.45)">
        <path d="M0 -44 L11 -11 L44 0 L11 11 L0 44 L-11 11 L-44 0 L-11 -11 Z" fill="#9aa7f8" />
        <path d="M0 -44 L11 -11 L0 0 Z" fill="#e4e9ff" />
        <path d="M0 0 L44 0 L11 11 Z" fill="#6b5fd1" />
        <path d="M0 0 L11 11 L0 44 Z" fill="#5e53bc" />
        <path d="M0 -44 L0 0 L-11 -11 Z" fill="#cfd6ff" />
        <path d="M-44 0 L0 0 L-11 11 Z" fill="#7c72e0" />
      </g>
    </svg>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { theme, toggleTheme, addToast } = useTheme();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [position, setPosition] = useState<ClubPosition>("Chuyên môn");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanDisplayName = displayName.trim();

    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
      setError(
        "Username phải dài 3–32 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm hoặc gạch"
      );
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ");
      return;
    }
    if (!cleanDisplayName) {
      setError("Vui lòng nhập tên hiển thị");
      return;
    }
    if (password.length < 8) {
      setError("Mật khẩu phải có tối thiểu 8 ký tự");
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        username: cleanUsername,
        email: cleanEmail,
        displayName: cleanDisplayName,
        password,
      });
      setUserUiPref(user.username, { position });
      addToast({
        title: "Đăng ký thành công",
        description: "Bạn có thể đăng nhập bằng tài khoản vừa tạo",
        variant: "success",
      });
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng ký thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-1 flex-col items-center justify-center px-4 py-12">
      <AuthEdgeStars />

      <div className="absolute right-6 top-6 z-20">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
          title={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
          className="border-hairline bg-card-solid hover:border-strong-token inline-flex h-9 w-9 items-center justify-center rounded-lg border text-ink-secondary transition-colors hover:text-ink-primary"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      <div className="relative z-10 w-full max-w-[460px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <CrowFlowWordmark className="text-4xl leading-tight" />
          <p className="mt-2 text-sm text-ink-secondary">
            Tạo tài khoản mới để bắt đầu quản lý công việc
          </p>
        </div>

        <div className="relative">
          <AuthOwlPeekHead eyesClosed={showPwd} />
          <AuthOwlPeekHands />

          <section className="soft-card relative z-10 rounded-2xl p-6 sm:p-7">
            <div
              role="tablist"
              aria-label="Chuyển đổi đăng nhập và đăng ký"
              className="border-hairline bg-raised mb-6 grid grid-cols-2 gap-1 rounded-xl border p-1"
            >
              <Link
                href="/login"
                role="tab"
                aria-selected={false}
                className="flex h-9 items-center justify-center rounded-lg text-sm font-medium text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                role="tab"
                aria-selected={true}
                className="bg-card-solid border-hairline flex h-9 items-center justify-center rounded-lg border text-sm font-medium text-ink-primary shadow-sm"
              >
                Đăng ký
              </Link>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-username"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Username
                  </label>
                  <input
                    id="reg-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="vd: nhat.huy"
                    className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                    disabled={submitting}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-display-name"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Tên hiển thị
                  </label>
                  <input
                    id="reg-display-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="vd: Nhật Huy"
                    className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Email
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ten@email.com"
                  className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                  disabled={submitting}
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="reg-position"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Chức vụ trong CLB
                </label>
                <select
                  id="reg-position"
                  name="position"
                  value={position}
                  onChange={(e) => setPosition(e.target.value as ClubPosition)}
                  className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                  disabled={submitting}
                >
                  {CLUB_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Mật khẩu (tối thiểu 8 ký tự)
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPwd ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-field h-10 w-full rounded-lg pl-3.5 pr-10 text-sm"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((prev) => !prev)}
                    aria-label={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    title={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted transition-colors hover:text-ink-primary"
                  >
                    {showPwd ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2.5 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{error}</span>
                </div>
              )}

              <ActionButton
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                <span>{submitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}</span>
                {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
              </ActionButton>
            </form>

            <p className="mt-5 text-center text-xs text-ink-secondary">
              Đã có tài khoản?{" "}
              <Link href="/login" className="text-accent-brand font-medium hover:underline">
                Đăng nhập
              </Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
