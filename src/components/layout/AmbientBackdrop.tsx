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

  // Cursor-following light glow (GPU transform/gradient vars, zero React re-renders)
  useEffect(() => {
    const el = glowRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let raf = 0;
    let x = 0;
    let y = 0;
    let visible = false;

    const flush = () => {
      raf = 0;
      el.style.setProperty('--cx', `${x}px`);
      el.style.setProperty('--cy', `${y}px`);
      if (!visible) {
        visible = true;
        el.style.opacity = '1';
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      x = e.clientX;
      y = e.clientY;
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

  // Subtle glowing particle trail following fine pointers (canvas pauses when idle)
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

    type Particle = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      life: number;
      decay: number;
    };

    const particles: Particle[] = [];
    const MAX_PARTICLES = 42;
    let raf = 0;
    let lastX = -100;
    let lastY = -100;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      raf = 0;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const isDark = document.documentElement.classList.contains('dark');
      const rgb = isDark ? '167, 145, 255' : '99, 71, 214';
      const maxAlpha = isDark ? 0.65 : 0.45;

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= p.decay;

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const alpha = p.life * maxAlpha;
        const glowR = p.r * 3.2;

        // Soft outer halo (cheaper than shadowBlur)
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${alpha * 0.22})`;
        ctx.fill();

        // Luminous inner core
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * p.life), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.fill();
      }

      if (particles.length > 0) {
        raf = requestAnimationFrame(draw);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.hypot(dx, dy) < 8) return;
      lastX = e.clientX;
      lastY = e.clientY;

      const count = Math.hypot(dx, dy) > 36 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.25 + Math.random() * 0.65;
        particles.push({
          x: e.clientX + (Math.random() - 0.5) * 8,
          y: e.clientY + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.2,
          r: 1.4 + Math.random() * 1.6,
          life: 1,
          decay: 0.018 + Math.random() * 0.014,
        });
      }

      if (!raf) raf = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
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
      { threshold: 0.02, rootMargin: '0px' }
    );

    const register = (root: ParentNode) => {
      const nodes = root.querySelectorAll<HTMLElement>('.soft-card, section');
      nodes.forEach((node) => {
        if (seen.has(node) || node.closest('[role="dialog"], [role="menu"]')) return;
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
          if (n.matches('.soft-card, section') && !seen.has(n) && !n.closest('[role="dialog"], [role="menu"]')) {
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
