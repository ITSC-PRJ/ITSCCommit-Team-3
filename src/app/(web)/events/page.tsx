'use client';

import React, { Suspense } from 'react';
import { ProjectsDashboard } from '@/components/projects/ProjectsDashboard';

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-card/60 border border-hairline" />}>
      <ProjectsDashboard mode="events" />
    </Suspense>
  );
}
