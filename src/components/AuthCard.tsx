"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { login, register } from "@/components/api";
import {
  CLUB_POSITIONS,
  type ClubPosition,
  setUserUiPref,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { AuthOwlPeekHands, AuthOwlPeekHead } from "@/components/AuthOwlPeek";
import { CrowFlowWordmark } from "@/components/CrowFlowWordmark";
import { ActionButton } from "@/components/ui/ActionButton";

interface AuthCardProps {
  initialMode: "login" | "register";
}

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

export function AuthCard({ initialMode }: AuthCardProps) {
  const router = useRouter();
  const { theme, toggleTheme, addToast } = useTheme();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [showPwd, setShowPwd] = useState(false);

  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [regUsername, setRegUsername] = useState("");
  const [regDisplayName, setRegDisplayName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPosition, setRegPosition] = useState<ClubPosition>("Chuyên môn");
  const [regPassword, setRegPassword] = useState("");
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState("");

  const switchMode = (next: "login" | "register") => {
    setMode(next);
    setLoginError("");
    setRegError("");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", next === "login" ? "/login" : "/register");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const cleanId = identifier.trim();
    if (!cleanId || !loginPassword) {
      setLoginError("Vui lòng nhập đầy đủ username/email và mật khẩu");
      return;
    }

    setLoginSubmitting(true);
    try {
      const user = await login(cleanId, loginPassword);
      addToast({
        title: `Xin chào ${user.displayName}`,
        description: "Đăng nhập thành công vào CrowFlow",
        variant: "success",
      });
      router.push("/");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError("");

    const cleanUsername = regUsername.trim().toLowerCase();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanDisplayName = regDisplayName.trim();

    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
      setRegError(
        "Username phải dài 3–32 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm hoặc gạch"
      );
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setRegError("Vui lòng nhập địa chỉ email hợp lệ");
      return;
    }
    if (!cleanDisplayName) {
      setRegError("Vui lòng nhập tên hiển thị");
      return;
    }
    if (regPassword.length < 8) {
      setRegError("Mật khẩu phải có tối thiểu 8 ký tự");
      return;
    }

    setRegSubmitting(true);
    try {
      const user = await register({
        username: cleanUsername,
        email: cleanEmail,
        displayName: cleanDisplayName,
        password: regPassword,
      });
      setUserUiPref(user.username, { position: regPosition });
      addToast({
        title: "Đăng ký thành công",
        description: "Bạn có thể đăng nhập bằng tài khoản vừa tạo",
        variant: "success",
      });
      setIdentifier(cleanUsername);
      setLoginPassword("");
      setRegPassword("");
      switchMode("login");
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Đăng ký thất bại");
    } finally {
      setRegSubmitting(false);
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

      <div className="animate-fade-up relative z-10 w-full max-w-md">
        <div className="mb-3 flex flex-col items-center text-center">
          <h1 className="text-4xl leading-tight">
            <CrowFlowWordmark />
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Điều phối dự án và công việc nội bộ
          </p>
        </div>

        <div className="relative">
          <AuthOwlPeekHead eyesClosed={showPwd} />
          <AuthOwlPeekHands />

          <section className="soft-card relative z-10 rounded-2xl p-6 pt-7">
            <div
              className="bg-raised border-hairline relative mb-6 grid grid-cols-2 rounded-xl border p-1"
              role="tablist"
              aria-label="Chọn đăng nhập hoặc đăng ký"
            >
              <span
                aria-hidden="true"
                className="bg-card-solid border-strong-token ease-calm pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-lg border shadow-[inset_0_1px_0_var(--inner-highlight)] transition-transform duration-200"
                style={{
                  transform: mode === "login" ? "translateX(0%)" : "translateX(100%)",
                }}
              />
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => switchMode("login")}
                className={cn(
                  "relative z-10 h-9 rounded-lg text-sm font-medium transition-colors",
                  mode === "login"
                    ? "text-ink-primary"
                    : "text-ink-secondary hover:text-ink-primary"
                )}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => switchMode("register")}
                className={cn(
                  "relative z-10 h-9 rounded-lg text-sm font-medium transition-colors",
                  mode === "register"
                    ? "text-ink-primary"
                    : "text-ink-secondary hover:text-ink-primary"
                )}
              >
                Đăng ký
              </button>
            </div>

            {mode === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="mb-2 block text-xs font-medium text-ink-secondary"
                  >
                    Username hoặc email
                  </label>
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="vd: nguyenvana hoặc ten@email.com"
                    className="input-field h-10 w-full rounded-lg px-3 text-sm"
                    disabled={loginSubmitting}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-2 block text-xs font-medium text-ink-secondary"
                  >
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showPwd ? "text" : "password"}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Nhập mật khẩu"
                      className="input-field h-10 w-full rounded-lg pl-3 pr-10 text-sm"
                      disabled={loginSubmitting}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      title={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary"
                    >
                      {showPwd ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{loginError}</span>
                  </div>
                )}

                <ActionButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loginSubmitting}
                  className="w-full"
                >
                  <span>{loginSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}</span>
                  {!loginSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
                </ActionButton>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-username"
                      className="mb-2 block text-xs font-medium text-ink-secondary"
                    >
                      Username
                    </label>
                    <input
                      id="reg-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="vd: nhat.huy"
                      className="input-field h-10 w-full rounded-lg px-3 text-sm"
                      disabled={regSubmitting}
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-display-name"
                      className="mb-2 block text-xs font-medium text-ink-secondary"
                    >
                      Tên hiển thị
                    </label>
                    <input
                      id="reg-display-name"
                      name="displayName"
                      type="text"
                      autoComplete="name"
                      value={regDisplayName}
                      onChange={(e) => setRegDisplayName(e.target.value)}
                      placeholder="vd: Nhật Huy"
                      className="input-field h-10 w-full rounded-lg px-3 text-sm"
                      disabled={regSubmitting}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-2 block text-xs font-medium text-ink-secondary"
                  >
                    Email
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="ten@email.com"
                    className="input-field h-10 w-full rounded-lg px-3 text-sm"
                    disabled={regSubmitting}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-position"
                    className="mb-2 block text-xs font-medium text-ink-secondary"
                  >
                    Chức vụ trong CLB
                  </label>
                  <select
                    id="reg-position"
                    name="position"
                    value={regPosition}
                    onChange={(e) => setRegPosition(e.target.value as ClubPosition)}
                    className="input-field h-10 w-full rounded-lg px-3 text-sm"
                    disabled={regSubmitting}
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
                    htmlFor="reg-password"
                    className="mb-2 block text-xs font-medium text-ink-secondary"
                  >
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      name="password"
                      type={showPwd ? "text" : "password"}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Tối thiểu 8 ký tự"
                      className="input-field h-10 w-full rounded-lg pl-3 pr-10 text-sm"
                      disabled={regSubmitting}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      title={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary"
                    >
                      {showPwd ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{regError}</span>
                  </div>
                )}

                <ActionButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={regSubmitting}
                  className="w-full"
                >
                  <span>{regSubmitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}</span>
                  {!regSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
                </ActionButton>
              </form>
            )}
          </section>
        </div>

        <p className="mt-5 text-center text-xs text-ink-muted">
          <Link href="/" className="transition-colors hover:text-ink-primary">
            Quay lại Trang chủ CrowFlow
          </Link>
        </p>
      </div>
    </main>
  );
}
