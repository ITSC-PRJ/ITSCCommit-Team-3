'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

export interface SpringIndicatorOptions {
  /** Spring stiffness for position & size (default: 380) */
  stiffness?: number;
  /** Spring damping for position & size (default: 26) */
  damping?: number;
  /** Max directional stretch factor while moving fast (default: 0.12) */
  maxStretch?: number;
  /** Velocity multiplier converting px/s to stretch (default: 0.00012) */
  stretchFactor?: number;
}

/**
 * Direct-DOM 2D spring sliding pill indicator (no React re-renders per frame).
 * Matches CrowFlow's Navbar spring physics: velocity-preserving retargeting,
 * directional stretch/squash, instant mount placement, and ResizeObserver
 * guarding so tab clicks never cancel the animation.
 */
export function useSpringIndicator(
  activeIndex: number,
  itemCount: number,
  options: SpringIndicatorOptions = {}
) {
  const {
    stiffness = 380,
    damping = 26,
    maxStretch = 0.12,
    stretchFactor = 0.00012,
  } = options;

  const containerRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const rafRef = useRef<number | null>(null);
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const activeIdxRef = useRef(activeIndex);
  activeIdxRef.current = activeIndex;

  const springRef = useRef({
    x: 0,
    vx: 0,
    tx: 0,
    y: 0,
    vy: 0,
    ty: 0,
    w: 0,
    vw: 0,
    tw: 0,
    h: 0,
    vh: 0,
    th: 0,
    scale: 1,
    vs: 0,
    ts: 1,
    initialized: false,
    lastTime: 0,
  });

  const registerItem = useCallback((idx: number) => {
    return (node: HTMLElement | null) => {
      itemRefs.current[idx] = node;
    };
  }, []);

  const measureIdx = useCallback((idx: number) => {
    const target = itemRefs.current[idx];
    const container = containerRef.current;
    if (!target || !container) return null;
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    if (cRect.width === 0 || tRect.width === 0 || tRect.height === 0) return null;
    return {
      x: tRect.left - cRect.left,
      y: tRect.top - cRect.top,
      w: tRect.width,
      h: tRect.height,
      cw: cRect.width,
      ch: cRect.height,
    };
  }, []);

  const applyTransform = useCallback(
    (x: number, y: number, w: number, h: number, scale: number, vx: number, vy: number) => {
      const el = pillRef.current;
      if (!el) return;
      const sxRaw = Math.min(maxStretch, Math.abs(vx) * stretchFactor);
      const syRaw = Math.min(maxStretch, Math.abs(vy) * stretchFactor);
      const sx = scale * (1 + sxRaw - syRaw * 0.4);
      const sy = scale * (1 + syRaw - sxRaw * 0.4);
      el.style.width = `${w.toFixed(2)}px`;
      el.style.height = `${h.toFixed(2)}px`;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    },
    [maxStretch, stretchFactor]
  );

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
      s.x = s.tx;
      s.y = s.ty;
      s.w = s.tw;
      s.h = s.th;
      s.scale = s.ts;
      s.vx = 0;
      s.vy = 0;
      s.vw = 0;
      s.vh = 0;
      s.vs = 0;
      applyTransform(s.x, s.y, s.w, s.h, s.scale, 0, 0);
      el.style.willChange = '';
      return;
    }

    if (rafRef.current !== null) return;

    el.style.willChange = 'transform';
    s.lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - s.lastTime) / 1000));
      s.lastTime = now;

      const sizeDamping = damping + 2;
      const ax = stiffness * (s.tx - s.x) - damping * s.vx;
      const ay = stiffness * (s.ty - s.y) - damping * s.vy;
      const aw = stiffness * (s.tw - s.w) - sizeDamping * s.vw;
      const ah = stiffness * (s.th - s.h) - sizeDamping * s.vh;
      const as = 460 * (s.ts - s.scale) - 24 * s.vs;

      s.vx += ax * dt;
      s.x += s.vx * dt;
      s.vy += ay * dt;
      s.y += s.vy * dt;
      s.vw += aw * dt;
      s.w += s.vw * dt;
      s.vh += ah * dt;
      s.h += s.vh * dt;
      s.vs += as * dt;
      s.scale += s.vs * dt;

      const settled =
        Math.abs(s.tx - s.x) < 0.15 &&
        Math.abs(s.vx) < 0.6 &&
        Math.abs(s.ty - s.y) < 0.15 &&
        Math.abs(s.vy) < 0.6 &&
        Math.abs(s.tw - s.w) < 0.15 &&
        Math.abs(s.vw) < 0.6 &&
        Math.abs(s.th - s.h) < 0.15 &&
        Math.abs(s.vh) < 0.6 &&
        Math.abs(s.ts - s.scale) < 0.002 &&
        Math.abs(s.vs) < 0.01;

      if (settled) {
        s.x = s.tx;
        s.y = s.ty;
        s.w = s.tw;
        s.h = s.th;
        s.scale = s.ts;
        s.vx = 0;
        s.vy = 0;
        s.vw = 0;
        s.vh = 0;
        s.vs = 0;
        applyTransform(s.x, s.y, s.w, s.h, s.scale, 0, 0);
        if (pillRef.current) pillRef.current.style.willChange = '';
        rafRef.current = null;
        return;
      }

      applyTransform(s.x, s.y, s.w, s.h, s.scale, s.vx, s.vy);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [stiffness, damping, applyTransform]);

  const pulsePress = useCallback(() => {
    const s = springRef.current;
    if (!s.initialized) return;
    s.scale = 0.94;
    s.vs = 0;
    s.ts = 1;
    startSpring();
  }, [startSpring]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useLayoutEffect(() => {
    const el = pillRef.current;
    if (!el) return;

    if (activeIndex < 0) {
      el.style.opacity = '0';
      return;
    }

    const rect = measureIdx(activeIndex);
    if (!rect) return;

    const s = springRef.current;
    if (!s.initialized) {
      s.x = rect.x;
      s.y = rect.y;
      s.w = rect.w;
      s.h = rect.h;
      s.tx = rect.x;
      s.ty = rect.y;
      s.tw = rect.w;
      s.th = rect.h;
      s.scale = 1;
      s.ts = 1;
      s.vx = 0;
      s.vy = 0;
      s.vw = 0;
      s.vh = 0;
      s.vs = 0;
      s.initialized = true;
      lastSizeRef.current = { w: rect.cw, h: rect.ch };
      applyTransform(s.x, s.y, s.w, s.h, s.scale, 0, 0);
      el.style.opacity = '1';
      return;
    }

    s.tx = rect.x;
    s.ty = rect.y;
    s.tw = rect.w;
    s.th = rect.h;
    s.ts = 1;
    el.style.opacity = '1';
    startSpring();
  }, [activeIndex, itemCount, measureIdx, applyTransform, startSpring]);

  // Empty deps: ResizeObserver must NEVER tear down/re-fire on selection change
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const syncOnResize = () => {
      const cRect = container.getBoundingClientRect();
      if (cRect.width === 0 || cRect.height === 0) return;
      if (
        Math.abs(cRect.width - lastSizeRef.current.w) <= 1 &&
        Math.abs(cRect.height - lastSizeRef.current.h) <= 1
      ) {
        return;
      }
      lastSizeRef.current = { w: cRect.width, h: cRect.height };

      const idx = activeIdxRef.current;
      const el = pillRef.current;
      if (idx < 0 || !el) return;
      const rect = measureIdx(idx);
      if (!rect) return;

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const s = springRef.current;
      s.x = rect.x;
      s.y = rect.y;
      s.w = rect.w;
      s.h = rect.h;
      s.tx = rect.x;
      s.ty = rect.y;
      s.tw = rect.w;
      s.th = rect.h;
      s.vx = 0;
      s.vy = 0;
      s.vw = 0;
      s.vh = 0;
      s.scale = 1;
      s.ts = 1;
      s.vs = 0;
      s.initialized = true;
      applyTransform(s.x, s.y, s.w, s.h, s.scale, 0, 0);
      el.style.opacity = '1';
      el.style.willChange = '';
    };

    window.addEventListener('resize', syncOnResize);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncOnResize);
      observer.observe(container);
    }
    return () => {
      window.removeEventListener('resize', syncOnResize);
      observer?.disconnect();
    };
  }, [measureIdx, applyTransform]);

  return { containerRef, pillRef, registerItem, pulsePress };
}
