"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ActionButton } from "@/components/ui/ActionButton";

interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  itemName: string;
  loading?: boolean;
}

export function ConfirmDeleteModal({
  open,
  onClose,
  onConfirm,
  itemName,
  loading = false,
}: ConfirmDeleteModalProps) {
  const [step, setStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (open) setStep(1);
  }, [open]);

  const handleClose = () => {
    if (loading) return;
    setStep(1);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={step === 1 ? "Xác nhận xóa công việc (Bước 1/2)" : "Cảnh báo lần cuối (Bước 2/2)"}
      size="sm"
    >
      {step === 1 ? (
        <div className="space-y-4">
          <div className="border-strong-token bg-raised flex items-start gap-3 rounded-xl border p-4">
            <AlertTriangle className="text-accent-brand mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <div className="space-y-1 text-sm text-ink-primary">
              <p>
                Bạn đang yêu cầu xóa công việc <strong className="font-medium">{itemName}</strong>
              </p>
              <p className="text-xs text-ink-secondary">
                Bấm tiếp tục để chuyển sang bước xác nhận lần hai
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <ActionButton variant="ghost" onClick={handleClose}>
              Hủy
            </ActionButton>
            <ActionButton variant="danger" onClick={() => setStep(2)}>
              Tiếp tục xóa
            </ActionButton>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#dc2626]/30 bg-[#dc2626]/10 p-4 dark:border-[#e5484d]/35 dark:bg-[#e5484d]/15">
            <Trash2
              className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626] dark:text-[#fca5a5]"
              strokeWidth={1.5}
            />
            <div className="space-y-1 text-sm text-ink-primary">
              <p className="font-medium text-[#b91c1c] dark:text-[#fca5a5]">
                Thao tác này không thể hoàn tác
              </p>
              <p className="text-xs text-ink-secondary">
                Xác nhận xóa vĩnh viễn công việc{" "}
                <strong className="font-medium text-ink-primary">{itemName}</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <ActionButton variant="secondary" disabled={loading} onClick={() => setStep(1)}>
              Quay lại
            </ActionButton>
            <ActionButton
              variant="danger"
              loading={loading}
              onClick={async () => {
                await onConfirm();
                setStep(1);
              }}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              Xóa vĩnh viễn
            </ActionButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
