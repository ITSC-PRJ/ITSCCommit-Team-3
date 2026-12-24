"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LogOut, MessageSquare, Moon, Settings, Shield, Sun } from "lucide-react";
import type { User } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/ThemeContext";
import { CrowMascot } from "@/components/CrowMascot";
import { CrowFlowWordmark } from "@/components/CrowFlowWordmark";
import { Avatar, RoleBadge } from "@/components/ui/Badge";
import { getUserUiPref } from "@/components/profilePrefs";

interface NavItem {
  id: string;
  label: string;
  ariaLabel?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  href: string;
  active: boolean;
}

function DockBar({ items, placement }: { items: NavItem[]; placement: "top" | "bottom" }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [activePill, setActivePill] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const isBottom = placement === "bottom";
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
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeIdx, items.length]);

  return (
    <nav aria-label="Điều hướng chính" className="flex justify-center">
      <div
        ref={containerRef}
        className="dock-surface relative flex items-center gap-0.5 rounded-full px-1.5 py-1.5"
      >
        <span
          aria-hidden="true"
          className="bg-accent-soft border-accent-token ease-calm pointer-events-none absolute bottom-1.5 left-0 top-1.5 rounded-full border transition-[transform,width,opacity] duration-200"
          style={{
            width: `${activePill.width}px`,
            transform: `translate3d(${activePill.left}px, 0, 0)`,
            opacity: activePill.opacity,
          }}
        />

        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              ref={(node) => {
                itemRefs.current[idx] = node;
              }}
              href={item.href}
              aria-label={item.ariaLabel ?? item.label}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "ease-calm relative z-10 inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full transition-colors duration-150",
                isBottom
                  ? "min-h-12 min-w-11 flex-col gap-1 px-2 sm:px-3 py-1.5 text-[11px] font-medium leading-none"
                  : "h-9 flex-row gap-1 xl:gap-1.5 px-2 xl:px-2.5 text-xs font-medium",
                item.active ? "text-accent-brand" : "text-ink-secondary hover:text-ink-primary",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

interface HeaderProps {
  user: User | null;
  onLogout?: () => void | Promise<void>;
}

export function Header({ user, onLogout }: HeaderProps) {
  const pathname = usePathname();
  const { theme, toggleTheme, avatarTick } = useTheme();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [avatarColor, setAvatarColor] = useState("#5B5BD6");
  const [avatarUrl, setAvatarUrl] = useState("");
  const logoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    const prefs = getUserUiPref(user.username);
    setAvatarColor(prefs.avatarColor);
    setAvatarUrl(prefs.avatarUrl ?? "");
  }, [user, avatarTick]);

  useEffect(() => {
    if (!logoutOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (logoutRef.current && !logoutRef.current.contains(e.target as Node)) {
        setLogoutOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLogoutOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [logoutOpen]);

  const navItems: NavItem[] = useMemo(() => {
    const list: NavItem[] = [
      {
        id: "home",
        label: "Trang chủ",
        icon: Home,
        href: "/",
        active: pathname === "/" || pathname.startsWith("/tasks/"),
      },
      {
        id: "messages",
        label: "Tin nhắn",
        icon: MessageSquare,
        href: "/messages",
        active: pathname.startsWith("/messages"),
      },
    ];
    if (user?.role === "admin") {
      list.push({
        id: "admin",
        label: "Quản lý",
        icon: Shield,
        href: "/admin",
        active: pathname.startsWith("/admin"),
      });
    }
    list.push({
      id: "settings",
      label: "Cài đặt",
      ariaLabel: "Cài đặt tài khoản",
      icon: Settings,
      href: "/settings",
      active: pathname.startsWith("/settings"),
    });
    return list;
  }, [pathname, user?.role]);

  const handleConfirmLogout = async () => {
    if (!onLogout) return;
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  return (
    <>
      <header className="bg-canvas border-hairline sticky top-0 z-40 border-b">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-5 xl:px-8">
          <div className="flex h-14 items-center justify-between gap-2 md:h-16 xl:gap-3">
            <Link href="/" className="inline-flex shrink-0 items-center gap-2 focus-visible:rounded-lg">
              <CrowMascot size={36} className="h-9 w-9" />
              <CrowFlowWordmark className="text-xl leading-none md:text-2xl" />
            </Link>

            <div className="hidden flex-1 justify-center lg:flex">
              <DockBar items={navItems} placement="top" />
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
                title={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
                className="border-hairline bg-card-solid hover:border-strong-token inline-flex h-9 w-9 items-center justify-center rounded-full border text-ink-secondary transition-colors duration-150 hover:text-ink-primary"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>

              {user ? (
                <>
                  <Link
                    href="/settings"
                    title="Cài đặt tài khoản"
                    className="border-hairline bg-card-solid hover:border-strong-token inline-flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-2.5 text-sm text-ink-primary transition-colors sm:pr-3"
                  >
                    <Avatar
                      name={user.displayName}
                      color={avatarColor}
                      avatarUrl={avatarUrl || undefined}
                      size="xs"
                    />
                    <span className="hidden max-w-[140px] truncate font-medium xl:inline">
                      {user.displayName}
                    </span>
                    <RoleBadge role={user.role} />
                  </Link>

                  <div className="relative" ref={logoutRef}>
                    <button
                      type="button"
                      onClick={() => setLogoutOpen((o) => !o)}
                      aria-expanded={logoutOpen}
                      aria-haspopup="menu"
                      aria-label="Mở tùy chọn đăng xuất"
                      title="Đăng xuất"
                      className={cn(
                        "inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-150",
                        logoutOpen
                          ? "border-[#dc2626]/40 bg-[#dc2626]/10 text-[#dc2626] dark:border-[#e5484d]/45 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
                          : "border-hairline bg-card-solid text-ink-secondary hover:border-[#dc2626]/35 hover:bg-[#dc2626]/10 hover:text-[#dc2626] dark:hover:border-[#e5484d]/40 dark:hover:bg-[#e5484d]/15 dark:hover:text-[#fca5a5]"
                      )}
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} />
                    </button>

                    {logoutOpen && (
                      <div role="menu" className="floating-panel absolute right-0 z-50 mt-2 w-40 rounded-xl p-1.5">
                        <button
                          type="button"
                          role="menuitem"
                          disabled={loggingOut}
                          onClick={handleConfirmLogout}
                          className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#dc2626]/10 text-xs font-medium text-[#b91c1c] transition-colors hover:bg-[#dc2626]/15 disabled:opacity-50 dark:bg-[#e5484d]/15 dark:text-[#fca5a5] dark:hover:bg-[#e5484d]/25"
                        >
                          <LogOut className="h-4 w-4" strokeWidth={1.5} />
                          {loggingOut ? "Đang thoát..." : "Đăng xuất"}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="border-hairline bg-card-solid inline-flex h-9 items-center rounded-full border px-1 text-xs font-medium">
                  <Link
                    href="/login"
                    className="inline-flex h-7 items-center whitespace-nowrap rounded-full px-2.5 text-ink-secondary transition-colors hover:text-ink-primary"
                  >
                    Sign in
                  </Link>
                  <span className="select-none text-ink-muted" aria-hidden="true">
                    /
                  </span>
                  <Link
                    href="/register"
                    className="hover:bg-raised inline-flex h-7 items-center whitespace-nowrap rounded-full px-2.5 text-ink-primary transition-colors"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="fixed bottom-4 left-1/2 z-50 max-w-[calc(100vw-1rem)] -translate-x-1/2 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <DockBar items={navItems} placement="bottom" />
      </div>
    </>
  );
}
