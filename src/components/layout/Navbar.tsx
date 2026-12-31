'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { cn, isMessageUnreadForUser } from '@/components/crowflow/utils';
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
  onSelect,
  onNavigate,
}: {
  items: DockItem[];
  placement: 'top' | 'bottom';
  onSelect?: (id: string) => void;
  onNavigate?: (item: DockItem) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const hoverWasVisibleRef = useRef(false);
  const lastContainerWidthRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    dragging: boolean;
    pointerId: number | null;
    startX: number;
    grabOffset: number;
    overIdx: number;
  }>({
    active: false,
    dragging: false,
    pointerId: null,
    startX: 0,
    grabOffset: 0,
    overIdx: -1,
  });

  const springRef = useRef({
    x: 0,
    vx: 0,
    targetX: 0,
    w: 0,
    vw: 0,
    targetW: 0,
    scale: 1,
    vScale: 0,
    targetScale: 1,
    initialized: false,
    lastTime: 0,
  });

  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const [hoverPill, setHoverPill] = useState<{
    left: number;
    width: number;
    opacity: number;
    instant: boolean;
  }>({
    left: 0,
    width: 0,
    opacity: 0,
    instant: true,
  });

  const isBottom = placement === 'bottom';
  const activeIdx = items.findIndex((item) => item.active);

  const activeIdxRef = useRef(activeIdx);
  activeIdxRef.current = activeIdx;
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const measureIdx = useCallback((idx: number) => {
    const target = itemRefs.current[idx];
    const container = containerRef.current;
    if (!target || !container) return null;
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    if (cRect.width === 0 || tRect.width === 0) return null;
    return {
      left: tRect.left - cRect.left,
      width: tRect.width,
    };
  }, []);

  const applyPillTransform = useCallback((x: number, w: number, scale: number, vx: number) => {
    const el = pillRef.current;
    if (!el) return;
    const speed = Math.abs(vx);
    const stretch = Math.min(0.15, speed * 0.00014);
    const sx = scale * (1 + stretch);
    const sy = scale * (1 - stretch * 0.42);
    el.style.width = `${w.toFixed(2)}px`;
    el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  }, []);

  const startSpring = useCallback(() => {
    const el = pillRef.current;
    const s = springRef.current;
    if (!el || !s.initialized) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      s.x = s.targetX;
      s.w = s.targetW;
      s.scale = s.targetScale;
      s.vx = 0;
      s.vw = 0;
      s.vScale = 0;
      applyPillTransform(s.x, s.w, s.scale, 0);
      el.style.willChange = '';
      return;
    }

    if (rafRef.current !== null) return;

    el.style.willChange = 'transform';
    s.lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - s.lastTime) / 1000));
      s.lastTime = now;

      // Velocity-preserving iOS Liquid Glass springs
      const ax = 380 * (s.targetX - s.x) - 26 * s.vx;
      const aw = 380 * (s.targetW - s.w) - 28 * s.vw;
      const as = 460 * (s.targetScale - s.scale) - 24 * s.vScale;

      s.vx += ax * dt;
      s.x += s.vx * dt;

      s.vw += aw * dt;
      s.w += s.vw * dt;

      s.vScale += as * dt;
      s.scale += s.vScale * dt;

      const settled =
        Math.abs(s.targetX - s.x) < 0.15 &&
        Math.abs(s.vx) < 0.6 &&
        Math.abs(s.targetW - s.w) < 0.15 &&
        Math.abs(s.vw) < 0.6 &&
        Math.abs(s.targetScale - s.scale) < 0.002 &&
        Math.abs(s.vScale) < 0.01;

      if (settled) {
        s.x = s.targetX;
        s.w = s.targetW;
        s.scale = s.targetScale;
        s.vx = 0;
        s.vw = 0;
        s.vScale = 0;
        applyPillTransform(s.x, s.w, s.scale, 0);
        if (pillRef.current) pillRef.current.style.willChange = '';
        rafRef.current = null;
        return;
      }

      applyPillTransform(s.x, s.w, s.scale, s.vx);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [applyPillTransform]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (dragStateRef.current.dragging) return;
    const el = pillRef.current;
    const container = containerRef.current;
    if (!el || !container) return;

    if (activeIdx < 0) {
      el.style.opacity = '0';
      return;
    }

    const rect = measureIdx(activeIdx);
    if (!rect) return;

    const s = springRef.current;
    if (!s.initialized) {
      s.x = rect.left;
      s.w = rect.width;
      s.targetX = rect.left;
      s.targetW = rect.width;
      s.scale = 1;
      s.targetScale = 1;
      s.vx = 0;
      s.vw = 0;
      s.vScale = 0;
      s.initialized = true;
      lastContainerWidthRef.current = container.getBoundingClientRect().width;
      applyPillTransform(s.x, s.w, s.scale, 0);
      el.style.opacity = '1';
      return;
    }

    s.targetX = rect.left;
    s.targetW = rect.width;
    s.targetScale = 1;
    el.style.opacity = '1';
    startSpring();
  }, [activeIdx, items.length, measureIdx, applyPillTransform, startSpring]);

  // Empty deps: ResizeObserver must NEVER tear down/re-fire on tab change
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const syncOnContainerResize = () => {
      const cRect = container.getBoundingClientRect();
      if (cRect.width === 0) return;
      if (Math.abs(cRect.width - lastContainerWidthRef.current) <= 1) return;
      lastContainerWidthRef.current = cRect.width;

      const idx = activeIdxRef.current;
      const el = pillRef.current;
      if (idx < 0 || !el || dragStateRef.current.dragging) return;

      const rect = measureIdx(idx);
      if (!rect) return;

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const s = springRef.current;
      s.x = rect.left;
      s.w = rect.width;
      s.targetX = rect.left;
      s.targetW = rect.width;
      s.vx = 0;
      s.vw = 0;
      s.scale = 1;
      s.targetScale = 1;
      s.vScale = 0;
      s.initialized = true;
      applyPillTransform(s.x, s.w, s.scale, 0);
      el.style.opacity = '1';
      el.style.willChange = '';
    };

    window.addEventListener('resize', syncOnContainerResize);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncOnContainerResize);
      observer.observe(container);
    }

    return () => {
      window.removeEventListener('resize', syncOnContainerResize);
      observer?.disconnect();
    };
  }, [measureIdx, applyPillTransform]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const container = containerRef.current;
    if (!container) return;

    const cRect = container.getBoundingClientRect();
    const relX = e.clientX - cRect.left;
    const s = springRef.current;
    const pillCenter = s.x + s.w / 2;
    const halfW = s.w / 2;
    const grabOffset = Math.max(-halfW, Math.min(halfW, relX - pillCenter));

    dragStateRef.current = {
      active: true,
      dragging: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      grabOffset,
      overIdx: activeIdxRef.current,
    };

    // Subtle press squish if touching the active droplet directly
    if (s.initialized && activeIdxRef.current >= 0) {
      const activeRect = measureIdx(activeIdxRef.current);
      if (activeRect && relX >= activeRect.left && relX <= activeRect.left + activeRect.width) {
        s.targetScale = 0.96;
        startSpring();
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || e.pointerId !== drag.pointerId) return;

    const container = containerRef.current;
    if (!container) return;

    if (!drag.dragging && Math.abs(e.clientX - drag.startX) >= 6) {
      drag.dragging = true;
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported/unavailable
      }
      pillRef.current?.setAttribute('data-dragging', 'true');
      hoverWasVisibleRef.current = false;
      setHoverPill((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0, instant: false }));
      springRef.current.targetScale = 1.07;
    }

    if (!drag.dragging) return;

    const cRect = container.getBoundingClientRect();
    const relX = e.clientX - cRect.left;
    const rects = itemsRef.current.map((_, idx) => measureIdx(idx));
    const validRects = rects.filter((r): r is { left: number; width: number } => r !== null);
    if (validRects.length === 0) return;

    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;
    rects.forEach((r, idx) => {
      if (!r) return;
      const dist = Math.abs(relX - (r.left + r.width / 2));
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    const closestRect = rects[closestIdx] ?? validRects[0];
    const minLeft = validRects[0].left;
    const lastRect = validRects[validRects.length - 1];
    const maxLeft = lastRect.left + lastRect.width - closestRect.width;

    const desiredLeft = relX - closestRect.width / 2;
    let clampedLeft = desiredLeft;
    if (desiredLeft < minLeft) {
      clampedLeft = minLeft + (desiredLeft - minLeft) * 0.22;
    } else if (desiredLeft > maxLeft) {
      clampedLeft = maxLeft + (desiredLeft - maxLeft) * 0.22;
    }

    const s = springRef.current;
    if (!s.initialized) {
      s.x = clampedLeft;
      s.w = closestRect.width;
      s.initialized = true;
    }
    s.targetX = clampedLeft;
    s.targetW = closestRect.width;
    s.targetScale = 1.07;
    if (pillRef.current) pillRef.current.style.opacity = '1';
    startSpring();

    if (closestIdx !== drag.overIdx) {
      drag.overIdx = closestIdx;
      setScrubIdx(closestIdx);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, shouldNavigate: boolean) => {
    const drag = dragStateRef.current;
    if (!drag.active || e.pointerId !== drag.pointerId) return;

    const container = containerRef.current;
    const wasDragging = drag.dragging;
    drag.active = false;
    drag.dragging = false;
    drag.pointerId = null;

    if (container && wasDragging) {
      try {
        if (container.hasPointerCapture(e.pointerId)) {
          container.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if capture was already released
      }
    }

    pillRef.current?.setAttribute('data-dragging', 'false');
    const s = springRef.current;
    s.targetScale = 1;

    if (!wasDragging) {
      startSpring();
      return;
    }

    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    // Subtle velocity flick projection for natural iOS inertia
    const projectedCenter = s.x + s.w / 2 + s.vx * 0.045;
    let finalIdx = Math.max(0, activeIdxRef.current);
    let minDist = Number.POSITIVE_INFINITY;
    itemsRef.current.forEach((_, idx) => {
      const r = measureIdx(idx);
      if (!r) return;
      const dist = Math.abs(projectedCenter - (r.left + r.width / 2));
      if (dist < minDist) {
        minDist = dist;
        finalIdx = idx;
      }
    });

    const finalRect = measureIdx(finalIdx);
    if (finalRect) {
      s.targetX = finalRect.left;
      s.targetW = finalRect.width;
    }
    setScrubIdx(null);
    startSpring();

    const targetItem = itemsRef.current[finalIdx];
    if (shouldNavigate && targetItem) {
      onNavigate?.(targetItem);
    }
  };

  const handleItemEnter = (idx: number) => {
    if (isBottom || dragStateRef.current.dragging) return;
    if (idx === activeIdx) {
      hoverWasVisibleRef.current = false;
      setHoverPill((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0, instant: false }));
      return;
    }
    const rect = measureIdx(idx);
    if (!rect) return;
    const instant = !hoverWasVisibleRef.current;
    hoverWasVisibleRef.current = true;
    setHoverPill({ left: rect.left, width: rect.width, opacity: 1, instant });
  };

  const handleDockLeave = () => {
    hoverWasVisibleRef.current = false;
    setHoverPill((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0, instant: false }));
  };

  return (
    <nav aria-label="Điều hướng chính" className="flex justify-center">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e, true)}
        onPointerCancel={(e) => finishDrag(e, false)}
        onPointerLeave={handleDockLeave}
        className="dock-surface relative flex items-center gap-0.5 rounded-full px-1.5 py-1.5 touch-pan-y select-none"
      >
        {/* Subtle frosted hover pill (fine-pointer desktop only) */}
        {!isBottom && (
          <span
            aria-hidden="true"
            data-instant={hoverPill.instant ? 'true' : 'false'}
            className="dock-hover-pill pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full"
            style={{
              width: `${hoverPill.width}px`,
              transform: `translate3d(${hoverPill.left}px, 0, 0)`,
              opacity: hoverPill.opacity,
            }}
          />
        )}

        {/* iOS Liquid Glass sliding droplet driven by rAF spring physics */}
        <span
          ref={pillRef}
          aria-hidden="true"
          data-dragging="false"
          className="dock-liquid-pill pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full"
          style={{ opacity: 0 }}
        />

        {items.map((item, idx) => {
          const Icon = item.icon;
          const isVisualActive = scrubIdx !== null ? scrubIdx === idx : Boolean(item.active);

          const commonClass = cn(
            'relative z-10 inline-flex shrink-0 items-center justify-center rounded-full whitespace-nowrap select-none',
            'transition-[color,transform] duration-200 ease-calm active:scale-[0.95]',
            isBottom
              ? 'flex-col gap-1 min-h-12 min-w-11 px-2 sm:px-3 py-1.5 text-xs font-medium leading-none'
              : 'flex-row gap-1.5 h-9 px-3 xl:px-3.5 text-xs font-medium',
            isVisualActive
              ? 'text-white dark:text-[#0c0816]'
              : 'text-ink-secondary hover:text-ink-primary',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
          );

          const inner = (
            <>
              <span className="relative inline-flex items-center justify-center shrink-0">
                <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                {item.hasDot && !isVisualActive && (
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
              draggable={false}
              aria-label={item.ariaLabel ?? item.label}
              aria-current={item.active ? 'page' : undefined}
              onPointerEnter={() => handleItemEnter(idx)}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  return;
                }
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                ) {
                  return;
                }
                onSelect?.(item.id);
                if (!isBottom) {
                  hoverWasVisibleRef.current = false;
                  setHoverPill((prev) => ({ ...prev, opacity: 0 }));
                }
              }}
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
  const [scrolled, setScrolled] = useState(false);
  const [optimisticId, setOptimisticId] = useState<string | null>(null);
  const logoutRef = useRef<HTMLDivElement>(null);

  const unreadCount = useMemo(() => {
    if (!currentUser) return 0;
    if (isAdmin) {
      return messages.filter((m) => isMessageUnreadForUser(m, currentUser.id)).length;
    }
    const allowedCodes = new Set(visibleProjects.map((p) => p.code.toUpperCase()));
    return messages.filter(
      (m) =>
        isMessageUnreadForUser(m, currentUser.id) &&
        (!m.projectCode || allowedCodes.has(m.projectCode.toUpperCase()))
    ).length;
  }, [messages, currentUser, isAdmin, visibleProjects]);

  const activeTabKey = useMemo(() => {
    if (pathname !== '/') return null;
    return searchParams.get('tab') === 'messages' ? 'messages' : 'home';
  }, [pathname, searchParams]);

  const routeActiveId = useMemo(() => {
    if (activeTabKey) return activeTabKey;
    if (pathname.startsWith('/admin')) return 'admin';
    if (pathname.startsWith('/settings')) return 'settings';
    return null;
  }, [activeTabKey, pathname]);

  // Clear optimistic pill target once route catches up (or safety timeout)
  useEffect(() => {
    setOptimisticId(null);
  }, [routeActiveId]);

  useEffect(() => {
    if (!optimisticId) return;
    const timer = window.setTimeout(() => setOptimisticId(null), 900);
    return () => window.clearTimeout(timer);
  }, [optimisticId]);

  // Subtle header elevation when scrolled past the top edge
  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 12;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleDockSelect = useCallback(
    (id: string) => {
      if (id === routeActiveId) {
        setOptimisticId(null);
        return;
      }
      setOptimisticId(id);
    },
    [routeActiveId]
  );

  const handleDockNavigate = useCallback(
    (item: DockItem) => {
      handleDockSelect(item.id);
      if (item.id !== routeActiveId) {
        router.push(item.href);
      }
    },
    [handleDockSelect, routeActiveId, router]
  );

  const effectiveActiveId = optimisticId ?? routeActiveId;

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
        active: effectiveActiveId === 'home',
      },
      {
        id: 'messages',
        label: 'Tin nhắn',
        ariaLabel: unreadCount > 0 ? `Tin nhắn (${unreadCount})` : 'Tin nhắn',
        icon: MessageSquare,
        href: '/?tab=messages',
        active: effectiveActiveId === 'messages',
        hasDot: unreadCount > 0,
      },
    ];

    if (isAdmin) {
      list.push({
        id: 'admin',
        label: 'Quản lý',
        icon: Shield,
        href: '/admin',
        active: effectiveActiveId === 'admin',
      });
    }

    list.push({
      id: 'settings',
      label: 'Cài đặt',
      ariaLabel: 'Cài đặt tài khoản',
      icon: Settings,
      href: '/settings',
      active: effectiveActiveId === 'settings',
    });

    return list;
  }, [effectiveActiveId, unreadCount, isAdmin]);

  return (
    <>
      {/* Top Sticky Header: Brand | Desktop Centered Pill Dock | Right Utilities */}
      <header
        data-scrolled={scrolled ? 'true' : 'false'}
        className="navbar-header sticky top-0 z-40 backdrop-blur-md"
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-5 xl:px-8">
          <div className="flex h-14 md:h-16 items-center justify-between gap-2 xl:gap-3">
            {/* Left: Brand */}
            <Link
              href="/"
              className="group inline-flex items-center gap-1.5 sm:gap-2 shrink-0 focus-visible:rounded-lg"
            >
              <CrowMascot
                size={36}
                className="h-8 w-8 sm:h-9 sm:w-9 transition-transform duration-150 ease-calm group-hover:scale-105"
              />
              <CrowFlowWordmark className="text-lg sm:text-xl md:text-2xl leading-none" />
            </Link>

            {/* Center: Desktop Labeled Pill Dock (moves to bottom on < lg) */}
            <div className="hidden lg:flex flex-1 justify-center">
              <DockBar
                items={dockItems}
                placement="top"
                onSelect={handleDockSelect}
                onNavigate={handleDockNavigate}
              />
            </div>

            {/* Right: Theme Toggle & Account / Sign in - Sign up / Two-step Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
                className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-hairline bg-card text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)] transition-[color,border-color,transform] duration-150 ease-calm active:scale-95"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>

              {currentUser ? (
                <>
                  <Link
                    href="/settings"
                    title="Cài đặt tài khoản"
                    aria-label={`Cài đặt tài khoản của ${currentUser.name}`}
                    className="inline-flex h-10 sm:h-9 items-center gap-2 rounded-full border border-hairline bg-card pl-1.5 pr-2 sm:pr-3 text-sm text-ink-primary hover:bg-raised/60 hover:border-[var(--border-strong)] transition-[background-color,border-color,transform] duration-150 ease-calm active:scale-[0.97]"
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
                        'inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border transition-[color,border-color,background-color,transform] duration-150 ease-calm active:scale-95',
                        logoutOpen
                          ? 'border-[#dc2626]/40 dark:border-[#e5484d]/45 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 text-[#dc2626] dark:text-[#f29598]'
                          : 'border-hairline bg-card text-ink-secondary hover:border-[#dc2626]/35 dark:hover:border-[#e5484d]/40 hover:bg-[#dc2626]/10 dark:hover:bg-[#e5484d]/15 hover:text-[#dc2626] dark:hover:text-[#f29598]'
                      )}
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </button>

                    <div
                      role="menu"
                      data-open={logoutOpen ? 'true' : 'false'}
                      aria-hidden={!logoutOpen}
                      className="nav-popover floating-panel absolute right-0 mt-2 z-50 w-40 rounded-xl p-1.5"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        tabIndex={logoutOpen ? 0 : -1}
                        onClick={handleConfirmLogout}
                        className="flex h-10 sm:h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#dc2626]/10 dark:bg-[#e5484d]/15 text-xs font-medium text-[#dc2626] dark:text-[#f29598] hover:bg-[#dc2626]/18 dark:hover:bg-[#e5484d]/25 transition-[background-color,transform] duration-150 active:scale-[0.97]"
                      >
                        <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        Đăng xuất
                      </button>
                    </div>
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
        <DockBar
          items={dockItems}
          placement="bottom"
          onSelect={handleDockSelect}
          onNavigate={handleDockNavigate}
        />
      </div>
    </>
  );
}
