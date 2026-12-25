'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/components/crowflow/utils';

interface AuthOwlPeekProps {
  /** Close the owl's eyes when the password is visible */
  eyesClosed: boolean;
}

/**
 * Peeking owl/crow mascot derived from the CrowFlow logo artwork:
 * 1) Paws grip the top border of the auth card
 * 2) Head peeks up from behind the card edge
 * 3) Eyes open — and smoothly close whenever password visibility is turned on
 */
export function AuthOwlPeekHead({ eyesClosed }: AuthOwlPeekProps) {
  const [awake, setAwake] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAwake(true);
      return;
    }
    const id = window.setTimeout(() => setAwake(true), 580);
    return () => window.clearTimeout(id);
  }, []);

  const isClosed = eyesClosed || !awake;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-0 mx-auto h-[108px] w-[224px] overflow-hidden -mb-[1px] select-none"
    >
      <div className="owl-peek-head h-full w-full">
        <div
          className={cn(
            'h-full w-full transition-transform duration-200 ease-calm',
            eyesClosed ? 'translate-y-1.5' : 'translate-y-0'
          )}
        >
          <svg
            viewBox="0 0 224 114"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full"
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
            </defs>

            {/* Subtle accent sparkles matching the mascot logo */}
            <path
              d="M178 16L180.4 22.6L187 25L180.4 27.4L178 34L175.6 27.4L169 25L175.6 22.6L178 16Z"
              fill="url(#owl-star-blue)"
              className={cn(
                'transition-opacity duration-300',
                awake ? 'opacity-90' : 'opacity-0'
              )}
            />
            <path
              d="M192 31L193.5 35.5L198 37L193.5 38.5L192 43L190.5 38.5L186 37L190.5 35.5L192 31Z"
              fill="#62dfff"
              className={cn(
                'transition-opacity duration-300',
                awake ? 'opacity-85' : 'opacity-0'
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

            {/* Left Eye */}
            <g transform="translate(86 68)">
              {/* Open eye */}
              <g
                style={{ transformOrigin: '0px 0px' }}
                className={cn(
                  'transition-[transform,opacity] duration-200 ease-calm',
                  isClosed ? 'scale-y-0 opacity-0' : 'scale-y-100 opacity-100'
                )}
              >
                <circle r="15.5" fill="url(#owl-eye-ring)" />
                <circle r="12.2" fill="url(#owl-eye-iris)" />
                <circle cx="-4.2" cy="-4.2" r="2.6" fill="#ffffff" fillOpacity="0.72" />
              </g>
              {/* Closed eyelid */}
              <g
                style={{ transformOrigin: '0px 0px' }}
                className={cn(
                  'transition-[transform,opacity] duration-200 ease-calm',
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
                style={{ transformOrigin: '0px 0px' }}
                className={cn(
                  'transition-[transform,opacity] duration-200 ease-calm',
                  isClosed ? 'scale-y-0 opacity-0' : 'scale-y-100 opacity-100'
                )}
              >
                <circle r="15.5" fill="url(#owl-eye-ring)" />
                <circle r="12.2" fill="url(#owl-eye-iris)" />
                {/* 4-point white sparkle from mascot */}
                <path
                  d="M0 -8.2L2.4 -2.4L8.2 0L2.4 2.4L0 8.2L-2.4 2.4L-8.2 0L-2.4 -2.4L0 -8.2Z"
                  fill="#ffffff"
                />
              </g>
              {/* Closed eyelid */}
              <g
                style={{ transformOrigin: '0px 0px' }}
                className={cn(
                  'transition-[transform,opacity] duration-200 ease-calm',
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

            {/* Beak & feathered cheek contour */}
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
          </svg>
        </div>
      </div>
    </div>
  );
}

/**
 * Front-layer paws resting OVER the top border of the auth card.
 */
export function AuthOwlPeekHands() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[94px] z-20 h-[30px] w-[224px] select-none"
    >
      <div className="owl-hands-grip h-full w-full">
        <OwlHandsSvg />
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

/**
 * Scaled-down tilted owl/crow peeking out from the top-right corner of a project card on hover.
 */
export function OwlCornerPeek() {
  return (
    <>
      {/* Head layer behind card border */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-[34px] right-3 z-0 h-[42px] w-[82px] overflow-hidden origin-bottom rotate-[18deg] transition-transform duration-150 ease-calm group-hover:-translate-y-0.5"
      >
        <div
          className={cn(
            'h-full w-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.38,0.64,1)]',
            'translate-y-9 opacity-0 group-hover:translate-y-0 group-hover:opacity-100'
          )}
        >
          <svg
            viewBox="0 0 224 114"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id="owl-c-body" x1="112" y1="18" x2="112" y2="114" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1b182c" />
                <stop offset="100%" stopColor="#100e1c" />
              </linearGradient>
              <radialGradient id="owl-c-face" cx="50%" cy="46%" r="55%">
                <stop offset="0%" stopColor="#777494" />
                <stop offset="72%" stopColor="#625e7d" />
                <stop offset="100%" stopColor="#524e6c" />
              </radialGradient>
              <linearGradient id="owl-c-iris" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#262bff" />
                <stop offset="60%" stopColor="#464cf9" />
                <stop offset="100%" stopColor="#6b6ef9" />
              </linearGradient>
              <linearGradient id="owl-c-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#baf4ff" />
                <stop offset="100%" stopColor="#58dcff" />
              </linearGradient>
              <linearGradient id="owl-c-beak" x1="112" y1="74" x2="112" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#5c3366" />
                <stop offset="100%" stopColor="#3c1e46" />
              </linearGradient>
              <linearGradient id="owl-c-star" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3842ff" />
                <stop offset="100%" stopColor="#7d72ff" />
              </linearGradient>
            </defs>
            <path
              d="M178 16L180.4 22.6L187 25L180.4 27.4L178 34L175.6 27.4L169 25L175.6 22.6L178 16Z"
              fill="url(#owl-c-star)"
            />
            <path
              d="M192 31L193.5 35.5L198 37L193.5 38.5L192 43L190.5 38.5L186 37L190.5 35.5L192 31Z"
              fill="#62dfff"
            />
            <path
              d="M46 114C46 68 62 34 84 26C78 16 80 7 89 7C95 7 98 13 99 18C103 13 108 12 111 16C113 18 112 22 110 24C148 22 178 58 178 114Z"
              fill="url(#owl-c-body)"
              stroke="#8b7be8"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <ellipse
              cx="112"
              cy="80"
              rx="54"
              ry="46"
              fill="url(#owl-c-face)"
              stroke="#8790c9"
              strokeOpacity="0.4"
              strokeWidth="1.6"
            />
            {/* Left Eye */}
            <g transform="translate(86 68)">
              <circle r="15.5" fill="url(#owl-c-ring)" />
              <circle r="12.2" fill="url(#owl-c-iris)" />
              <circle cx="-4.2" cy="-4.2" r="2.6" fill="#ffffff" fillOpacity="0.78" />
            </g>
            {/* Right Eye with 4-point sparkle */}
            <g transform="translate(138 68)">
              <circle r="15.5" fill="url(#owl-c-ring)" />
              <circle r="12.2" fill="url(#owl-c-iris)" />
              <path
                d="M0 -8.2L2.4 -2.4L8.2 0L2.4 2.4L0 8.2L-2.4 2.4L-8.2 0L-2.4 -2.4L0 -8.2Z"
                fill="#ffffff"
              />
            </g>
            {/* Beak */}
            <path
              d="M99 84C99 77 105 73 112 73C119 73 125 77 125 84C125 91 119 96 112 96C105 96 99 91 99 84Z"
              fill="url(#owl-c-beak)"
              stroke="#b18ee0"
              strokeWidth="2"
            />
            <path
              d="M101 85.5C106 89.2 118 89.2 123 85.5"
              stroke="#cfaef6"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      {/* Tiny paws gripping over the card's top-right edge */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none select-none absolute -top-[4px] right-[14px] z-20 h-[12px] w-[78px] origin-center rotate-[12deg]',
          'transition-[transform,opacity] duration-200 ease-calm',
          'translate-y-1 scale-90 opacity-0 group-hover:-translate-y-0.5 group-hover:scale-100 group-hover:opacity-100'
        )}
      >
        <OwlHandsSvg />
      </div>
    </>
  );
}
