'use client';

import React, { Suspense, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AmbientBackdrop } from './AmbientBackdrop';
import { Navbar } from './Navbar';
import { ToastContainer } from '@/components/ui/Toast';
import { CrowPet } from '@/components/ui/CrowPet';
import { useAppStore } from '@/components/crowflow/store';

const AUTH_ROUTES = new Set(['/login', '/register']);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, currentUser } = useAppStore();
  const isAuthPage = AUTH_ROUTES.has(pathname);
  const needsAuthRedirect = hydrated && !isAuthPage && !currentUser;

  useEffect(() => {
    if (needsAuthRedirect) {
      router.replace('/login');
    }
  }, [needsAuthRedirect, router]);

  return (
    <div className="min-h-dvh relative flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:border focus:border-[var(--accent-border)] focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink-primary focus:shadow-lg"
      >
        Bỏ qua đến nội dung chính
      </a>
      <AmbientBackdrop />
      {!isAuthPage && currentUser && (
        <Suspense fallback={<div className="h-14 bg-canvas border-b border-hairline" />}>
          <Navbar />
        </Suspense>
      )}
      <main
        id="main-content"
        tabIndex={-1}
        className={
          isAuthPage
            ? 'relative z-[2] flex-1 flex flex-col focus:outline-none'
            : 'relative z-[2] flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-32 lg:pb-20 focus:outline-none'
        }
      >
        {hydrated && (isAuthPage || currentUser) ? (
          children
        ) : (
          <div className="space-y-6" aria-busy="true" aria-label="Đang tải dữ liệu">
            <div className="h-8 w-56 rounded-lg bg-raised border border-hairline" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="h-48 rounded-2xl bg-card border border-hairline" />
              <div className="h-48 rounded-2xl bg-card border border-hairline" />
              <div className="h-48 rounded-2xl bg-card border border-hairline" />
            </div>
          </div>
        )}
      </main>
      <ToastContainer />
      {hydrated && !isAuthPage && currentUser && <CrowPet />}
    </div>
  );
}
