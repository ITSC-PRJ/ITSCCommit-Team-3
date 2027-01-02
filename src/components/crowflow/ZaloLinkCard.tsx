'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Link2,
  RefreshCw,
  ShieldCheck,
  Unlink,
  AlertTriangle,
} from 'lucide-react';
import type { ApiResponse, User } from '@/contracts/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/CrowButton';

interface LinkCodeState {
  code: string;
  expiresAt: string;
  createdAtMs: number;
}

const POLL_INTERVAL_MS = 5000;
const DEFAULT_TTL_MS = 10 * 60 * 1000;

function maskZaloId(zaloId: string): string {
  const clean = zaloId.trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

function formatVietnamTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hourCycle: 'h23',
  }).format(new Date(ts));
}

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function extractErrorMessage(
  status: number,
  payload: ApiResponse<unknown> | null,
  context: 'me' | 'login' | 'create' | 'unlink'
): string {
  if (payload && !payload.ok && payload.error?.message) {
    return payload.error.message;
  }
  if (status === 403) {
    return 'Chỉ admin được hủy liên kết của tài khoản khác.';
  }
  if (status === 500 && context === 'create') {
    return 'Chức năng liên kết Zalo chưa được cấu hình secret trên máy chủ.';
  }
  if (status === 401) {
    return context === 'login'
      ? 'Sai tên đăng nhập hoặc mật khẩu.'
      : 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.';
  }
  return 'Không thể kết nối, vui lòng thử lại.';
}

async function readJsonSafe<T>(res: Response): Promise<ApiResponse<T> | null> {
  try {
    return (await res.json()) as ApiResponse<T>;
  } catch {
    return null;
  }
}

export function ZaloLinkCard() {
  const [authState, setAuthState] = useState<'loading' | 'unauthenticated' | 'authenticated'>(
    'loading'
  );
  const [apiUser, setApiUser] = useState<User | null>(null);

  const [loginValue, setLoginValue] = useState('');
  const [passwordValue, setPasswordValue] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  const [linkCode, setLinkCode] = useState<LinkCodeState | null>(null);
  const [creatingCode, setCreatingCode] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const copyTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const fetchMe = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setError('');
    }
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      const payload = await readJsonSafe<{ user: User }>(res);
      if (!mountedRef.current) return null;

      if (res.status === 401) {
        setApiUser(null);
        setAuthState('unauthenticated');
        setLinkCode(null);
        setConfirmUnlink(false);
        return null;
      }

      if (!res.ok || !payload || !payload.ok) {
        if (!opts?.silent) {
          setError(extractErrorMessage(res.status, payload, 'me'));
        }
        setAuthState((prev) => (prev === 'loading' ? 'unauthenticated' : prev));
        return null;
      }

      const nextUser = payload.data.user;
      setApiUser(nextUser);
      setAuthState('authenticated');
      if (nextUser.zaloId.trim() !== '') {
        setLinkCode(null);
        setConfirmUnlink(false);
      }
      return nextUser;
    } catch {
      if (!mountedRef.current) return null;
      if (!opts?.silent) {
        setError('Không thể kết nối, vui lòng thử lại.');
      }
      setAuthState((prev) => (prev === 'loading' ? 'unauthenticated' : prev));
      return null;
    }
  }, []);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe]);

  const isLinked = Boolean(apiUser && apiUser.zaloId.trim() !== '');
  const expiresAtMs = linkCode ? Date.parse(linkCode.expiresAt) : NaN;
  const remainingMs = Number.isNaN(expiresAtMs) ? 0 : Math.max(0, expiresAtMs - nowMs);
  const isCodeExpired = Boolean(linkCode && remainingMs <= 0);
  const totalDurationMs = linkCode && !Number.isNaN(expiresAtMs)
    ? Math.max(1000, expiresAtMs - linkCode.createdAtMs)
    : DEFAULT_TTL_MS;
  const remainingPercent = Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100));
  const isUrgent = !isCodeExpired && remainingMs <= 2 * 60 * 1000;

  // Live countdown while a link code is displayed
  useEffect(() => {
    if (!linkCode || isLinked) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [linkCode, isLinked]);

  // Auto-poll GET /api/auth/me every 5s while waiting for the user to message the bot
  useEffect(() => {
    if (authState !== 'authenticated' || !linkCode || isLinked || isCodeExpired) {
      return;
    }
    const id = window.setInterval(async () => {
      const updated = await fetchMe({ silent: true });
      if (updated && updated.zaloId.trim() !== '') {
        setNotice('Liên kết Zalo thành công.');
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [authState, linkCode, isLinked, isCodeExpired, fetchMe]);

  const handleVerifyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanLogin = loginValue.trim();
    if (!cleanLogin || !passwordValue) {
      setError('Vui lòng nhập đầy đủ username/email và mật khẩu.');
      return;
    }

    setLoginLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: cleanLogin, password: passwordValue }),
      });
      const payload = await readJsonSafe<{ user: User }>(res);
      if (!mountedRef.current) return;

      if (!res.ok || !payload || !payload.ok) {
        setError(extractErrorMessage(res.status, payload, 'login'));
        return;
      }

      setApiUser(payload.data.user);
      setAuthState('authenticated');
      setPasswordValue('');
      setLoginValue('');
      setNotice('Đã xác minh tài khoản hệ thống.');
    } catch {
      if (!mountedRef.current) return;
      setError('Không thể kết nối, vui lòng thử lại.');
    } finally {
      if (mountedRef.current) setLoginLoading(false);
    }
  };

  const handleCreateCode = async () => {
    setError('');
    setNotice('');
    setCopyError('');
    setCopied(false);
    setCreatingCode(true);

    try {
      const res = await fetch('/api/zalo/link', {
        method: 'POST',
        credentials: 'include',
      });
      const payload = await readJsonSafe<{ code: string; expiresAt: string }>(res);
      if (!mountedRef.current) return;

      if (res.status === 401) {
        setApiUser(null);
        setAuthState('unauthenticated');
        setLinkCode(null);
        setError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
        return;
      }

      if (!res.ok || !payload || !payload.ok) {
        setError(extractErrorMessage(res.status, payload, 'create'));
        return;
      }

      const createdNow = Date.now();
      setLinkCode({
        code: payload.data.code,
        expiresAt: payload.data.expiresAt,
        createdAtMs: createdNow,
      });
      setNowMs(createdNow);
    } catch {
      if (!mountedRef.current) return;
      setError('Không thể kết nối, vui lòng thử lại.');
    } finally {
      if (mountedRef.current) setCreatingCode(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setNotice('');
    try {
      const updated = await fetchMe();
      if (updated && updated.zaloId.trim() !== '') {
        setNotice('Trạng thái đã cập nhật: Đã liên kết Zalo.');
      } else if (updated) {
        setNotice('Chưa ghi nhận liên kết Zalo mới.');
      }
    } finally {
      if (mountedRef.current) setRefreshing(false);
    }
  };

  const handleCopyCommand = async () => {
    if (!linkCode) return;
    setCopyError('');
    const command = `link ${linkCode.code}`;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(command);
      if (!mountedRef.current) return;
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setCopied(false);
      }, 2000);
    } catch {
      if (!mountedRef.current) return;
      setCopyError('Trình duyệt chặn tự động sao chép. Vui lòng bôi đen và copy thủ công.');
    }
  };

  const handleUnlink = async () => {
    setError('');
    setNotice('');
    setUnlinking(true);
    try {
      const res = await fetch('/api/zalo/link', {
        method: 'DELETE',
        credentials: 'include',
      });
      const payload = await readJsonSafe<{ user: User }>(res);
      if (!mountedRef.current) return;

      if (res.status === 401) {
        setApiUser(null);
        setAuthState('unauthenticated');
        setLinkCode(null);
        setConfirmUnlink(false);
        setError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
        return;
      }

      if (!res.ok || !payload || !payload.ok) {
        setError(extractErrorMessage(res.status, payload, 'unlink'));
        return;
      }

      setConfirmUnlink(false);
      setLinkCode(null);
      setApiUser(payload.data.user);
      setNotice('Đã hủy liên kết Zalo.');
      await fetchMe({ silent: true });
    } catch {
      if (!mountedRef.current) return;
      setError('Không thể kết nối, vui lòng thử lại.');
    } finally {
      if (mountedRef.current) setUnlinking(false);
    }
  };

  return (
    <section
      id="zalo-link-section"
      className="soft-card scroll-mt-24 rounded-3xl p-4 sm:p-6 space-y-5 transition-colors hover:border-[var(--border-strong)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised border border-hairline">
            <Link2 className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-medium text-ink-primary">Liên kết Zalo</h2>
            <p className="text-xs text-ink-secondary">
              Lấy mã xác thực 10 phút để gắn tài khoản Zalo với CrowFlow
            </p>
          </div>
        </div>

        {authState === 'authenticated' && (
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
              isLinked
                ? 'border-[#16a34a]/35 dark:border-[#4cc38a]/40 bg-[#16a34a]/12 dark:bg-[#4cc38a]/15 text-[#15803d] dark:text-[#7ee2b0]'
                : 'border-hairline bg-raised text-ink-secondary'
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full shrink-0',
                isLinked ? 'bg-[#16a34a] dark:bg-[#4cc38a]' : 'bg-[var(--text-muted)]'
              )}
            />
            {isLinked ? 'Đã liên kết' : 'Chưa liên kết'}
          </span>
        )}
      </div>

      {authState === 'loading' && (
        <p className="text-sm text-ink-secondary" role="status">
          Đang tải…
        </p>
      )}

      {authState === 'unauthenticated' && (
        <div className="space-y-4">
          <p className="text-sm text-ink-secondary">
            Đăng nhập xác minh để liên kết với tài khoản trên hệ thống
          </p>

          <form onSubmit={handleVerifyLogin} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="zalo-verify-login"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Username hoặc email
                </label>
                <input
                  id="zalo-verify-login"
                  name="zaloVerifyLogin"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={loginValue}
                  onChange={(e) => setLoginValue(e.target.value)}
                  disabled={loginLoading}
                  placeholder="vd: dung hoặc dung@itsc.edu.vn…"
                  className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="zalo-verify-password"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="zalo-verify-password"
                    name="zaloVerifyPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={passwordValue}
                    onChange={(e) => setPasswordValue(e.target.value)}
                    disabled={loginLoading}
                    placeholder="Nhập mật khẩu…"
                    className="input-field h-11 sm:h-10 w-full rounded-lg pl-3 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink-muted">
                Chưa có tài khoản trên hệ thống?{' '}
                <Link href="/register" className="font-medium text-accent hover:underline">
                  Đăng ký ngay
                </Link>
              </p>
              <Button
                type="submit"
                variant="primary"
                loading={loginLoading}
                className="w-full sm:w-auto"
              >
                {loginLoading ? 'Đang đăng nhập…' : 'Đăng nhập'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {authState === 'authenticated' && apiUser && (
        <div className="space-y-4">
          {/* Verified backend account info */}
          <div className="rounded-2xl border border-hairline bg-raised/50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-accent"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-primary truncate">
                  {apiUser.displayName}{' '}
                  <span translate="no" className="font-mono text-xs font-normal text-ink-muted">
                    (@{apiUser.username})
                  </span>
                </p>
                <p className="text-xs text-ink-secondary">
                  Quyền trên hệ thống:{' '}
                  <span className="font-medium text-ink-primary">
                    {apiUser.role === 'admin' ? 'Admin' : 'Member'}
                  </span>
                  {isLinked && (
                    <>
                      {' · '}Zalo ID:{' '}
                      <span className="font-mono text-ink-primary tabular-nums">
                        {maskZaloId(apiUser.zaloId)}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={refreshing}
              onClick={handleRefresh}
              className="w-full sm:w-auto"
            >
              {!refreshing && (
                <RefreshCw className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
              )}
              Làm mới trạng thái
            </Button>
          </div>

          {!isLinked ? (
            <div className="space-y-4">
              {/* 2-step guide */}
              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-ink-secondary">
                <li className="rounded-xl border border-hairline bg-raised/30 px-3 py-2 leading-relaxed">
                  <span className="font-mono font-medium text-accent">1.</span> Bấm{' '}
                  <strong className="font-medium text-ink-primary">Tạo mã liên kết</strong>{' '}
                  và nhấn <strong className="font-medium text-ink-primary">Sao chép</strong>
                </li>
                <li className="rounded-xl border border-hairline bg-raised/30 px-3 py-2 leading-relaxed">
                  <span className="font-mono font-medium text-accent">2.</span> Mở chat riêng bot CrowFlow và dán gửi lệnh
                </li>
              </ol>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  loading={creatingCode}
                  onClick={handleCreateCode}
                  className="w-full sm:w-auto"
                >
                  {creatingCode ? 'Đang tạo mã…' : linkCode ? 'Tạo mã mới' : 'Tạo mã liên kết'}
                </Button>
              </div>

              {linkCode && (
                <div className="rounded-2xl border border-[var(--accent-border)] bg-accent-soft/40 p-4 space-y-3 min-w-0">
                  {/* Prominent 10-minute countdown timer */}
                  <div
                    role="timer"
                    aria-live="off"
                    className={cn(
                      'rounded-xl border bg-card p-3 space-y-2',
                      isCodeExpired
                        ? 'border-[#dc2626]/40 dark:border-[#e5484d]/45'
                        : isUrgent
                        ? 'border-amber-500/45'
                        : 'border-[var(--accent-border)]'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
                        <Clock
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isCodeExpired
                              ? 'text-[#b91c1c] dark:text-[#f29598]'
                              : isUrgent
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-accent'
                          )}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        {isCodeExpired ? 'Mã đã hết hạn — bấm Tạo mã mới' : 'Thời gian hiệu lực còn lại'}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-lg border px-2.5 py-1 font-mono text-base sm:text-lg font-semibold leading-none tabular-nums',
                          isCodeExpired
                            ? 'border-[#dc2626]/35 bg-[#dc2626]/10 text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#f29598]'
                            : isUrgent
                            ? 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                            : 'border-[var(--accent-border)] bg-accent-soft text-accent'
                        )}
                      >
                        {formatCountdown(remainingMs)}
                      </span>
                    </div>

                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-raised"
                      aria-hidden="true"
                    >
                      <div
                        className={cn(
                          'h-full w-full origin-left rounded-full transition-[transform,background-color] duration-1000 ease-linear',
                          isCodeExpired
                            ? 'bg-[#dc2626] dark:bg-[#e5484d]'
                            : isUrgent
                            ? 'bg-amber-500'
                            : 'bg-accent'
                        )}
                        style={{ transform: `scaleX(${remainingPercent / 100})` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span>Hết hạn lúc {formatVietnamTime(linkCode.expiresAt)}</span>
                      {!isCodeExpired && <span>Tự kiểm tra liên kết mỗi 5 giây</span>}
                    </div>
                  </div>

                  <div className="space-y-2 min-w-0">
                    <span className="block text-xs font-medium text-ink-primary">
                      Gửi lệnh sau cho bot trong chat riêng:
                    </span>
                    <div className="rounded-xl border border-hairline bg-card px-3 py-2 min-w-0">
                      <code
                        translate="no"
                        className="block w-full select-all break-all font-mono text-xs leading-relaxed text-ink-primary"
                      >
                        link {linkCode.code}
                      </code>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleCopyCommand}
                      disabled={isCodeExpired}
                      className="w-full sm:w-auto"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#16a34a] dark:text-[#4cc38a]" strokeWidth={1.5} aria-hidden="true" />
                          Đã sao chép
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                          Sao chép
                        </>
                      )}
                    </Button>
                  </div>

                  {copyError && (
                    <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#f29598]">
                      {copyError}
                    </p>
                  )}

                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-ink-primary">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">
                      Chỉ bạn được giữ mã này. Hãy mở chat riêng với bot CrowFlow và gửi đúng nội dung{' '}
                      <code className="font-mono">link &lt;mã&gt;</code> từ Zalo của chính bạn. Không gửi nhờ người khác, không dán mã vào nhóm.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-ink-secondary leading-relaxed">
                Hủy chỉ gỡ liên kết Zalo, không thay đổi quyền trên Sheet. Muốn đổi số Zalo: hủy liên kết cũ rồi mới tạo mã mới.
              </p>

              {!confirmUnlink ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setConfirmUnlink(true);
                  }}
                  className="w-full sm:w-auto text-[#b91c1c] dark:text-[#f29598] hover:border-[#dc2626]/40 dark:hover:border-[#e5484d]/45"
                >
                  <Unlink className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  Hủy liên kết Zalo
                </Button>
              ) : (
                <div className="rounded-2xl border border-[#dc2626]/30 dark:border-[#e5484d]/35 bg-[#dc2626]/10 dark:bg-[#e5484d]/12 p-4 space-y-3">
                  <p className="text-xs font-medium text-ink-primary">
                    Bạn chắc chắn muốn hủy liên kết Zalo khỏi tài khoản @{apiUser.username}?
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={unlinking}
                      onClick={handleUnlink}
                      className="flex-1 sm:flex-initial bg-[#dc2626] dark:bg-[#e5484d] text-white hover:opacity-95 border-transparent"
                    >
                      {unlinking ? 'Đang hủy…' : 'Xác nhận hủy'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={unlinking}
                      onClick={() => setConfirmUnlink(false)}
                      className="flex-1 sm:flex-initial"
                    >
                      Giữ lại
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {notice && (
            <p
              role="status"
              className="rounded-lg border border-[#16a34a]/25 dark:border-[#4cc38a]/30 bg-[#16a34a]/10 dark:bg-[#4cc38a]/12 px-3 py-2 text-xs text-[#15803d] dark:text-[#7ee2b0]"
            >
              {notice}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]"
            >
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
