'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ProjectDetailView } from '@/components/projects/ProjectDetailView';

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  return <ProjectDetailView idOrCode={params.id ?? ''} backHref="/" backLabel="Quay lại trang chủ" />;
}
