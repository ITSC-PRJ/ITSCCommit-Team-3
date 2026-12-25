import type { ChecklistItem, DiffSegment, Task } from '@/components/crowflow/types';
import { uid } from './utils';

export function serializeChecklistMarkdown(items: ChecklistItem[]): string {
  return items.map((item) => `- [${item.completed ? 'x' : ' '}] ${item.text}`).join('\n');
}

export function parseChecklistMarkdown(
  markdown: string,
  existingItems: ChecklistItem[] = [],
  markNewAsHighlighted = false
): ChecklistItem[] {
  const lines = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const existingByText = new Map<string, ChecklistItem>();
  existingItems.forEach((item) => {
    existingByText.set(item.text.trim().toLowerCase(), item);
  });

  const usedIds = new Set<string>();
  const result: ChecklistItem[] = [];

  for (const line of lines) {
    const match = line.match(/^[-*]\s*\[([ xX])\]\s*(.+)$/);
    const completed = match ? match[1].toLowerCase() === 'x' : false;
    const text = (match ? match[2] : line.replace(/^[-*]\s+/, '')).trim();
    if (!text) continue;

    const existing = existingByText.get(text.toLowerCase());
    if (existing && !usedIds.has(existing.id)) {
      usedIds.add(existing.id);
      result.push({
        id: existing.id,
        text,
        completed: match ? completed : existing.completed,
        isHighlighted: existing.isHighlighted ?? false,
      });
    } else {
      result.push({
        id: uid('chk'),
        text,
        completed,
        isHighlighted: markNewAsHighlighted ? true : false,
      });
    }
  }

  return result;
}

/**
 * Word-level LCS diff highlighting added or modified tokens inside newText.
 */
export function computeWordDiff(oldText: string, newText: string): DiffSegment[] {
  const tokenize = (s: string) => s.split(/(\s+)/).filter((t) => t.length > 0);
  const a = tokenize(oldText);
  const b = tokenize(newText);

  if (oldText === newText) {
    return newText ? [{ text: newText, added: false }] : [];
  }

  // Fallback for very long texts to keep UI instantaneous
  if (a.length * b.length > 40000) {
    return [{ text: newText, added: true }];
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;

  while (j < n) {
    if (i < m && a[i] === b[j]) {
      raw.push({ text: b[j], added: false });
      i++;
      j++;
    } else if (i < m && dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      raw.push({ text: b[j], added: true });
      j++;
    }
  }

  // Merge adjacent segments with identical `added` flag
  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.added === seg.added) {
      prev.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }

  // Trim isolated whitespace-only highlights so green tint stays clean
  return merged.map((seg) =>
    seg.added && seg.text.trim().length === 0 ? { ...seg, added: false } : seg
  );
}

export interface TaskEditPayload {
  title: string;
  description: string;
  deadline: string;
  assignee?: string;
  assigneeIds: string[];
  checklistMarkdown: string;
}

export function applyTaskEditWithHighlights(
  prevTask: Task,
  updates: TaskEditPayload,
  editorName: string
): Task {
  const nextTitle = updates.title.trim();
  const nextDesc = updates.description.trim();
  const titleChanged = nextTitle !== prevTask.title.trim();
  const descChanged = nextDesc !== prevTask.description.trim();

  const segments = descChanged
    ? computeWordDiff(prevTask.description.trim(), nextDesc)
    : prevTask.highlightedDescriptionSegments;

  const nextChecklist = parseChecklistMarkdown(
    updates.checklistMarkdown,
    prevTask.checklist,
    true
  );

  const checklistChanged = nextChecklist.some((item) => item.isHighlighted);
  const anyHighlight =
    titleChanged ||
    Boolean(descChanged && segments?.some((s) => s.added)) ||
    checklistChanged ||
    prevTask.hasUnreadChanges;

  // Derive task status smoothly if checklist exists and status isn't manually overridden
  const totalChecks = nextChecklist.length;
  const doneChecks = nextChecklist.filter((c) => c.completed).length;
  let nextStatus = prevTask.status;
  if (totalChecks > 0 && doneChecks === totalChecks) {
    nextStatus = 'Hoàn thành';
  } else if (totalChecks > 0 && doneChecks < totalChecks && prevTask.status === 'Hoàn thành') {
    nextStatus = 'Đang làm';
  }

  return {
    ...prevTask,
    title: nextTitle,
    titleHighlighted: titleChanged ? true : prevTask.titleHighlighted,
    description: nextDesc,
    highlightedDescriptionSegments: segments,
    deadline: updates.deadline,
    assignee: updates.assignee ?? prevTask.assignee,
    assigneeIds: updates.assigneeIds,
    checklist: nextChecklist,
    status: nextStatus,
    hasUnreadChanges: anyHighlight,
    lastUpdatedAt: new Date().toISOString(),
    lastUpdatedBy: editorName,
  };
}
