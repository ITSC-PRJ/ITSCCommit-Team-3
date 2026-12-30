'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './CrowButton';

interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  entityLabel: 'dự án' | 'task' | 'thành viên';
  itemName: string;
  impactSummary?: string;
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
  impactSummary,
}: ConfirmDeleteModalProps) {
  const [step, setStep] = useState<1 | 2>(1);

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
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-raised p-4">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-accent"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm text-ink-primary">
              <p>
                Bạn đang yêu cầu xóa {entityLabel}{' '}
                <strong className="font-medium">{itemName}</strong>
              </p>
              {impactSummary && (
                <p className="text-xs text-ink-secondary">{impactSummary}</p>
              )}
            </div>
          </div>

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
                Xác nhận lần 2 để xóa vĩnh viễn {entityLabel}{' '}
                <strong className="font-medium text-ink-primary">{itemName}</strong> khỏi hệ thống
              </p>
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
