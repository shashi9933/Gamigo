import type { ReactNode } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[26px] border border-[#BD83FF]/25 bg-[#230D40] p-4 pb-[calc(100px+env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-[26px] sm:pb-6"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        {title && (
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">{title}</h3>
            <button
              onClick={onClose}
              className="rounded-full bg-white/10 p-1.5 text-[#D8C9EA] hover:bg-white/20"
              aria-label="Close sheet"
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
