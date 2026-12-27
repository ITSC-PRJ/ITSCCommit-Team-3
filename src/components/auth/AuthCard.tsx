'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ArrowRight, Sun, Moon } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { CLUB_POSITIONS } from '@/components/crowflow/types';
import { AuthOwlPeekHands, AuthOwlPeekHead } from '@/components/auth/AuthOwlPeek';
import { CrowFlowWordmark } from '@/components/ui/CrowFlowWordmark';
import { Button } from '@/components/ui/CrowButton';
import { cn } from '@/components/crowflow/utils';

interface AuthCardProps {
  initialMode: 'login' | 'register';
}

export function AuthCard({ initialMode }: AuthCardProps) {
  const router = useRouter();
  const { login, register, theme, toggleTheme } = useAppStore();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [showPwd, setShowPwd] = useState(false);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [regUsername, setRegUsername] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPosition, setRegPosition] = useState<string>('Ban Chuyên môn');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState('');

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLoginError('');
    setRegError('');
    window.history.replaceState(null, '', next === 'login' ? '/login' : '/register');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const cleanId = loginIdentifier.trim();
    if (!cleanId || !loginPassword) {
      setLoginError('Vui lòng nhập đầy đủ tài khoản và mật khẩu.');
      return;
    }
    setLoginSubmitting(true);
    try {
      const res = login(cleanId, loginPassword);
      if (!res.ok) {
        setLoginError(res.error ?? 'Không thể đăng nhập');
        return;
      }
      router.push('/');
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    const cleanUsername = regUsername.trim().toLowerCase();
    const cleanName = regName.normalize('NFC').trim();
    const cleanEmail = regEmail.trim().toLowerCase();

    if (!cleanUsername || !cleanName || !cleanEmail || !regPassword) {
      setRegError('Vui lòng nhập đầy đủ tên đăng nhập, email, mật khẩu và tên hiển thị.');
      return;
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
      setRegError(
        'Tên đăng nhập gồm 3–32 ký tự chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.'
      );
      return;
    }
    if (cleanName.length > 50) {
      setRegError('Tên hiển thị tối đa 50 ký tự.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setRegError('Email không đúng định dạng.');
      return;
    }
    if (regPassword.length < 8) {
      setRegError('Mật khẩu phải có từ 8 ký tự trở lên.');
      return;
    }
    if (regPassword.length > 128) {
      setRegError('Mật khẩu tối đa 128 ký tự.');
      return;
    }
    setRegSubmitting(true);
    try {
      const res = register({
        username: cleanUsername,
        name: cleanName,
        email: cleanEmail,
        password: regPassword,
        position: regPosition,
      });
      if (!res.ok) {
        setRegError(res.error ?? 'Không thể đăng ký');
        return;
      }
      setLoginIdentifier(cleanUsername);
      setLoginPassword('');
      setRegPassword('');
      switchMode('login');
    } finally {
      setRegSubmitting(false);
    }
  };

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center px-4 pb-10 pt-16 sm:py-12">
      {/* Subtle faceted stars from the cosmic background, exclusive to login/register */}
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

      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-hairline bg-card text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)] transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      <div className="relative z-10 w-full max-w-md animate-fade-up">
        {/* Brand header */}
        <div className="mb-3 flex flex-col items-center text-center">
          <h1 className="text-4xl leading-tight">
            <CrowFlowWordmark />
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Điều phối dự án và task nội bộ CLB ITSC
          </p>
        </div>

        {/* Animated Peeking Owl + Auth Card */}
        <div className="relative">
          <AuthOwlPeekHead eyesClosed={showPwd} />
          <AuthOwlPeekHands />
          <div className="soft-card relative z-10 rounded-2xl p-4 pt-6 sm:p-6 sm:pt-7">
          <div
            className="relative mb-6 grid grid-cols-2 rounded-xl bg-raised border border-hairline p-1"
            role="tablist"
            aria-label="Chọn đăng nhập hoặc đăng ký"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-card border border-[var(--border-strong)] shadow-[inset_0_1px_0_var(--inner-highlight)] transition-transform duration-200 ease-calm"
              style={{
                transform: mode === 'login' ? 'translateX(0%)' : 'translateX(100%)',
              }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={cn(
                'relative z-10 h-10 sm:h-9 rounded-lg text-sm font-medium transition-colors',
                mode === 'login' ? 'text-ink-primary' : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={cn(
                'relative z-10 h-10 sm:h-9 rounded-lg text-sm font-medium transition-colors',
                mode === 'register' ? 'text-ink-primary' : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              Đăng ký
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-identifier" className="mb-2 block text-xs font-medium text-ink-secondary">
                  Username hoặc email
                </label>
                <input
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="vd: dung hoặc dung@itsc.edu.vn"
                  className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
                  disabled={loginSubmitting}
                />
              </div>

              <div>
                <label htmlFor="login-password" className="mb-2 block text-xs font-medium text-ink-secondary">
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-field h-11 sm:h-10 w-full rounded-lg pl-3 pr-11 sm:pr-10 text-sm"
                    disabled={loginSubmitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                  </button>
                </div>
              </div>

              {loginError && (
                <p role="alert" className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]">
                  {loginError}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loginSubmitting}
                className="w-full"
              >
                {loginSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                {!loginSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-username" className="mb-2 block text-xs font-medium text-ink-secondary">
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
                    className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
                    disabled={regSubmitting}
                  />
                </div>

                <div>
                  <label htmlFor="reg-name" className="mb-2 block text-xs font-medium text-ink-secondary">
                    Tên hiển thị
                  </label>
                  <input
                    id="reg-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Nguyễn Văn An"
                    className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
                    disabled={regSubmitting}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="mb-2 block text-xs font-medium text-ink-secondary">
                  Email
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="an.nguyen@gmail.com"
                  className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
                  disabled={regSubmitting}
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="mb-2 block text-xs font-medium text-ink-secondary">
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Từ 8 ký tự trở lên"
                    className="input-field h-11 sm:h-10 w-full rounded-lg pl-3 pr-11 sm:pr-10 text-sm"
                    disabled={regSubmitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-position" className="mb-2 block text-xs font-medium text-ink-secondary">
                  Chức vụ trong CLB
                </label>
                <select
                  id="reg-position"
                  value={regPosition}
                  onChange={(e) => setRegPosition(e.target.value)}
                  className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
                  disabled={regSubmitting}
                >
                  {CLUB_POSITIONS.map((pos) => (
                    <option key={pos} value={pos} className="bg-card text-ink-primary">
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              {regError && (
                <p role="alert" className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]">
                  {regError}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={regSubmitting}
                className="w-full"
              >
                {regSubmitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
                {!regSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
              </Button>
            </form>
          )}
        </div>
        </div>

        <p className="mt-5 text-center text-sm sm:text-xs text-ink-muted">
          <Link href="/" className="inline-flex min-h-10 items-center px-2 hover:text-ink-primary transition-colors">
            Quay lại Trang chủ CrowFlow
          </Link>
        </p>
      </div>
    </div>
  );
}
