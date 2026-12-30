import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Delete',
  busy = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-sm">
      <p className="text-sm text-[#5C5850] leading-relaxed mb-6">{description}</p>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#5C5850] hover:bg-[#F3EFE7] transition-colors cursor-pointer whitespace-nowrap"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="px-5 py-2.5 rounded-xl text-sm font-medium bg-[#A85454] text-white hover:bg-[#934646] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {busy ? 'Removing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
