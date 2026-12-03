import { useState } from "react";
import { Check, Palette, X } from "lucide-react";
import { BOARD_THEMES, type BoardThemeId } from "../../../utils/boardThemes";
import { triggerHaptic } from "../../../utils/sound";

interface BoardThemePickerProps {
  currentThemeId: BoardThemeId;
  onSelectTheme: (id: BoardThemeId) => void;
  compact?: boolean;
  placement?: "top" | "bottom";
  canEdit?: boolean;
}

export function BoardThemePicker({
  currentThemeId,
  onSelectTheme,
  compact = false,
  placement = "top",
  canEdit = true
}: BoardThemePickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          triggerHaptic(10);
          setOpen((v) => !v);
        }}
        className={`flex cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-full border border-white/25 bg-[#170B2B]/90 text-white shadow transition active:scale-90 ${
          compact ? "h-7 w-7" : "h-7 px-2 text-[10.5px] font-extrabold"
        }`}
        aria-label="Choose board & background theme"
        title="Board & Background Color"
      >
        <Palette className="h-3.5 w-3.5 text-[#FFD43B]" />
        {!compact && <span className="hidden sm:inline">Theme</span>}
      </button>

      {open && (
        <>
          <div
            onPointerDown={() => setOpen(false)}
            className="fixed inset-0 z-40"
            aria-hidden="true"
          />
          <div
            className={`fixed z-50 w-[min(92vw,340px)] rounded-[24px] border border-white/25 bg-[#1B0B36]/98 p-3 shadow-[0_18px_46px_rgba(0,0,0,0.75)] ${
              placement === "top"
                ? "right-2 top-[92px] sm:right-3"
                : "bottom-20 left-1/2 -translate-x-1/2"
            }`}
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <p className="font-display text-xs font-black uppercase tracking-wider text-[#FFD43B]">
                {canEdit ? "Room Theme (For All)" : "Room Theme (Host Set)"}
              </p>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setOpen(false);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white"
                aria-label="Close theme picker"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {!canEdit && (
              <p className="mb-2 rounded-xl bg-white/10 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#D8C9EA]">
                The room owner controls the table theme for everyone in this room.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              {BOARD_THEMES.map((theme) => {
                const active = theme.id === currentThemeId;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    disabled={!canEdit}
                    onPointerDown={(e) => {
                      if (!canEdit) return;
                      e.preventDefault();
                      triggerHaptic(12);
                      onSelectTheme(theme.id);
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-2 text-left transition ${
                      canEdit ? "active:scale-95" : "cursor-not-allowed opacity-75"
                    } ${
                      active
                        ? "border-[#FFD43B] bg-white/15 shadow-[0_0_16px_rgba(255,212,59,0.25)]"
                        : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-extrabold text-white">
                        {theme.name}
                      </p>
                      <p className="truncate text-[9px] font-semibold text-white/65">
                        {theme.tagline}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center -space-x-1.5">
                      {theme.previewSwatch.map((hex, i) => (
                        <span
                          key={i}
                          style={{ backgroundColor: hex }}
                          className="h-4 w-4 rounded-full border border-white/75 shadow"
                        />
                      ))}
                      {active && (
                        <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#FFD43B] text-[#170B2B]">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
