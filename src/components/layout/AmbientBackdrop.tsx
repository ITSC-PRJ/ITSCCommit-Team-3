'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Global cursor-following ambient light glow, glowing particle trail, and scroll reveal for cards/sections inside <main>.
 */
export function AmbientBackdrop() {
  const glowRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();

  // Cursor-following ambient glow (smooth spring lerp, zero React re-renders)
  useEffect(() => {
    const el = glowRef.current;
    if (
      !el ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }

    let raf = 0;
    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 3;
    let curX = targetX;
    let curY = targetY;
    let visible = false;
    let dimmed = false;

    const flush = () => {
      raf = 0;
      const dx = targetX - curX;
      const dy = targetY - curY;
      curX += dx * 0.16;
      curY += dy * 0.16;
      el.style.setProperty('--cx', `${curX.toFixed(1)}px`);
      el.style.setProperty('--cy', `${curY.toFixed(1)}px`);
      el.style.opacity = visible ? (dimmed ? '0.4' : '1') : '0';
      if (visible && (Math.abs(dx) > 0.6 || Math.abs(dy) > 0.6)) {
        raf = requestAnimationFrame(flush);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        curX = targetX;
        curY = targetY;
        visible = true;
      }
      const target = e.target;
      dimmed =
        target instanceof Element &&
        Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
      if (!raf) raf = requestAnimationFrame(flush);
    };

    const onLeave = () => {
      visible = false;
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  // Delicate silk ribbon trail + rare 4-point starlight flecks + subtle click ripple
  useEffect(() => {
    const canvas = canvasRef.current;
    if (
      !canvas ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type TrailPoint = { x: number; y: number; life: number };
    type Spark = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      rot: number;
      vrot: number;
      life: number;
      decay: number;
      cyan: boolean;
    };
    type Ripple = { x: number; y: number; r: number; life: number };

    const trail: TrailPoint[] = [];
    const sparks: Spark[] = [];
    const ripples: Ripple[] = [];
    const MAX_TRAIL = 14;
    const MAX_SPARKS = 14;
    let raf = 0;
    let lastX = -200;
    let lastY = -200;
    let sparkAccum = 0;
    let dimFactor = 1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawStar4 = (x: number, y: number, r: number, rot: number) => {
      const inner = r * 0.28;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : inner;
        const angle = (i * Math.PI) / 4;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const spawnSpark = (x: number, y: number, vx: number, vy: number, size: number) => {
      if (sparks.length >= MAX_SPARKS) sparks.shift();
      sparks.push({
        x,
        y,
        vx,
        vy,
        size,
        rot: Math.random() * Math.PI * 0.5,
        vrot: (Math.random() - 0.5) * 0.045,
        life: 1,
        decay: 0.022 + Math.random() * 0.016,
        cyan: Math.random() < 0.42,
      });
    };

    const draw = () => {
      raf = 0;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const isDark = document.documentElement.classList.contains('dark');
      const primaryRgb = isDark ? '167, 145, 255' : '73, 52, 189';
      const cyanRgb = isDark ? '125, 222, 255' : '37, 99, 235';
      const ribbonAlpha = (isDark ? 0.34 : 0.2) * dimFactor;
      const sparkAlpha = (isDark ? 0.62 : 0.42) * dimFactor;

      // 1) Tapered silk ribbon connecting recent cursor points
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= 0.055;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      if (trail.length > 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const t = i / trail.length;
          const alpha = Math.min(p0.life, p1.life) * t * ribbonAlpha;
          if (alpha <= 0.005) continue;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineWidth = Math.max(0.4, t * 2.1);
          ctx.strokeStyle = `rgba(${i > trail.length - 4 ? cyanRgb : primaryRgb}, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      // 2) Rare 4-point starlight flecks drifting gently away
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.94;
        s.vy = s.vy * 0.94 - 0.015;
        s.rot += s.vrot;
        s.life -= s.decay;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        const a = s.life * s.life * sparkAlpha;
        ctx.fillStyle = `rgba(${s.cyan ? cyanRgb : primaryRgb}, ${a.toFixed(3)})`;
        drawStar4(s.x, s.y, s.size * (0.45 + 0.55 * s.life), s.rot);
      }

      // 3) Subtle click ring ripple
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (26 - rp.r) * 0.14;
        rp.life -= 0.045;
        if (rp.life <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        const a = rp.life * (isDark ? 0.34 : 0.22);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(${cyanRgb}, ${a.toFixed(3)})`;
        ctx.stroke();
      }

      if (trail.length > 0 || sparks.length > 0 || ripples.length > 0) {
        raf = requestAnimationFrame(draw);
      }
    };

    const ensureLoop = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target;
      dimFactor =
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
          ? 0.35
          : 1;

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) return;
      lastX = e.clientX;
      lastY = e.clientY;

      if (trail.length >= MAX_TRAIL) trail.shift();
      trail.push({ x: e.clientX, y: e.clientY, life: 1 });

      // Spawn a subtle 4-point star only after enough travel (never noisy)
      sparkAccum += dist;
      if (sparkAccum >= 46 && dimFactor > 0.5) {
        sparkAccum = 0;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.2 + Math.random() * 0.45;
        spawnSpark(
          e.clientX + (Math.random() - 0.5) * 10,
          e.clientY + (Math.random() - 0.5) * 10,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          2.6 + Math.random() * 1.8
        );
      }

      ensureLoop();
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      ripples.push({ x: e.clientX, y: e.clientY, r: 4, life: 1 });
      for (let i = 0; i < 3; i++) {
        const angle = (Math.PI * 2 * i) / 3 + Math.random() * 0.5;
        const speed = 0.55 + Math.random() * 0.55;
        spawnSpark(
          e.clientX,
          e.clientY,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          3 + Math.random() * 1.4
        );
      }
      ensureLoop();
    };

    const onLeave = () => {
      trail.length = 0;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  // Scroll-triggered reveal & disappear for cards & sections inside <main>
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        let batchIdx = 0;
        for (const entry of entries) {
          const target = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            target.style.transitionDelay = batchIdx > 0 ? `${Math.min(batchIdx * 45, 180)}ms` : '';
            target.classList.remove('reveal-pending', 'reveal-out-up');
            target.classList.add('reveal-in');
            batchIdx++;
          } else {
            target.style.transitionDelay = '';
            target.classList.remove('reveal-in');
            if (entry.boundingClientRect.top < 0) {
              target.classList.remove('reveal-pending');
              target.classList.add('reveal-out-up');
            } else {
              target.classList.remove('reveal-out-up');
              target.classList.add('reveal-pending');
            }
          }
        }
      },
      { threshold: 0.01, rootMargin: '80px 0px' }
    );

    const register = (root: ParentNode) => {
      const nodes = root.querySelectorAll<HTMLElement>('.soft-card');
      nodes.forEach((node) => {
        if (
          seen.has(node) ||
          node.classList.contains('animate-stagger') ||
          node.closest('[role="dialog"], [role="menu"]')
        ) {
          return;
        }
        seen.add(node);
        node.classList.add('reveal-pending');
        io.observe(node);
      });
    };

    register(main);

    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (
            n.matches('.soft-card') &&
            !n.classList.contains('animate-stagger') &&
            !seen.has(n) &&
            !n.closest('[role="dialog"], [role="menu"]')
          ) {
            seen.add(n);
            n.classList.add('reveal-pending');
            io.observe(n);
          }
          register(n);
        });
      }
    });
    mo.observe(main, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return (
    <>
      {/* Cosmic deep-violet nebula wash matching the ITSC poster */}
      <div
        aria-hidden="true"
        className="cosmic-nebula fixed inset-0 pointer-events-none select-none z-0"
      />

      {/* Quiet cosmic grid, 2 subtle orbital arcs & 3 faint nodes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="fixed inset-0 h-full w-full pointer-events-none select-none z-0"
      >
        <defs>
          <pattern id="cosmic-grid" width="120" height="120" patternUnits="userSpaceOnUse">
            <path d="M 120 0 L 0 0 0 120" fill="none" stroke="var(--cosmic-line)" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width="1440" height="900" fill="url(#cosmic-grid)" />

        <g fill="none" stroke="var(--cosmic-orbit)" strokeWidth="1">
          <ellipse cx="720" cy="460" rx="680" ry="220" transform="rotate(-16 720 460)" />
          <ellipse cx="740" cy="480" rx="560" ry="170" transform="rotate(10 740 480)" opacity="0.7" />
        </g>

        <g fill="var(--cosmic-node)">
          <circle cx="242" cy="306" r="2" opacity="0.8" />
          <circle cx="1186" cy="318" r="2" opacity="0.7" />
          <circle cx="964" cy="632" r="2" opacity="0.65" />
        </g>
      </svg>

      <div
        ref={glowRef}
        aria-hidden="true"
        className="cursor-glow fixed inset-0 pointer-events-none select-none z-0 opacity-0 transition-opacity duration-300"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none select-none z-[15]"
      />
    </>
  );
}
