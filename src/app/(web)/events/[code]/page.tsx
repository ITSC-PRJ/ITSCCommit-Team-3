'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ProjectDetailView } from '@/components/projects/ProjectDetailView';

export default function EventCodeDetailPage() {
  const params = useParams<{ code: string }>();
  return (
    <ProjectDetailView
      idOrCode={params.code ?? ''}
      backHref="/events"
      backLabel="Quay lại danh sách sự kiện"
    />
  );
}
