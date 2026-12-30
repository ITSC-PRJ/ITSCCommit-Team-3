'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/components/crowflow/utils';

export type OwlMood = 'idle' | 'typing' | 'password' | 'error' | 'happy';

interface AuthOwlPeekProps {
  /** Close the owl's eyes when the password is visible */
  eyesClosed: boolean;
  /** Normalized gaze target in [-1, 1] for both axes */
  lookTarget?: { x: number; y: number };
  /** Reactive expression matching the form interaction */
  mood?: OwlMood;
  /** Optional key to re-trigger transient mood animations like shake */
  moodKey?: number;
}

/**
 * Peeking owl/crow mascot derived from the CrowFlow logo artwork:
 * 1) Paws grip the top border of the auth card
 * 2) Head peeks up from behind the card edge with gentle breathing & sparkles
 * 3) Eyes blink naturally, follow the cursor/typing caret, and close when password is shown
 * 4) Reacts with a shy tilt on password, startled shake on error, and cheerful hop on success
 */
export function AuthOwlPeekHead({
  eyesClosed,
  lookTarget = { x: 0, y: 0 },
  mood = 'idle',
  moodKey = 0,
}: AuthOwlPeekProps) {
  const [awake, setAwake] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    if (mq.matches) {
      setAwake(true);
      return () => mq.removeEventListener('change', onChange);
    }
    const id = window.setTimeout(() => setAwake(true), 560);
    return () => {
      window.clearTimeout(id);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  // Natural randomized blink loop while awake and eyes aren't held closed
  useEffect(() => {
    if (!awake || eyesClosed || reducedMotion) {
      setBlinking(false);
      return;
    }
    let blinkTimer = 0;
    let openTimer = 0;
    const schedule = () => {
      const waitMs = 2800 + Math.random() * 2800;
      blinkTimer = window.setTimeout(() => {
        setBlinking(true);
        openTimer = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 145);
      }, waitMs);
    };
    schedule();
    return () => {
      window.clearTimeout(blinkTimer);
      window.clearTimeout(openTimer);
    };
  }, [awake, eyesClosed, reducedMotion]);

  const isClosed = eyesClosed || !awake || blinking;
  const gx = Math.max(-1, Math.min(1, lookTarget.x));
  const gy = Math.max(-1, Math.min(1, lookTarget.y));

  // Pupils track smoothly inside the eye ring; face disc shifts slightly for 2.5D depth
  const pupilX = reducedMotion ? 0 : Number((gx * 3.6).toFixed(2));
  const pupilY = reducedMotion ? 0 : Number((gy * 2.2).toFixed(2));
  const faceX = reducedMotion ? 0 : Number((gx * 2.4).toFixed(2));
  const faceY = reducedMotion ? 0 : Number((gy * 1.4).toFixed(2));

  // Curious tilt when typing/tracking, shy crouch when showing password
  const headRotate = reducedMotion
    ? 0
    : eyesClosed
    ? -3.2
    : mood === 'typing'
    ? Number((gx * 4.2).toFixed(2))
    : Number((gx * 2.2).toFixed(2));
  const headDropY = eyesClosed ? 6 : mood === 'typing' ? 2 : mood === 'password' ? 1 : 0;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-0 mx-auto h-[116px] w-[256px] overflow-hidden -mb-[1px] select-none"
    >
      <div className="owl-peek-head h-full w-full">
        <div
          key={mood === 'error' || mood === 'happy' ? `${mood}-${moodKey}` : 'stable'}
          className={cn(
            'h-full w-full',
            mood === 'error' && 'owl-mood-error',
            mood === 'happy' && 'owl-mood-happy'
          )}
        >
          <div
            className="h-full w-full transition-transform duration-200 ease-calm origin-bottom"
            style={{
              transform: `translate3d(0, ${headDropY}px, 0) rotate(${headRotate}deg)`,
            }}
          >
            <svg
              viewBox="-16 -10 256 124"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-full w-full overflow-visible"
            >
              <defs>
                <linearGradient id="owl-body" x1="112" y1="18" x2="112" y2="114" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#1b182c" />
                  <stop offset="100%" stopColor="#100e1c" />
                </linearGradient>
                <radialGradient id="owl-face" cx="50%" cy="46%" r="55%">
                  <stop offset="0%" stopColor="#777494" />
                  <stop offset="72%" stopColor="#625e7d" />
                  <stop offset="100%" stopColor="#524e6c" />
                </radialGradient>
                <linearGradient id="owl-eye-iris" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#262bff" />
                  <stop offset="60%" stopColor="#464cf9" />
                  <stop offset="100%" stopColor="#6b6ef9" />
                </linearGradient>
                <linearGradient id="owl-eye-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="65%" stopColor="#baf4ff" />
                  <stop offset="100%" stopColor="#58dcff" />
                </linearGradient>
                <linearGradient id="owl-beak" x1="112" y1="74" x2="112" y2="100" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#5c3366" />
                  <stop offset="100%" stopColor="#3c1e46" />
                </linearGradient>
                <linearGradient id="owl-star-blue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3842ff" />
                  <stop offset="100%" stopColor="#7d72ff" />
                </linearGradient>
                <radialGradient id="owl-blush" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#c084fc" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#c084fc" stopOpacity="0" />
                </radialGradient>
              </defs>

              <g className="owl-breathe">
                {/* Twinkling accent sparkles matching the mascot logo */}
                <path
                  d="M178 16L180.4 22.6L187 25L180.4 27.4L178 34L175.6 27.4L169 25L175.6 22.6L178 16Z"
                  fill="url(#owl-star-blue)"
                  className={cn(
                    'transition-opacity duration-300',
                    awake && !eyesClosed ? 'owl-twinkle-a' : 'opacity-0'
                  )}
                />
                <path
                  d="M192 31L193.5 35.5L198 37L193.5 38.5L192 43L190.5 38.5L186 37L190.5 35.5L192 31Z"
                  fill="#62dfff"
                  className={cn(
                    'transition-opacity duration-300',
                    awake && !eyesClosed ? 'owl-twinkle-b' : 'opacity-0'
                  )}
                />
                <path
                  d="M42 26L43.4 29.8L47.2 31.2L43.4 32.6L42 36.4L40.6 32.6L36.8 31.2L40.6 29.8L42 26Z"
                  fill="#9da5ff"
                  className={cn(
                    'transition-opacity duration-300',
                    awake && (mood === 'happy' || mood === 'typing') ? 'owl-twinkle-b' : 'opacity-0'
                  )}
                />

                {/* Head silhouette with cute top feather tuft */}
                <path
                  d="M46 114C46 68 62 34 84 26C78 16 80 7 89 7C95 7 98 13 99 18C103 13 108 12 111 16C113 18 112 22 110 24C148 22 178 58 178 114Z"
                  fill="url(#owl-body)"
                  stroke="#8b7be8"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />

                {/* 2.5D parallax face group */}
                <g
                  className="transition-transform duration-200 ease-calm"
                  style={{ transform: `translate3d(${faceX}px, ${faceY}px, 0)` }}
                >
                  {/* Lavender oval face disc */}
                  <ellipse
                    cx="112"
                    cy="80"
                    rx="54"
                    ry="46"
                    fill="url(#owl-face)"
                    stroke="#8790c9"
                    strokeOpacity="0.4"
                    strokeWidth="1.4"
                  />

                  {/* Soft cheek blush when eyes close or happy */}
                  <ellipse
                    cx="78"
                    cy="87"
                    rx="11"
                    ry="6"
                    fill="url(#owl-blush)"
                    className={cn(
                      'transition-opacity duration-200',
                      eyesClosed || mood === 'happy' ? 'opacity-90' : 'opacity-0'
                    )}
                  />
                  <ellipse
                    cx="146"
                    cy="87"
                    rx="11"
                    ry="6"
                    fill="url(#owl-blush)"
                    className={cn(
                      'transition-opacity duration-200',
                      eyesClosed || mood === 'happy' ? 'opacity-90' : 'opacity-0'
                    )}
                  />

                  {/* Left Eye */}
                  <g transform="translate(86 68)">
                    {/* Open eye */}
                    <g
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                      className={cn(
                        'transition-[transform,opacity] duration-150 ease-calm',
                        isClosed ? 'scale-y-0 opacity-0' : mood === 'error' ? 'scale-110 opacity-100' : 'scale-y-100 opacity-100'
                      )}
                    >
                      <circle r="15.5" fill="url(#owl-eye-ring)" />
                      <g
                        className="transition-transform duration-150 ease-calm"
                        style={{ transform: `translate3d(${pupilX}px, ${pupilY}px, 0)` }}
                      >
                        <circle r="12.2" fill="url(#owl-eye-iris)" />
                        <circle cx="-4.2" cy="-4.2" r="2.6" fill="#ffffff" fillOpacity="0.78" />
                        <circle cx="3.8" cy="4.2" r="1.2" fill="#baf4ff" fillOpacity="0.6" />
                      </g>
                    </g>
                    {/* Closed eyelid */}
                    <g
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                      className={cn(
                        'transition-[transform,opacity] duration-150 ease-calm',
                        isClosed ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                      )}
                    >
                      <path
                        d="M-12.5 -1C-8.5 7.5 8.5 7.5 12.5 -1"
                        stroke="#181529"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M-11.5 -1.5C-7.8 6 7.8 6 11.5 -1.5"
                        stroke="#9ceeff"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeOpacity="0.75"
                      />
                    </g>
                  </g>

                  {/* Right Eye (with iconic 4-point white sparkle inside!) */}
                  <g transform="translate(138 68)">
                    {/* Open eye */}
                    <g
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                      className={cn(
                        'transition-[transform,opacity] duration-150 ease-calm',
                        isClosed ? 'scale-y-0 opacity-0' : mood === 'error' ? 'scale-110 opacity-100' : 'scale-y-100 opacity-100'
                      )}
                    >
                      <circle r="15.5" fill="url(#owl-eye-ring)" />
                      <g
                        className="transition-transform duration-150 ease-calm"
                        style={{ transform: `translate3d(${pupilX}px, ${pupilY}px, 0)` }}
                      >
                        <circle r="12.2" fill="url(#owl-eye-iris)" />
                        <path
                          d="M0 -8.2L2.4 -2.4L8.2 0L2.4 2.4L0 8.2L-2.4 2.4L-8.2 0L-2.4 -2.4L0 -8.2Z"
                          fill="#ffffff"
                          className="owl-eye-star"
                        />
                      </g>
                    </g>
                    {/* Closed eyelid */}
                    <g
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                      className={cn(
                        'transition-[transform,opacity] duration-150 ease-calm',
                        isClosed ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                      )}
                    >
                      <path
                        d="M-12.5 -1C-8.5 7.5 8.5 7.5 12.5 -1"
                        stroke="#181529"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M-11.5 -1.5C-7.8 6 7.8 6 11.5 -1.5"
                        stroke="#9ceeff"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeOpacity="0.75"
                      />
                    </g>
                  </g>

                  {/* Beak & subtle chirp expression on happy/error */}
                  <g
                    style={{ transformBox: 'fill-box', transformOrigin: 'center top' }}
                    className={cn(
                      'transition-transform duration-200 ease-calm',
                      mood === 'happy' || mood === 'error' ? 'scale-y-110' : 'scale-y-100'
                    )}
                  >
                    <path
                      d="M99 84C99 77 105 73 112 73C119 73 125 77 125 84C125 91 119 96 112 96C105 96 99 91 99 84Z"
                      fill="url(#owl-beak)"
                      stroke="#b18ee0"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M101 85.5C106 89.2 118 89.2 123 85.5"
                      stroke="#cfaef6"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Front-layer paws resting OVER the top border of the auth card.
 */
export function AuthOwlPeekHands({
  grippingTight = false,
}: {
  grippingTight?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[102px] z-20 h-[30px] w-[224px] select-none"
    >
      <div className="owl-hands-grip h-full w-full">
        <div
          className={cn(
            'owl-paw-idle h-full w-full transition-transform duration-200 ease-calm',
            grippingTight ? 'scale-[1.04] -translate-y-0.5' : 'scale-100 translate-y-0'
          )}
        >
          <OwlHandsSvg />
        </div>
      </div>
    </div>
  );
}

function OwlHandsSvg() {
  return (
    <svg
      viewBox="0 0 224 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full drop-shadow-[0_3px_4px_rgba(12,10,24,0.38)]"
    >
      <defs>
        <linearGradient id="owl-paw" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#492e57" />
          <stop offset="100%" stopColor="#261934" />
        </linearGradient>
      </defs>

      {/* Left gripping paw */}
      <path
        d="M44 13C44 7.5 49 4 55 4C57.5 4 59.5 5 61 6.5C62.5 5 64.5 4 67 4C69.5 4 71.5 5 73 6.5C74.5 5.2 76.5 4.5 78.5 5C83 6 86 10 85.5 14.5C85 19.5 80 23 73.5 23.5L56 23.5C49 23.5 44 19 44 13Z"
        fill="url(#owl-paw)"
        stroke="#8b7be8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M58 7.5V16" stroke="#8b7be8" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M70 7.5V16" stroke="#8b7be8" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />

      {/* Right gripping paw */}
      <path
        d="M180 13C180 7.5 175 4 169 4C166.5 4 164.5 5 163 6.5C161.5 5 159.5 4 157 4C154.5 4 152.5 5 151 6.5C149.5 5.2 147.5 4.5 145.5 5C141 6 138 10 138.5 14.5C139 19.5 144 23 150.5 23.5L168 23.5C175 23.5 180 19 180 13Z"
        fill="url(#owl-paw)"
        stroke="#8b7be8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M166 7.5V16" stroke="#8b7be8" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M154 7.5V16" stroke="#8b7be8" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
