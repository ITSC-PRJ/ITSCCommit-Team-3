'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Home,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  Shield,
  Sun,
} from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { cn } from '@/components/crowflow/utils';
import { CrowMascot } from '@/components/ui/CrowMascot';
import { CrowFlowWordmark } from '@/components/ui/CrowFlowWordmark';
import { Avatar, RoleBadge } from '@/components/ui/Badge';

interface DockItem {
  id: string;
  label: string;
  ariaLabel?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  href: string;
  active?: boolean;
  hasDot?: boolean;
}

function DockBar({
  items,
  placement,
}: {
  items: DockItem[];
  placement: 'top' | 'bottom';
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const [activePill, setActivePill] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const isBottom = placement === 'bottom';
  const activeIdx = items.findIndex((item) => item.active);

  useEffect(() => {
    const measure = () => {
      if (activeIdx < 0) {
        setActivePill((prev) => ({ ...prev, opacity: 0 }));
        return;
      }
      const target = itemRefs.current[activeIdx];
      const container = containerRef.current;
      if (!target || !container) return;
      const cRect = container.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      if (cRect.width === 0) return;
      setActivePill({
        left: tRect.left - cRect.left,
        width: tRect.width,
        opacity: 1,
      });
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeIdx, items.length]);

  return (
    <nav aria-label="Điều hướng chính" className="flex justify-center">
      <div
        ref={containerRef}
        className={cn(
          'dock-surface relative flex items-center rounded-full',
          isBottom ? 'gap-0.5 px-1.5 py-1.5' : 'gap-0.5 px-1.5 py-1.5'
        )}
      >
        {/* Sliding active highlight — moves only when an item is selected */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full bg-accent-soft border border-[var(--accent-border)] transition-[transform,width,opacity] duration-200 ease-calm"
          style={{
            width: `${activePill.width}px`,
            transform: `translate3d(${activePill.left}px, 0, 0)`,
            opacity: activePill.opacity,
          }}
        />

        {items.map((item, idx) => {
          const Icon = item.icon;

          const commonClass = cn(
            'relative z-10 inline-flex shrink-0 items-center justify-center rounded-full whitespace-nowrap transition-colors duration-150 ease-calm',
            isBottom
              ? 'flex-col gap-1 min-h-12 min-w-11 px-2 sm:px-3 py-1.5 text-xs font-medium leading-none'
              : 'flex-row gap-1 xl:gap-1.5 h-9 px-2 xl:px-2.5 text-xs font-medium',
            item.active
              ? 'text-accent'
              : 'text-ink-secondary hover:text-ink-primary',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
          );

          const inner = (
            <>
              <span className="relative inline-flex items-center justify-center shrink-0">
                <Icon className="h-4 w-4" strokeWidth={1.5} />
                {item.hasDot && !item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-accent"
                  />
                )}
              </span>

              <span>{item.label}</span>
            </>
          );

          return (
            <Link
              key={item.id}
              ref={(node) => {
                itemRefs.current[idx] = node;
              }}
              href={item.href}
              aria-label={item.ariaLabel ?? item.label}
              aria-current={item.active ? 'page' : undefined}
              className={commonClass}
            >
              {inner}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const {
    currentUser,
    isAdmin,
    theme,
    toggleTheme,
    messages,
    visibleProjects,
    logout,
  } = useAppStore();

  const [logoutOpen, setLogoutOpen] = useState(false);
  const logoutRef = useRef<HTMLDivElement>(null);

  const unreadCount = useMemo(() => {
    if (!currentUser) return 0;
    if (isAdmin) return messages.filter((m) => m.unread).length;
    const allowedCodes = new Set(visibleProjects.map((p) => p.code.toUpperCase()));
    return messages.filter(
      (m) => m.unread && (!m.projectCode || allowedCodes.has(m.projectCode.toUpperCase()))
    ).length;
  }, [messages, currentUser, isAdmin, visibleProjects]);

  const activeTabKey = useMemo(() => {
    if (pathname !== '/') return null;
    return searchParams.get('tab') === 'messages' ? 'messages' : 'home';
  }, [pathname, searchParams]);

  // Close logout popover on outside click or Escape
  useEffect(() => {
    if (!logoutOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (logoutRef.current && !logoutRef.current.contains(e.target as Node)) {
        setLogoutOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLogoutOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [logoutOpen]);

  const handleConfirmLogout = () => {
    setLogoutOpen(false);
    logout();
    router.push('/login');
  };

  const dockItems: DockItem[] = useMemo(() => {
    const list: DockItem[] = [
      {
        id: 'home',
        label: 'Trang chủ',
        icon: Home,
        href: '/',
        active: activeTabKey === 'home',
      },
      {
        id: 'messages',
        label: 'Tin nhắn',
        ariaLabel: unreadCount > 0 ? `Tin nhắn (${unreadCount})` : 'Tin nhắn',
        icon: MessageSquare,
        href: '/?tab=messages',
        active: activeTabKey === 'messages',
        hasDot: unreadCount > 0,
      },
    ];

    if (isAdmin) {
      list.push({
        id: 'admin',
        label: 'Quản lý',
        icon: Shield,
        href: '/admin',
        active: pathname.startsWith('/admin'),
      });
    }

    list.push({
      id: 'settings',
      label: 'Cài đặt',
      ariaLabel: 'Cài đặt tài khoản',
      icon: Settings,
      href: '/settings',
      active: pathname.startsWith('/settings'),
    });

    return list;
  }, [activeTabKey, unreadCount, isAdmin, pathname]);

  return (
    <>
      {/* Top Sticky Header: Brand | Desktop Centered Pill Dock | Right Utilities */}
      <header className="sticky top-0 z-40 bg-canvas border-b border-hairline">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-5 xl:px-8">
          <div className="flex h-14 md:h-16 items-center justify-between gap-2 xl:gap-3">
            {/* Left: Brand */}
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 sm:gap-2 shrink-0 focus-visible:rounded-lg"
            >
              <CrowMascot size={36} className="h-8 w-8 sm:h-9 sm:w-9" />
              <CrowFlowWordmark className="text-lg sm:text-xl md:text-2xl leading-none" />
            </Link>

            {/* Center: Desktop Labeled Pill Dock (moves to bottom on < lg) */}
            <div className="hidden lg:flex flex-1 justify-center">
              <DockBar items={dockItems} placement="top" />
            </div>

            {/* Right: Theme Toggle & Account / Sign in - Sign up / Two-step Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
                className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-hairline bg-card text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)] transition-colors duration-150"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>

              {currentUser ? (
                <>
                  <Link
                    href="/settings"
                    title="Cài đặt tài khoản"
                    className="inline-flex h-10 sm:h-9 items-center gap-2 rounded-full border border-hairline bg-card pl-1.5 pr-2 sm:pr-3 text-sm text-ink-primary hover:border-[var(--border-strong)] transition-colors"
                  >
                    <Avatar
                      name={currentUser.name}
                      color={currentUser.avatarColor}
                      avatarUrl={currentUser.avatarUrl}
                      size="xs"
                    />
                    <span className="hidden xl:inline max-w-[140px] truncate font-medium">
                      {currentUser.name}
                    </span>
                    <RoleBadge role={currentUser.role} />
                  </Link>

                  {/* Two-step Logout trigger + anchored "Đăng xuất" box */}
                  <div className="relative" ref={logoutRef}>
                    <button
                      type="button"
                      onClick={() => setLogoutOpen((o) => !o)}
                      aria-expanded={logoutOpen}
                      aria-haspopup="menu"
                      aria-label="Mở tùy chọn đăng xuất"
                      title="Đăng xuất"
                      className={cn(
                        'inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border transition-colors duration-150',
                        logoutOpen
                          ? 'border-[#dc2626]/40 dark:border-[#e5484d]/45 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 text-[#dc2626] dark:text-[#f29598]'
                          : 'border-hairline bg-card text-ink-secondary hover:border-[#dc2626]/35 dark:hover:border-[#e5484d]/40 hover:bg-[#dc2626]/10 dark:hover:bg-[#e5484d]/15 hover:text-[#dc2626] dark:hover:text-[#f29598]'
                      )}
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} />
                    </button>

                    {logoutOpen && (
                      <div
                        role="menu"
                        className="floating-panel absolute right-0 mt-2 z-50 w-40 rounded-xl p-1.5"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleConfirmLogout}
                          className="flex h-10 sm:h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#dc2626]/10 dark:bg-[#e5484d]/15 text-xs font-medium text-[#dc2626] dark:text-[#f29598] hover:bg-[#dc2626]/18 dark:hover:bg-[#e5484d]/25 transition-colors"
                        >
                          <LogOut className="h-4 w-4" strokeWidth={1.5} />
                          Đăng xuất
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="inline-flex h-10 sm:h-9 items-center rounded-full border border-hairline bg-card px-1 text-xs font-medium">
                  <Link
                    href="/login"
                    className="inline-flex h-8 sm:h-7 items-center rounded-full px-2.5 text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap"
                  >
                    Sign in
                  </Link>
                  <span className="text-ink-muted select-none" aria-hidden="true">
                    /
                  </span>
                  <Link
                    href="/register"
                    className="inline-flex h-8 sm:h-7 items-center rounded-full px-2.5 text-ink-primary hover:bg-raised transition-colors whitespace-nowrap"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Floating Pill Dock (moves to bottom on screens < lg) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 lg:hidden max-w-[calc(100vw-1rem)] pb-[env(safe-area-inset-bottom)]">
        <DockBar items={dockItems} placement="bottom" />
      </div>
    </>
  );
}
