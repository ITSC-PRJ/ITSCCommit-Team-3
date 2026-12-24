import React from 'react';
import { cn } from '@/components/crowflow/utils';

interface CrowMascotProps {
  className?: string;
  size?: number;
}

/**
 * CrowFlow mascot logo (transparent PNG served from /public/logo.png).
 */
export function CrowMascot({ className, size = 32 }: CrowMascotProps) {
  return (
    <img
      src="/logo.png"
      alt="CrowFlow"
      width={size}
      height={size}
      draggable={false}
      className={cn('shrink-0 object-contain select-none', className)}
    />
  );
}
