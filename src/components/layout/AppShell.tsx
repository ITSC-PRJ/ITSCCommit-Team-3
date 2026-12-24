'use client';

import React, { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { AmbientBackdrop } from './AmbientBackdrop';
import { Navbar } from './Navbar';
import { DemoRoleSwitcher } from './DemoRoleSwitcher';
import { ToastContainer } from '@/components/ui/Toast';
import { useAppStore } from '@/components/crowflow/store';

const AUTH_ROUTES = new Set(['/login', '/register']);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { hydrated } = useAppStore();
  const isAuthPage = AUTH_ROUTES.has(pathname);

  return (
    <div className="min-h-dvh relative flex flex-col">
      <AmbientBackdrop />
      {!isAuthPage && (
        <Suspense fallback={<div className="h-14 bg-canvas border-b border-hairline" />}>
          <Navbar />
        </Suspense>
      )}
      <main
        className={
          isAuthPage
            ? 'relative z-[2] flex-1 flex flex-col'
            : 'relative z-[2] flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-32 lg:pb-20'
        }
      >
        {hydrated ? (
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
      {!isAuthPage && <DemoRoleSwitcher />}
      <ToastContainer />
    </div>
  );
}
