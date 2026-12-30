import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2C2A26]/40 backdrop-blur-[2px] p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} bg-[#FAF8F4] sm:bg-white rounded-t-3xl sm:rounded-3xl border border-[#EAE5DC] shadow-xl max-h-[92vh] flex flex-col overflow-hidden`}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#D7CFC1] mx-auto mt-2.5 shrink-0" />
        <div className="flex items-start justify-between gap-4 px-6 py-4 sm:py-5 border-b border-[#EAE5DC] shrink-0">
          <div className="min-w-0">
            <h2 id="modal-title" className="text-xl font-serif text-[#2C2A26] leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#7A756C] mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[40px] min-w-[40px] -mr-2 rounded-xl flex items-center justify-center text-[#5C5850] hover:bg-[#F3EFE7] hover:text-[#2C2A26] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5 flex-1 pb-safe">
          {children}
        </div>
      </div>
    </div>
  );
}
