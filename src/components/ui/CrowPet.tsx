'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '@/components/crowflow/store';
import { cn } from '@/components/crowflow/utils';

type PetState = 'idle' | 'trick' | 'flying' | 'sleeping';

interface PetStorage {
  enabled?: boolean;
  offset?: { x: number; y: number };
}

const PET_STORAGE_KEY = 'crowflow_pet_v1';
export const CROW_BUDDY_EVENT = 'crowflow:crowbuddy-change';

function readPetStorage(): PetStorage {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PET_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PetStorage) : {};
  } catch {
    return {};
  }
}

export function readCrowBuddyEnabled(): boolean {
  const stored = readPetStorage();
  return stored.enabled !== false;
}

export function writeCrowBuddyEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readPetStorage();
    window.localStorage.setItem(
      PET_STORAGE_KEY,
      JSON.stringify({ ...current, enabled })
    );
    window.dispatchEvent(new Event(CROW_BUDDY_EVENT));
  } catch {
    // Ignore quota errors
  }
}

const TRICK_LINES = [
  'Vù vù, xoay một vòng',
  'Khởi động cánh chút nào',
  'Quạ làm trò cổ vũ bạn nè',
  'Nhìn này, lộn một vòng nhé',
];

function clampOffset(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  const isDesktop = window.innerWidth >= 1024;
  const baseRight = isDesktop ? 24 : 12;
  const baseBottom = isDesktop ? 24 : 96;
  const petW = 82;
  const petH = 82;
  const minX = -(window.innerWidth - baseRight - petW - 12);
  const maxX = baseRight - 8;
  const minY = -(window.innerHeight - baseBottom - petH - 72);
  const maxY = isDesktop ? baseBottom - 8 : 0;
  return {
    x: Math.round(Math.max(Math.min(minX, 0), Math.min(maxX, x))),
    y: Math.round(Math.max(Math.min(minY, 0), Math.min(maxY, y))),
  };
}

export function CrowPet() {
  const { currentUser, visibleTasks } = useAppStore();

  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [petState, setPetState] = useState<PetState>('idle');
  const [actionKey, setActionKey] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const [blinking, setBlinking] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lookTarget, setLookTarget] = useState({ x: 0, y: 0 });

  const petBtnRef = useRef<HTMLButtonElement>(null);
  const actionTimerRef = useRef<number>(0);
  const bubbleTimerRef = useRef<number>(0);
  const randomTimerRef = useRef<number>(0);
  const lineCursorRef = useRef(0);
  const justDraggedRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const taskSummary = useMemo(() => {
    const activeCount = visibleTasks.filter(
      (t) => t.status === 'Đã giao' || t.status === 'Đang làm'
    ).length;
    const reviewCount = visibleTasks.filter((t) => t.status === 'Chờ kiểm tra').length;
    return { activeCount, reviewCount };
  }, [visibleTasks]);

  // Load persisted enabled flag & drag position, and stay synced with /settings
  useEffect(() => {
    const parsed = readPetStorage();
    setEnabled(parsed.enabled !== false);
    if (
      parsed.offset &&
      typeof parsed.offset.x === 'number' &&
      typeof parsed.offset.y === 'number'
    ) {
      setOffset(clampOffset(parsed.offset.x, parsed.offset.y));
    }
    setReady(true);

    const syncEnabled = () => setEnabled(readCrowBuddyEnabled());
    window.addEventListener(CROW_BUDDY_EVENT, syncEnabled);
    window.addEventListener('storage', syncEnabled);
    return () => {
      window.removeEventListener(CROW_BUDDY_EVENT, syncEnabled);
      window.removeEventListener('storage', syncEnabled);
    };
  }, []);

  // Save drag position without clobbering enabled flag
  useEffect(() => {
    if (!ready) return;
    try {
      const current = readPetStorage();
      const payload: PetStorage = { ...current, enabled, offset };
      window.localStorage.setItem(PET_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [ready, enabled, offset]);

  // Track reduced-motion preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep pet inside viewport on resize
  useEffect(() => {
    const onResize = () => {
      setOffset((prev) => clampOffset(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      window.clearTimeout(actionTimerRef.current);
      window.clearTimeout(bubbleTimerRef.current);
      window.clearTimeout(randomTimerRef.current);
    };
  }, []);

  const showBubble = useCallback((text: string, durationMs = 3000) => {
    window.clearTimeout(bubbleTimerRef.current);
    setBubble(text);
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubble(null);
    }, durationMs);
  }, []);

  const pickLine = useCallback(
    (includeTaskHint: boolean) => {
      if (!includeTaskHint) {
        const line = TRICK_LINES[lineCursorRef.current % TRICK_LINES.length];
        lineCursorRef.current += 1;
        return line;
      }
      const firstName = currentUser?.name?.split(/\s+/).slice(-1)[0] ?? 'bạn';
      const pool: string[] = [...TRICK_LINES];
      if (taskSummary.reviewCount > 0) {
        pool.unshift(`Có ${taskSummary.reviewCount} task đang chờ kiểm tra`);
      }
      if (taskSummary.activeCount > 0) {
        pool.unshift(`${firstName} ơi, còn ${taskSummary.activeCount} task đang mở`);
      }
      const line = pool[lineCursorRef.current % pool.length];
      lineCursorRef.current += 1;
      return line;
    },
    [currentUser?.name, taskSummary.activeCount, taskSummary.reviewCount]
  );

  // Autonomous random trick / nap cycle while idle
  useEffect(() => {
    if (!ready || !currentUser || !enabled || reducedMotion) return;
    window.clearTimeout(randomTimerRef.current);

    if (petState === 'idle') {
      const delayMs = 8_000 + Math.random() * 8_000;
      randomTimerRef.current = window.setTimeout(() => {
        if (Math.random() < 0.65) {
          setPetState('trick');
          setActionKey((k) => k + 1);
          showBubble(pickLine(false), 2600);
          actionTimerRef.current = window.setTimeout(() => {
            setPetState('idle');
          }, 700);
        } else {
          setPetState('sleeping');
        }
      }, delayMs);
    } else if (petState === 'sleeping') {
      const napMs = 8_000 + Math.random() * 7_000;
      randomTimerRef.current = window.setTimeout(() => {
        setPetState('idle');
      }, napMs);
    }

    return () => {
      window.clearTimeout(randomTimerRef.current);
    };
  }, [ready, currentUser, enabled, reducedMotion, petState, showBubble, pickLine]);

  // Natural randomized blink loop while awake
  useEffect(() => {
    if (!enabled || petState === 'sleeping' || reducedMotion) {
      setBlinking(false);
      return;
    }
    let blinkTimer = 0;
    let openTimer = 0;
    const schedule = () => {
      blinkTimer = window.setTimeout(() => {
        setBlinking(true);
        openTimer = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 140);
      }, 3000 + Math.random() * 2800);
    };
    schedule();
    return () => {
      window.clearTimeout(blinkTimer);
      window.clearTimeout(openTimer);
    };
  }, [enabled, petState, reducedMotion]);

  // Subtle cursor gaze tracking for fine desktop pointers
  useEffect(() => {
    if (!enabled || petState === 'sleeping' || reducedMotion) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    let raf = 0;
    let lastX = 0;
    let lastY = 0;
    const flush = () => {
      raf = 0;
      const el = petBtnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      setLookTarget({
        x: Math.max(-1, Math.min(1, (lastX - cx) / 260)),
        y: Math.max(-1, Math.min(1, (lastY - cy) / 240)),
      });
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
  }, [enabled, petState, reducedMotion]);

  const handleCrowClick = useCallback(() => {
    window.clearTimeout(actionTimerRef.current);
    window.clearTimeout(randomTimerRef.current);
    const wasSleeping = petState === 'sleeping';
    setPetState('trick');
    setActionKey((k) => k + 1);
    showBubble(wasSleeping ? 'Quạ dậy rồi, xoay một vòng nè' : pickLine(true), 3000);
    actionTimerRef.current = window.setTimeout(() => {
      setPetState('idle');
    }, 700);
  }, [petState, showBubble, pickLine]);

  const handlePetPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
      moved: false,
    };
  };

  const handlePetPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      window.clearTimeout(actionTimerRef.current);
      window.clearTimeout(randomTimerRef.current);
      setPetState('flying');
      setBubble(null);
    }
    if (drag.moved) {
      setOffset(clampOffset(drag.originX + dx, drag.originY + dy));
    }
  };

  const handlePetPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.moved) {
      justDraggedRef.current = true;
      setPetState('idle');
      showBubble('Đáp cánh an toàn rồi', 2200);
    } else {
      justDraggedRef.current = false;
    }
  };

  if (!ready || !currentUser || !enabled) return null;

  const isSleeping = petState === 'sleeping';
  const isFlying = petState === 'flying';
  const isTrick = petState === 'trick';
  const eyesClosed = isSleeping || blinking;

  const px = reducedMotion || isSleeping ? 0 : Number((lookTarget.x * 3).toFixed(2));
  const py = reducedMotion || isSleeping ? 0 : Number((lookTarget.y * 1.8).toFixed(2));

  return (
    <div
      style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
      className="fixed bottom-24 right-3 lg:bottom-6 lg:right-6 z-40 flex flex-col items-end select-none"
    >
      {/* Speech Bubble */}
      {bubble && (
        <div
          role="status"
          aria-live="polite"
          className="floating-panel pointer-events-none mb-2 max-w-[200px] rounded-xl px-3 py-2 text-xs leading-snug text-ink-primary animate-fade-up"
        >
          {bubble}
        </div>
      )}

      <button
        ref={petBtnRef}
        type="button"
        onClick={() => {
          if (justDraggedRef.current) {
            justDraggedRef.current = false;
            return;
          }
          handleCrowClick();
        }}
        onPointerDown={handlePetPointerDown}
        onPointerMove={handlePetPointerMove}
        onPointerUp={handlePetPointerUp}
        onPointerCancel={handlePetPointerUp}
        aria-label={
          isSleeping
            ? 'CrowBuddy đang ngủ — nhấn để đánh thức'
            : 'CrowBuddy — nhấn để xem làm trò hoặc kéo để bay'
        }
        title={isSleeping ? 'Nhấn để đánh thức CrowBuddy' : 'CrowBuddy · Nhấn để xem làm trò · Kéo để thả bay'}
        style={{ touchAction: 'none' }}
        className={cn(
          'relative h-[76px] w-[76px] sm:h-[82px] sm:w-[82px] rounded-full cursor-grab active:cursor-grabbing',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas'
        )}
      >
        {/* Floating sparkle burst during trick spin */}
        {isTrick && (
          <svg
            key={`spark-${actionKey}`}
            viewBox="0 0 80 32"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute -top-3 left-0 right-0 h-8 w-full overflow-visible"
          >
            <path
              d="M18 18L19.6 22.4L24 24L19.6 25.6L18 30L16.4 25.6L12 24L16.4 22.4L18 18Z"
              fill="#7d72ff"
              className="pet-pop-particle"
              style={{ '--px': '-8px' } as React.CSSProperties}
            />
            <path
              d="M40 12L42 17L47 19L42 21L40 26L38 21L33 19L38 17L40 12Z"
              fill="#62dfff"
              className="pet-pop-particle"
              style={{ '--px': '0px', animationDelay: '70ms' } as React.CSSProperties}
            />
            <path
              d="M62 18L63.5 22L67.5 23.5L63.5 25L62 29L60.5 25L56.5 23.5L60.5 22L62 18Z"
              fill="#c084fc"
              className="pet-pop-particle"
              style={{ '--px': '8px', animationDelay: '130ms' } as React.CSSProperties}
            />
          </svg>
        )}

        {/* Chibi Crow Companion SVG */}
        <div
          key={isTrick ? `trick-${actionKey}` : 'stable'}
          className={cn('h-full w-full', isTrick && 'pet-spin')}
        >
          <div className={cn('h-full w-full', !isSleeping && 'pet-float')}>
            <svg
              viewBox="0 0 112 112"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="h-full w-full overflow-visible drop-shadow-[0_6px_12px_rgba(8,5,18,0.42)]"
            >
              <defs>
                <linearGradient id="pet-body" x1="56" y1="20" x2="56" y2="96" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#211b35" />
                  <stop offset="100%" stopColor="#100e1c" />
                </linearGradient>
                <radialGradient id="pet-face" cx="50%" cy="46%" r="55%">
                  <stop offset="0%" stopColor="#7a7799" />
                  <stop offset="72%" stopColor="#625e7d" />
                  <stop offset="100%" stopColor="#524e6c" />
                </radialGradient>
                <linearGradient id="pet-iris" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#262bff" />
                  <stop offset="60%" stopColor="#464cf9" />
                  <stop offset="100%" stopColor="#6b6ef9" />
                </linearGradient>
                <linearGradient id="pet-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="65%" stopColor="#baf4ff" />
                  <stop offset="100%" stopColor="#58dcff" />
                </linearGradient>
                <linearGradient id="pet-beak" x1="56" y1="54" x2="56" y2="70" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#5c3366" />
                  <stop offset="100%" stopColor="#3c1e46" />
                </linearGradient>
              </defs>

              {/* Little ground shadow */}
              <ellipse
                cx="56"
                cy="99"
                rx={isFlying ? 14 : 22}
                ry="4"
                fill="#06040d"
                fillOpacity={isFlying ? 0.16 : 0.34}
              />

              {/* Sleeping zZ */}
              {isSleeping && (
                <g fill="#bdb4d9" fontFamily="monospace" fontWeight="600">
                  <text x="80" y="28" fontSize="11" className="pet-zzz">z</text>
                  <text x="88" y="18" fontSize="13" className="pet-zzz" style={{ animationDelay: '0.8s' }}>Z</text>
                </g>
              )}

              {/* Left Wing */}
              <g className={isFlying || isTrick ? 'pet-wing-fast-l' : isSleeping ? '' : 'pet-wing-flap-l'}>
                <path
                  d="M27 56C16 56 10 66 14 75C17 81 26 78 30 70Z"
                  fill="#19152a"
                  stroke="#8b7be8"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </g>

              {/* Right Wing */}
              <g className={isFlying || isTrick ? 'pet-wing-fast-r' : isSleeping ? '' : 'pet-wing-flap-r'}>
                <path
                  d="M85 56C96 56 102 66 98 75C95 81 86 78 82 70Z"
                  fill="#19152a"
                  stroke="#8b7be8"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </g>

              {/* Cute Feet */}
              <g
                className="transition-transform duration-150"
                style={{ transform: isFlying ? 'translate3d(0, -3px, 0)' : 'none' }}
              >
                <path
                  d="M44 89L42 96M44 92L39 95M44 92L48 95"
                  stroke="#8b7be8"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M68 89L70 96M68 92L64 95M68 92L73 95"
                  stroke="#8b7be8"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </g>

              {/* Round Chibi Body with Feather Tuft */}
              <path
                d="M24 62C24 40 36 27 46 24C42 18 44 12 49 12C53 12 54.5 16 55 19C57 16 60 15.5 62 18C63 19.5 62 22 61 23C76 26 88 40 88 62C88 80 74 91 56 91C38 91 24 80 24 62Z"
                fill="url(#pet-body)"
                stroke="#8b7be8"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {/* Lavender Face Disc */}
              <ellipse
                cx="56"
                cy="54"
                rx="24"
                ry="20"
                fill="url(#pet-face)"
                stroke="#8790c9"
                strokeOpacity="0.4"
                strokeWidth="1.2"
              />

              {/* Soft blush cheeks when sleeping or doing trick */}
              <ellipse
                cx="39"
                cy="60"
                rx="5"
                ry="3"
                fill="#c084fc"
                fillOpacity={isSleeping || isTrick ? 0.36 : 0}
                className="transition-opacity duration-200"
              />
              <ellipse
                cx="73"
                cy="60"
                rx="5"
                ry="3"
                fill="#c084fc"
                fillOpacity={isSleeping || isTrick ? 0.36 : 0}
                className="transition-opacity duration-200"
              />

              {/* Left Eye */}
              <g transform="translate(45 50)">
                {isTrick ? (
                  <path
                    d="M-6 2C-4 -4 4 -4 6 2"
                    stroke="#181529"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                ) : eyesClosed ? (
                  <path
                    d="M-6 0C-4 4 4 4 6 0"
                    stroke="#181529"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                ) : (
                  <>
                    <circle r="7.4" fill="url(#pet-ring)" />
                    <g
                      className="transition-transform duration-150 ease-calm"
                      style={{ transform: `translate3d(${px}px, ${py}px, 0)` }}
                    >
                      <circle r="5.6" fill="url(#pet-iris)" />
                      <circle cx="-1.8" cy="-1.8" r="1.4" fill="#ffffff" fillOpacity="0.82" />
                    </g>
                  </>
                )}
              </g>

              {/* Right Eye (iconic 4-point white star) */}
              <g transform="translate(67 50)">
                {isTrick ? (
                  <path
                    d="M-6 2C-4 -4 4 -4 6 2"
                    stroke="#181529"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                ) : eyesClosed ? (
                  <path
                    d="M-6 0C-4 4 4 4 6 0"
                    stroke="#181529"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                ) : (
                  <>
                    <circle r="7.4" fill="url(#pet-ring)" />
                    <g
                      className="transition-transform duration-150 ease-calm"
                      style={{ transform: `translate3d(${px}px, ${py}px, 0)` }}
                    >
                      <circle r="5.6" fill="url(#pet-iris)" />
                      <path
                        d="M0 -3.9L1.1 -1.1L3.9 0L1.1 1.1L0 3.9L-1.1 1.1L-3.9 0L-1.1 -1.1L0 -3.9Z"
                        fill="#ffffff"
                      />
                    </g>
                  </>
                )}
              </g>

              {/* Beak */}
              <path
                d="M50 58C50 54.5 52.8 53 56 53C59.2 53 62 54.5 62 58C62 61.5 59.2 63.5 56 63.5C52.8 63.5 50 61.5 50 58Z"
                fill="url(#pet-beak)"
                stroke="#b18ee0"
                strokeWidth="1.3"
              />
              <path
                d="M51.2 58.6C53.6 60.4 58.4 60.4 60.8 58.6"
                stroke="#cfaef6"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </button>
    </div>
  );
}
