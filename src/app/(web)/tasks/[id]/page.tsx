'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { TaskDetailView } from '@/components/tasks/TaskDetailView';

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  return <TaskDetailView taskId={params.id ?? ''} />;
}
