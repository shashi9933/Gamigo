import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

interface SectionHeaderProps {
  icon: ReactNode;
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeader({
  icon,
  title,
  actionLabel = "See All",
  onAction
}: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-1">
      <div className="flex items-center gap-2">
        <span className="text-[#BD83FF]">{icon}</span>
        <h2 className="gm-section-heading font-display font-bold text-white">
          {title}
        </h2>
      </div>

      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1 rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 px-3 py-1 text-xs font-bold text-[#D8C9EA] transition hover:bg-[#421B70] active:scale-95"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
