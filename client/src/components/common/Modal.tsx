import type { ReactNode } from "react";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export function Modal({ open, onClose, title, children }: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[24px] border border-[#BD83FF]/30 bg-[#230D40] p-5 text-white shadow-2xl"
      >
        {title && (
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">{title}</h3>
            <button
              onClick={onClose}
              className="rounded-full bg-white/10 p-1.5 text-[#D8C9EA] hover:bg-white/20"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
