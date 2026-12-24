'use client';

import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { formatDateTimeVN } from '@/components/crowflow/utils';
import { Button } from '@/components/ui/CrowButton';
import { RoleBadge } from '@/components/ui/Badge';

export function GoogleSheetsSyncPanel() {
  const { clubMembers, tasks, lastSheetsSyncAt, syncGoogleSheets } = useAppStore();
  const [syncing, setSyncing] = useState(false);

  const summaryRows = useMemo(() => {
    return clubMembers.map((u) => {
      const assignedTasks = tasks.filter((t) => t.assigneeIds.includes(u.id));
      const doneTasks = assignedTasks.filter((t) => t.status === 'completed').length;
      const percent =
        assignedTasks.length === 0 ? 0 : Math.round((doneTasks / assignedTasks.length) * 100);
      return {
        user: u,
        assignedCount: assignedTasks.length,
        doneCount: doneTasks,
        percent,
      };
    });
  }, [clubMembers, tasks]);

  const handleSync = () => {
    setSyncing(true);
    window.setTimeout(() => {
      syncGoogleSheets();
      setSyncing(false);
    }, 550);
  };

  return (
    <section className="soft-card rounded-2xl overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-hairline p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised border border-hairline">
            <FileSpreadsheet className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-medium text-ink-primary">
                Thống kê qua Google Sheet (mô phỏng)
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-accent-soft border border-[var(--accent-border)] px-2 py-0.5 text-xs font-medium text-accent">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Đã kết nối
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-secondary tabular-nums">
              Bảng tính: <code className="font-mono text-ink-primary">ITSC_CrowFlow_Master_2026</code>
              {lastSheetsSyncAt ? ` · Đồng bộ lúc ${formatDateTimeVN(lastSheetsSyncAt)}` : ''}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="md"
          loading={syncing}
          onClick={handleSync}
        >
          {!syncing && <RefreshCw className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />}
          {syncing ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-raised border-b border-hairline text-xs font-medium text-ink-muted">
              <th className="py-3 pl-5 pr-3 w-10 font-mono">#</th>
              <th className="py-3 px-3">A · Thành viên</th>
              <th className="py-3 px-3">B · Chức vụ CLB</th>
              <th className="py-3 px-3">C · Vai trò</th>
              <th className="py-3 px-3 text-right">D · Task được giao</th>
              <th className="py-3 px-3 text-right">E · Hoàn thành</th>
              <th className="py-3 pl-3 pr-5 text-right">F · Tiến độ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline text-sm">
            {summaryRows.map((row, idx) => (
              <tr
                key={row.user.id}
                className="hover:bg-raised/40 transition-colors"
              >
                <td className="py-3 pl-5 pr-3 font-mono text-xs text-ink-muted tabular-nums">
                  {idx + 1}
                </td>
                <td className="py-3 px-3 font-medium text-ink-primary whitespace-nowrap">
                  {row.user.name}
                </td>
                <td className="py-3 px-3 text-ink-secondary whitespace-nowrap">
                  {row.user.position}
                </td>
                <td className="py-3 px-3">
                  <RoleBadge role={row.user.role} />
                </td>
                <td className="py-3 px-3 text-right font-mono text-ink-primary tabular-nums">
                  {row.assignedCount}
                </td>
                <td className="py-3 px-3 text-right font-mono text-accent tabular-nums">
                  {row.doneCount}
                </td>
                <td className="py-3 pl-3 pr-5 text-right font-mono font-medium text-ink-primary tabular-nums">
                  {row.percent}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
