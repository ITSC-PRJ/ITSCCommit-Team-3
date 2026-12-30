'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { TaskFormFields } from '@/components/tasks/TaskFormModal';

export default function NewTaskPage() {
  const router = useRouter();
  const { hydrated, isAdmin } = useAppStore();

  useEffect(() => {
    if (hydrated && !isAdmin) {
      router.replace('/');
    }
  }, [hydrated, isAdmin, router]);

  if (!hydrated) {
    return (
      <div className="mx-auto my-12 max-w-md soft-card rounded-2xl px-6 py-4 text-center text-sm text-ink-secondary">
        Đang tải…
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-fade-up">
      <Link
        href="/"
        className="inline-flex min-h-10 sm:min-h-0 items-center gap-2 text-sm text-ink-secondary hover:text-ink-primary transition-colors"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        Quay lại trang chủ
      </Link>

      <div>
        <h1 className="text-xl sm:text-2xl font-medium text-ink-primary">
          Tạo task mới
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Giao việc kèm deadline (GMT+7), danh sách checklist và thành viên tham gia
        </p>
      </div>

      <div className="soft-card rounded-2xl p-4 sm:p-6">
        <TaskFormFields
          mode="create"
          onSuccess={(taskId) => {
            if (taskId) router.push(`/tasks/${taskId}`);
            else router.push('/');
          }}
          onCancel={() => router.back()}
        />
      </div>
    </div>
  );
}
