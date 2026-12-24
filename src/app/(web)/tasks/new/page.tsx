'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { Button } from '@/components/ui/CrowButton';
import { TaskFormFields } from '@/components/tasks/TaskFormModal';

export default function NewTaskPage() {
  const router = useRouter();
  const { isAdmin, switchDemoRole } = useAppStore();

  if (!isAdmin) {
    return (
      <div className="soft-card rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-raised border border-hairline">
          <ShieldAlert className="h-5 w-5 text-[#dc2626] dark:text-[#e5484d]" strokeWidth={1.5} />
        </div>
        <h1 className="text-xl font-medium text-ink-primary">
          Không có quyền tạo task
        </h1>
        <p className="text-sm text-ink-secondary">
          Chỉ <strong>Admin</strong> mới có thể giao task mới.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Button variant="primary" onClick={() => switchDemoRole('admin')}>
            Chuyển sang Admin (Demo)
          </Button>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-lg border border-hairline bg-raised px-4 text-sm font-medium text-ink-primary"
          >
            Quay lại trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-fade-up">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-ink-primary transition-colors"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
        Quay lại trang chủ
      </Link>

      <div>
        <h1 className="text-2xl font-medium text-ink-primary">
          Tạo task mới
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Giao việc kèm deadline, danh sách checklist và thành viên tham gia
        </p>
      </div>

      <div className="soft-card rounded-2xl p-6">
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
