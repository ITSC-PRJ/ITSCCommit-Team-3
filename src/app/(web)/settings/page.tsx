'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  User as UserIcon,
  Lock,
  Eye,
  EyeOff,
  Pipette,
  Check,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { CLUB_POSITIONS } from '@/components/crowflow/types';
import { Avatar, RoleBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';
import {
  CROW_BUDDY_EVENT,
  readCrowBuddyEnabled,
  writeCrowBuddyEnabled,
} from '@/components/ui/CrowPet';
import { ZaloLinkCard } from '@/components/crowflow/ZaloLinkCard';
import { cn } from '@/components/crowflow/utils';

const AVATAR_PRESETS = [
  '#5B5BD6',
  '#7C3AED',
  '#2563EB',
  '#0D9488',
  '#16A34A',
  '#E11D48',
];

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : '5B5BD6';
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
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export default function SettingsPage() {
  const {
    currentUser,
    updateProfile,
    changePassword,
    addToast,
  } = useAppStore();

  const [name, setName] = useState(currentUser?.name ?? '');
  const [email, setEmail] = useState(currentUser?.email ?? '');
  const [position, setPosition] = useState<string>(currentUser?.position ?? 'Ban Chuyên môn');
  const [avatarColor, setAvatarColor] = useState(currentUser?.avatarColor ?? '#5B5BD6');
  const [hexDraft, setHexDraft] = useState(currentUser?.avatarColor ?? '#5B5BD6');
  const [customPickerOpen, setCustomPickerOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl ?? '');
  const [profileError, setProfileError] = useState('');

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [crowBuddyEnabled, setCrowBuddyEnabled] = useState(true);

  useEffect(() => {
    setCrowBuddyEnabled(readCrowBuddyEnabled());
    const sync = () => setCrowBuddyEnabled(readCrowBuddyEnabled());
    window.addEventListener(CROW_BUDDY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CROW_BUDDY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const handleToggleCrowBuddy = () => {
    const next = !crowBuddyEnabled;
    setCrowBuddyEnabled(next);
    writeCrowBuddyEnabled(next);
    addToast({
      title: next ? 'Đã bật CrowBuddy' : 'Đã tắt CrowBuddy',
      description: next
        ? 'Linh vật quạ nhỏ đã xuất hiện ở góc màn hình'
        : 'Bạn có thể bật lại bất kỳ lúc nào trong Cài đặt',
      variant: 'info',
    });
  };

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const currentPwdRef = useRef<HTMLInputElement>(null);
  const newPwdRef = useRef<HTMLInputElement>(null);
  const confirmPwdRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!currentUser) return;
    setName(currentUser.name);
    setEmail(currentUser.email);
    setPosition(currentUser.position);
    setAvatarColor(currentUser.avatarColor);
    setHexDraft(currentUser.avatarColor);
    setAvatarUrl(currentUser.avatarUrl ?? '');
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="soft-card rounded-2xl p-8 text-center max-w-md mx-auto my-8 space-y-3">
        <h1 className="text-lg font-medium text-ink-primary">Chưa đăng nhập</h1>
        <p className="text-sm text-ink-secondary">
          Đăng nhập để xem cài đặt tài khoản
        </p>
      </div>
    );
  }

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    if (!name.trim()) {
      setProfileError('Vui lòng nhập họ tên');
      nameRef.current?.focus();
      return;
    }
    if (!email.includes('@')) {
      setProfileError('Email không hợp lệ');
      emailRef.current?.focus();
      return;
    }
    const res = updateProfile({ name, email, position, avatarColor, avatarUrl });
    if (!res.ok) setProfileError(res.error ?? 'Không thể cập nhật thông tin');
  };

  const handleChangePwd = (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (!currentPwd || !newPwd || !confirmPwd) {
      setPwdError('Vui lòng nhập đầy đủ các ô mật khẩu');
      if (!currentPwd) currentPwdRef.current?.focus();
      else if (!newPwd) newPwdRef.current?.focus();
      else confirmPwdRef.current?.focus();
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Xác nhận mật khẩu mới chưa khớp');
      confirmPwdRef.current?.focus();
      return;
    }
    const res = changePassword(currentPwd, newPwd);
    if (!res.ok) {
      setPwdError(res.error ?? 'Đổi mật khẩu thất bại');
      return;
    }
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-medium text-ink-primary">
          Cài đặt tài khoản
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Quản lý hồ sơ thành viên CLB ITSC và mật khẩu
        </p>
      </div>

      {/* Section 1: Profile */}
      <section className="soft-card rounded-3xl p-4 sm:p-6 space-y-5 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-raised border border-hairline">
              <UserIcon className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-medium text-ink-primary">Thông tin tài khoản</h2>
              <p className="text-xs text-ink-secondary">Hiển thị trên thẻ dự án, task và báo cáo</p>
            </div>
          </div>
          <RoleBadge role={currentUser.role} />
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <Avatar
              name={name || currentUser.name}
              color={avatarColor}
              avatarUrl={avatarUrl || undefined}
              size="lg"
              className="sm:mt-1"
            />
            <div className="space-y-3 flex-1 min-w-0">
              <p className="text-xs font-medium text-ink-secondary">Màu ảnh đại diện</p>
              <div className="flex flex-wrap items-center gap-2">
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
                        'inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full border border-white/15 transition-opacity duration-150',
                        selected
                          ? 'ring-2 ring-offset-2 ring-accent ring-offset-card opacity-100'
                          : 'opacity-85 hover:opacity-100 hover:ring-2 hover:ring-[var(--border-strong)] hover:ring-offset-2 hover:ring-offset-card'
                      )}
                      style={{ backgroundColor: hex }}
                    >
                      {selected && <Check className="h-3.5 w-3.5 text-white" strokeWidth={2} aria-hidden="true" />}
                    </button>
                  );
                })}

                <button
                  type="button"
                  aria-expanded={customPickerOpen}
                  onClick={() => setCustomPickerOpen((v) => !v)}
                  className={cn(
                    'inline-flex h-10 sm:h-8 items-center gap-2 rounded-full border px-3.5 sm:px-3 text-xs font-medium transition-colors',
                    customPickerOpen
                      ? 'border-[var(--accent-border)] bg-accent-soft text-accent'
                      : 'border-hairline bg-raised text-ink-secondary hover:border-[var(--border-strong)] hover:text-ink-primary'
                  )}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: avatarColor }}
                    aria-hidden="true"
                  />
                  <Pipette className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>Tự chọn</span>
                </button>
              </div>

              {customPickerOpen && (() => {
                const { h, s, l } = hexToHsl(avatarColor);
                const applyHsl = (nextH: number, nextS: number, nextL: number) => {
                  const nextHex = hslToHex(nextH, nextS, nextL);
                  setAvatarColor(nextHex);
                  setHexDraft(nextHex);
                };
                return (
                  <div className="floating-panel animate-fade-up rounded-xl p-4 space-y-4 max-w-md">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-8 w-8 rounded-lg border border-white/20 shrink-0"
                          style={{ backgroundColor: avatarColor }}
                        />
                        <div>
                          <p className="text-xs font-medium text-ink-primary">Tự chọn màu</p>
                          <p className="text-xs text-ink-muted">Kéo thanh màu hoặc nhập mã Hex</p>
                        </div>
                      </div>
                      <input
                        id="avatar-hex-input"
                        name="avatar-hex-input"
                        type="text"
                        maxLength={7}
                        autoComplete="off"
                        spellCheck={false}
                        value={hexDraft}
                        aria-label="Mã màu Hex"
                        onChange={(e) => {
                          const v = e.target.value.toUpperCase();
                          setHexDraft(v);
                          if (/^#[0-9A-F]{6}$/.test(v)) setAvatarColor(v);
                        }}
                        className="input-field h-10 sm:h-8 w-24 rounded-lg px-2.5 text-center font-mono text-sm sm:text-xs uppercase tabular-nums"
                      />
                    </div>

                    <div className="space-y-3">
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs text-ink-muted">
                          <span>Tông màu (Hue)</span>
                          <span className="font-mono tabular-nums">{h}°</span>
                        </div>
                        <input
                          id="avatar-hue"
                          name="avatar-hue"
                          type="range"
                          min={0}
                          max={360}
                          value={h}
                          onChange={(e) => applyHsl(Number(e.target.value), s, l)}
                          className="h-3 sm:h-2 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                          style={{
                            background:
                              'linear-gradient(90deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #5856d6, #af52de, #ff2d55, #ff3b30)',
                          }}
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs text-ink-muted">
                          <span>Độ bão hòa</span>
                          <span className="font-mono tabular-nums">{s}%</span>
                        </div>
                        <input
                          id="avatar-sat"
                          name="avatar-sat"
                          type="range"
                          min={15}
                          max={100}
                          value={s}
                          onChange={(e) => applyHsl(h, Number(e.target.value), l)}
                          className="h-3 sm:h-2 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                          style={{
                            background: `linear-gradient(90deg, hsl(${h}, 15%, ${l}%), hsl(${h}, 100%, ${l}%))`,
                          }}
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs text-ink-muted">
                          <span>Độ sáng</span>
                          <span className="font-mono tabular-nums">{l}%</span>
                        </div>
                        <input
                          id="avatar-light"
                          name="avatar-light"
                          type="range"
                          min={20}
                          max={75}
                          value={l}
                          onChange={(e) => applyHsl(h, s, Number(e.target.value))}
                          className="h-3 sm:h-2 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                          style={{
                            background: `linear-gradient(90deg, hsl(${h}, ${s}%, 20%), hsl(${h}, ${s}%, 50%), hsl(${h}, ${s}%, 75%))`,
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-name" className="mb-2 block text-xs font-medium text-ink-secondary">
                Họ tên
              </label>
              <input
                ref={nameRef}
                id="settings-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="settings-email" className="mb-2 block text-xs font-medium text-ink-secondary">
                Email
              </label>
              <input
                ref={emailRef}
                id="settings-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="settings-position" className="mb-2 block text-xs font-medium text-ink-secondary">
                Chức vụ trong CLB
              </label>
              <select
                id="settings-position"
                name="position"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              >
                {CLUB_POSITIONS.map((pos) => (
                  <option key={pos} value={pos} className="bg-card text-ink-primary">
                    {pos}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="settings-avatar-url" className="mb-2 block text-xs font-medium text-ink-secondary">
                URL ảnh đại diện (tùy chọn)
              </label>
              <input
                id="settings-avatar-url"
                name="avatarUrl"
                type="url"
                autoComplete="url"
                spellCheck={false}
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://…"
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              />
            </div>
          </div>

          {profileError && (
            <p role="alert" className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]">
              {profileError}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" variant="primary" className="w-full sm:w-auto">
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </section>

      {/* Section 2: Password */}
      <section className="soft-card rounded-3xl p-4 sm:p-6 space-y-5 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-raised border border-hairline">
              <Lock className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-medium text-ink-primary">Đổi mật khẩu</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPwd((v) => !v)}
            className="inline-flex h-10 sm:h-8 items-center gap-2 rounded-lg border border-hairline bg-raised px-3 text-xs text-ink-secondary hover:text-ink-primary"
          >
            {showPwd ? <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> : <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            {showPwd ? 'Ẩn' : 'Hiện'}
          </button>
        </div>

        <form onSubmit={handleChangePwd} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pwd-current" className="mb-2 block text-xs font-medium text-ink-secondary">
                Mật khẩu hiện tại
              </label>
              <input
                ref={currentPwdRef}
                id="pwd-current"
                name="currentPassword"
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pwd-new" className="mb-2 block text-xs font-medium text-ink-secondary">
                Mật khẩu mới
              </label>
              <input
                ref={newPwdRef}
                id="pwd-new"
                name="newPassword"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="Từ 8 đến 128 ký tự"
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pwd-confirm" className="mb-2 block text-xs font-medium text-ink-secondary">
                Xác nhận mật khẩu
              </label>
              <input
                ref={confirmPwdRef}
                id="pwd-confirm"
                name="confirmPassword"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              />
            </div>
          </div>

          {pwdError && (
            <p role="alert" className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]">
              {pwdError}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" variant="secondary" className="w-full sm:w-auto">
              Cập nhật mật khẩu
            </Button>
          </div>
        </form>
      </section>

      {/* Section 3: Zalo Link (Cách 3 — D5-B) */}
      <ZaloLinkCard />

      {/* Section 4: CrowBuddy */}
      <section className="soft-card rounded-3xl p-4 sm:p-6 space-y-4 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex items-center gap-3 border-b border-hairline pb-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised border border-hairline">
            <Sparkles className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-medium text-ink-primary">CrowBuddy</h2>
            <p className="text-xs text-ink-secondary">
              Linh vật quạ nhỏ đồng hành ở góc màn hình khi đã đăng nhập
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-ink-secondary">
            Tự động làm trò và chợp mắt ngẫu nhiên; nhấn vào quạ để xem làm trò hoặc kéo thả sang góc khác
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={crowBuddyEnabled}
            aria-label="Bật hoặc tắt pet CrowBuddy"
            onClick={handleToggleCrowBuddy}
            className="inline-flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card cursor-pointer"
          >
            <span className="text-xs font-medium text-ink-secondary whitespace-nowrap">
              {crowBuddyEnabled ? 'Đang bật' : 'Đang tắt'}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'relative inline-flex h-6 w-11 items-center rounded-full border transition-colors duration-150 ease-calm',
                crowBuddyEnabled
                  ? 'bg-accent border-accent'
                  : 'bg-raised border-[var(--border-strong)]'
              )}
            >
              <span
                className={cn(
                  'h-4 w-4 rounded-full bg-white dark:bg-[#0c0816] transition-transform duration-150 ease-calm',
                  crowBuddyEnabled ? 'translate-x-5' : 'translate-x-1'
                )}
              />
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
