'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, ChevronDown, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { CLUB_POSITIONS } from '@/components/crowflow/types';
import { AuthOwlPeekHands, AuthOwlPeekHead, type OwlMood } from '@/components/auth/AuthOwlPeek';
import { CrowFlowWordmark } from '@/components/ui/CrowFlowWordmark';
import { Button } from '@/components/ui/CrowButton';
import { cn } from '@/components/crowflow/utils';

interface PositionSelectProps {
  id: string;
  name: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  onFocus?: () => void;
}

function PositionSelect({ id, name, value, onChange, disabled, onFocus }: PositionSelectProps) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [activeIdx, setActiveIdx] = useState(() =>
    Math.max(0, CLUB_POSITIONS.indexOf(value as (typeof CLUB_POSITIONS)[number]))
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      optionRefs.current[activeIdx]?.focus();
    }
  }, [open, activeIdx]);

  const openMenu = () => {
    if (disabled) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 252 && rect.top > spaceBelow);
    }
    const idx = CLUB_POSITIONS.indexOf(value as (typeof CLUB_POSITIONS)[number]);
    setActiveIdx(idx >= 0 ? idx : 0);
    setOpen(true);
    onFocus?.();
  };

  const handleSelect = (pos: string) => {
    onChange(pos);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openMenu();
    }
  };

  const handleOptionKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((idx + 1) % CLUB_POSITIONS.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((idx - 1 + CLUB_POSITIONS.length) % CLUB_POSITIONS.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIdx(CLUB_POSITIONS.length - 1);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        onFocus={onFocus}
        className={cn(
          'input-field flex h-11 sm:h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
          open && 'border-[var(--accent-border)]'
        )}
      >
        <span className="truncate text-ink-primary">{value}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 ease-calm',
            open && 'rotate-180 text-accent'
          )}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          aria-label="Chức vụ trong CLB"
          className={cn(
            'floating-panel absolute left-0 right-0 z-50 max-h-56 overflow-y-auto overscroll-contain rounded-xl p-1 animate-fade-up',
            openUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          )}
        >
          {CLUB_POSITIONS.map((pos, idx) => {
            const selected = value === pos;
            return (
              <button
                key={pos}
                ref={(node) => {
                  optionRefs.current[idx] = node;
                }}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => handleSelect(pos)}
                onKeyDown={(e) => handleOptionKeyDown(e, idx)}
                className={cn(
                  'flex h-10 sm:h-9 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm transition-colors duration-100',
                  'focus-visible:outline-none focus-visible:bg-raised focus-visible:text-ink-primary',
                  selected
                    ? 'bg-accent-soft text-accent font-medium'
                    : 'text-ink-primary hover:bg-raised'
                )}
              >
                <span className="truncate">{pos}</span>
                {selected && (
                  <Check className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface AuthCardProps {
  initialMode: 'login' | 'register';
}

export function AuthCard({ initialMode }: AuthCardProps) {
  const router = useRouter();
  const { currentUser, login, register, theme, toggleTheme } = useAppStore();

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

  const [lookTarget, setLookTarget] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [owlMood, setOwlMood] = useState<OwlMood>('idle');
  const [moodKey, setMoodKey] = useState(0);
  const owlContainerRef = useRef<HTMLDivElement>(null);

  const loginIdRef = useRef<HTMLInputElement>(null);
  const loginPwdRef = useRef<HTMLInputElement>(null);
  const regUsernameRef = useRef<HTMLInputElement>(null);
  const regNameRef = useRef<HTMLInputElement>(null);
  const regEmailRef = useRef<HTMLInputElement>(null);
  const regPwdRef = useRef<HTMLInputElement>(null);

  // Subtle gaze tracking across desktop fine pointers
  useEffect(() => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }
    let raf = 0;
    let lastX = 0;
    let lastY = 0;
    const flush = () => {
      raf = 0;
      const el = owlContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + 60;
      const nx = Math.max(-1, Math.min(1, (lastX - cx) / 280));
      const ny = Math.max(-1, Math.min(1, (lastY - cy) / 260));
      setLookTarget({ x: nx, y: ny });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      lastX = e.clientX;
      lastY = e.clientY;
      if (!raf) raf = window.requestAnimationFrame(flush);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  const triggerMood = (next: OwlMood) => {
    setOwlMood(next);
    if (next === 'error' || next === 'happy') {
      setMoodKey((k) => k + 1);
    }
  };

  const lookAtTyping = (val: string) => {
    const progress = Math.min(1, val.length / 26);
    setLookTarget({ x: -0.65 + progress * 1.3, y: 0.72 });
    setOwlMood('typing');
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLoginError('');
    setRegError('');
    setOwlMood('idle');
    window.history.replaceState(null, '', next === 'login' ? '/login' : '/register');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const cleanId = loginIdentifier.trim();
    if (!cleanId || !loginPassword) {
      setLoginError('Vui lòng nhập đầy đủ tài khoản và mật khẩu');
      triggerMood('error');
      if (!cleanId) loginIdRef.current?.focus();
      else loginPwdRef.current?.focus();
      return;
    }
    setLoginSubmitting(true);
    try {
      const res = login(cleanId, loginPassword);
      if (!res.ok) {
        setLoginError(res.error ?? 'Không thể đăng nhập');
        triggerMood('error');
        return;
      }
      // Đồng bộ phiên cookie thật (HttpOnly) ngay khi đăng nhập để vào /settings không phải đăng nhập lại
      try {
        await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ login: cleanId, password: loginPassword }),
        });
      } catch {
        // Không chặn đăng nhập cục bộ nếu API tạm chưa kết nối
      }
      triggerMood('happy');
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
      setRegError('Vui lòng nhập đầy đủ tên đăng nhập, email, mật khẩu và tên hiển thị');
      triggerMood('error');
      if (!cleanUsername) regUsernameRef.current?.focus();
      else if (!cleanName) regNameRef.current?.focus();
      else if (!cleanEmail) regEmailRef.current?.focus();
      else regPwdRef.current?.focus();
      return;
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
      setRegError(
        'Tên đăng nhập gồm 3–32 ký tự chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang'
      );
      triggerMood('error');
      regUsernameRef.current?.focus();
      return;
    }
    if (cleanName.length > 50) {
      setRegError('Tên hiển thị tối đa 50 ký tự');
      triggerMood('error');
      regNameRef.current?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setRegError('Email không đúng định dạng');
      triggerMood('error');
      regEmailRef.current?.focus();
      return;
    }
    if (regPassword.length < 8) {
      setRegError('Mật khẩu phải có từ 8 ký tự trở lên');
      triggerMood('error');
      regPwdRef.current?.focus();
      return;
    }
    if (regPassword.length > 128) {
      setRegError('Mật khẩu tối đa 128 ký tự');
      triggerMood('error');
      regPwdRef.current?.focus();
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
        triggerMood('error');
        return;
      }
      setLoginIdentifier(cleanUsername);
      setLoginPassword('');
      setRegPassword('');
      switchMode('login');
      triggerMood('happy');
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
          className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-hairline bg-card text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)] transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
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
        <div ref={owlContainerRef} className="relative">
          <AuthOwlPeekHead
            eyesClosed={showPwd}
            lookTarget={lookTarget}
            mood={owlMood}
            moodKey={moodKey}
          />
          <AuthOwlPeekHands grippingTight={showPwd || owlMood === 'error'} />
          <div className="soft-card relative z-10 rounded-2xl p-5 pt-6 sm:p-6">
          <div
            className="relative mb-6 grid grid-cols-2 rounded-xl bg-raised border border-hairline p-1 select-none"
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
                'relative z-10 h-10 sm:h-9 rounded-lg text-sm font-medium transition-colors select-none cursor-pointer',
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
                'relative z-10 h-10 sm:h-9 rounded-lg text-sm font-medium transition-colors select-none cursor-pointer',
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
                  ref={loginIdRef}
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={loginIdentifier}
                  onFocus={() => lookAtTyping(loginIdentifier)}
                  onChange={(e) => {
                    setLoginIdentifier(e.target.value);
                    lookAtTyping(e.target.value);
                  }}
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
                    ref={loginPwdRef}
                    id="login-password"
                    name="password"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onFocus={() => setOwlMood('password')}
                    onBlur={() => setOwlMood('idle')}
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
                    {showPwd ? <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> : <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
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
                {loginSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
                {!loginSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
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
                    ref={regUsernameRef}
                    id="reg-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={regUsername}
                    onFocus={() => lookAtTyping(regUsername)}
                    onChange={(e) => {
                      setRegUsername(e.target.value);
                      lookAtTyping(e.target.value);
                    }}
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
                    ref={regNameRef}
                    id="reg-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    value={regName}
                    onFocus={() => lookAtTyping(regName)}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      lookAtTyping(e.target.value);
                    }}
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
                  ref={regEmailRef}
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={regEmail}
                  onFocus={() => lookAtTyping(regEmail)}
                  onChange={(e) => {
                    setRegEmail(e.target.value);
                    lookAtTyping(e.target.value);
                  }}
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
                    ref={regPwdRef}
                    id="reg-password"
                    name="password"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regPassword}
                    onFocus={() => setOwlMood('password')}
                    onBlur={() => setOwlMood('idle')}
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
                    {showPwd ? <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> : <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-position" className="mb-2 block text-xs font-medium text-ink-secondary">
                  Chức vụ trong CLB
                </label>
                <PositionSelect
                  id="reg-position"
                  name="position"
                  value={regPosition}
                  onChange={setRegPosition}
                  disabled={regSubmitting}
                  onFocus={() => setLookTarget({ x: 0, y: 0.9 })}
                />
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
                {regSubmitting ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
                {!regSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
              </Button>
            </form>
          )}
        </div>
        </div>

        {currentUser && (
          <p className="mt-5 text-center text-sm sm:text-xs text-ink-muted">
            <Link href="/" className="inline-flex min-h-10 items-center px-2 hover:text-ink-primary transition-colors">
              Quay lại Trang chủ CrowFlow
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
