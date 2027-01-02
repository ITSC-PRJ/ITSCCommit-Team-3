'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './CrowButton';

export interface ConfirmDeleteItem {
  id: string;
  code?: string;
  name: string;
  statusLabel?: string;
}

interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  entityLabel: 'dự án' | 'task' | 'thành viên';
  itemName: string;
  itemCount?: number;
  impactSummary?: string;
  activeWarningTitle?: string;
  activeWarningBody?: string;
  removableItems?: ConfirmDeleteItem[];
  removableListTitle?: string;
  onRemoveItem?: (id: string) => void;
}

/**
 * Two-step destructive confirmation modal requiring users to confirm twice.
 */
export function ConfirmDeleteModal({
  open,
  onClose,
  onConfirm,
  entityLabel,
  itemName,
  itemCount,
  impactSummary,
  activeWarningTitle,
  activeWarningBody,
  removableItems,
  removableListTitle = 'Dự án đã giao / đang làm',
  onRemoveItem,
}: ConfirmDeleteModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const isPlural = (itemCount ?? 1) > 1;

  useEffect(() => {
    if (open) setStep(1);
  }, [open]);

  const handleClose = () => {
    setStep(1);
    onClose();
  };

  const handleFinalConfirm = () => {
    setStep(1);
    onConfirm();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        step === 1
          ? `Xác nhận xóa ${entityLabel} (Bước 1/2)`
          : `Cảnh báo lần cuối (Bước 2/2)`
      }
      size="sm"
    >
      {step === 1 ? (
        <div className="space-y-4">
          {activeWarningBody && (
            <div
              className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/12 p-4"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div className="space-y-1 text-xs leading-relaxed text-ink-primary">
                {activeWarningTitle && (
                  <p className="font-semibold text-amber-700 dark:text-amber-300">
                    {activeWarningTitle}
                  </p>
                )}
                <p className="text-ink-primary/90">{activeWarningBody}</p>
              </div>
            </div>
          )}

          {removableItems && removableItems.length > 0 ? (
            <div className="rounded-xl border border-[var(--border-strong)] bg-raised p-4 space-y-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-ink-primary">
                  {removableListTitle} ({removableItems.length})
                </p>
                {impactSummary && (
                  <p className="text-xs text-ink-secondary">{impactSummary}</p>
                )}
              </div>

              <ul
                className="max-h-48 overflow-y-auto overscroll-contain space-y-2"
                aria-label={removableListTitle}
              >
                {removableItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-card/90 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.code && (
                          <span
                            translate="no"
                            className="font-mono text-[11px] font-medium text-ink-secondary"
                          >
                            {item.code}
                          </span>
                        )}
                        {item.statusLabel && (
                          <span className="inline-flex items-center rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            {item.statusLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-ink-primary truncate">
                        {item.name}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem?.(item.id)}
                      aria-label={`Bỏ ${item.name} khỏi danh sách xóa`}
                      title="Bỏ khỏi danh sách xóa"
                      className="inline-flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-hairline bg-raised text-ink-muted hover:border-[var(--border-strong)] hover:text-ink-primary hover:bg-card transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-raised p-4">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div className="space-y-1 text-sm text-ink-primary">
                <p>
                  Bạn đang yêu cầu xóa{' '}
                  {!isPlural && `${entityLabel} `}
                  <strong className="font-medium">{itemName}</strong>
                </p>
                {impactSummary && (
                  <p className="text-xs text-ink-secondary">{impactSummary}</p>
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-ink-secondary">
            Nhấn <strong>Tiếp tục xóa</strong> để chuyển sang bước xác nhận lần thứ hai
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={handleClose}>
              Hủy
            </Button>
            <Button variant="danger" onClick={() => setStep(2)}>
              Tiếp tục xóa
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#dc2626]/30 dark:border-[#e5484d]/35 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 p-4">
            <Trash2
              className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626] dark:text-[#f29598]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm text-ink-primary">
              <p className="font-medium text-[#b91c1c] dark:text-[#f29598]">
                Thao tác này không thể hoàn tác
              </p>
              <p className="text-xs text-ink-secondary">
                Xác nhận lần 2 để xóa vĩnh viễn{' '}
                {!isPlural && `${entityLabel} `}
                <strong className="font-medium text-ink-primary">{itemName}</strong> khỏi hệ thống
              </p>
              {activeWarningBody && (
                <p className="pt-1 text-xs font-medium text-[#b91c1c] dark:text-[#f29598]">
                  {activeWarningBody}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setStep(1)}>
              Quay lại
            </Button>
            <Button variant="danger" onClick={handleFinalConfirm}>
              <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Xóa vĩnh viễn
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
