import React from 'react';
import type { DiffSegment } from '@/components/crowflow/types';

interface DiffHighlightedTextProps {
  text: string;
  segments?: DiffSegment[];
  hasUnreadChanges: boolean;
}

export function DiffHighlightedText({
  text,
  segments,
  hasUnreadChanges,
}: DiffHighlightedTextProps) {
  if (!hasUnreadChanges || !segments || segments.length === 0) {
    return <p className="text-sm leading-relaxed text-ink-secondary whitespace-pre-wrap">{text}</p>;
  }

  return (
    <p className="text-sm leading-relaxed text-ink-secondary whitespace-pre-wrap">
      {segments.map((seg, idx) =>
        seg.added ? (
          <mark key={idx} className="diff-highlight">
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </p>
  );
}
