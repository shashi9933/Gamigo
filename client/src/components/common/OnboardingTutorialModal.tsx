import { HelpCircle, Sparkles, X } from "lucide-react";
import { PAGE_TUTORIALS, type PageTutorialId } from "../../utils/onboarding";

interface OnboardingTutorialModalProps {
  pageId: PageTutorialId;
  open: boolean;
  onClose: () => void;
}

export function OnboardingTutorialModal({
  pageId,
  open,
  onClose
}: OnboardingTutorialModalProps) {
  if (!open) return null;
  const spec = PAGE_TUTORIALS[pageId];
  if (!spec) return null;

  return (
    <div
      className="fixed inset-0 z-[135] flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-[26px] border-2 border-[#FFD43B]/55 bg-[#1B0C33] text-white shadow-2xl"
      >
        {/* Header */}
        <div
          style={{
            background:
              "linear-gradient(135deg, rgba(148,46,255,0.42), rgba(14,165,233,0.34))"
          }}
          className="relative flex items-start justify-between gap-3 border-b border-white/10 p-4"
        >
          <div className="min-w-0 pr-6">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD43B] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#170B2B]">
              <Sparkles className="h-3 w-3" />
              Newcomer Tour
            </span>
            <h3 className="mt-1.5 flex items-center gap-1.5 font-display text-lg font-black text-white">
              <HelpCircle className="h-5 w-5 shrink-0 text-[#38BDF8]" />
              <span>{spec.title}</span>
            </h3>
            <p className="mt-0.5 text-[11.5px] font-semibold text-[#E9D5FF]">
              {spec.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-black/35 p-1.5 text-white/90 transition hover:bg-black/55 active:scale-90"
            aria-label="Close newcomer tour"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Feature Cards */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3.5 text-xs">
          {spec.items.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/12 bg-black/25 p-3"
            >
              <div className="flex items-center gap-2">
                <span
                  style={{
                    backgroundColor: `${item.accentHex}26`,
                    color: item.accentHex,
                    borderColor: `${item.accentHex}55`
                  }}
                  className="rounded-full border px-2 py-0.5 text-[10px] font-black tracking-wide"
                >
                  {item.badge}
                </span>
                <p className="font-extrabold text-white">{item.title}</p>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#D8C9EA]">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        {/* Footer CTA */}
        <div className="border-t border-white/10 bg-[#140826] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="gm-create-btn flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-sm font-extrabold"
          >
            Got it, Continue!
          </button>
        </div>
      </div>
    </div>
  );
}
