import { ArrowRight, BookOpen, CheckCircle2, Clock, Gamepad2, Play, Sparkles, Trophy, X } from "lucide-react";
import type { GameId } from "@shared/engine";
import { GAME_RULES_MAP } from "../../utils/gameRules";

interface GameRulesModalProps {
  gameId: GameId | null;
  open: boolean;
  isFirstTime?: boolean;
  timerPaused?: boolean;
  onClose: () => void;
  onPlayNow?: (gameId: GameId) => void;
}

export function GameRulesModal({
  gameId,
  open,
  isFirstTime = false,
  timerPaused = false,
  onClose,
  onPlayNow
}: GameRulesModalProps) {
  if (!open || !gameId) return null;
  const spec = GAME_RULES_MAP[gameId];
  if (!spec) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ borderColor: spec.theme.borderColor }}
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-[26px] border-2 bg-[#1B0C33] text-white shadow-2xl"
      >
        {/* Themed Header Banner */}
        <div
          style={{ background: spec.theme.headerBg }}
          className="relative flex shrink-0 items-center gap-3 border-b border-white/10 p-4"
        >
          <img
            src={spec.image}
            alt={spec.title}
            className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-2 ring-white/30 shadow-lg"
          />
          <div className="min-w-0 flex-1 pr-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {isFirstTime && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD43B] px-2 py-0.5 text-[10px] font-black text-[#170B2B]">
                  <Sparkles className="h-2.5 w-2.5" />
                  Newcomer Guide
                </span>
              )}
              {(timerPaused || isFirstTime) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#19E58B]/25 px-2 py-0.5 text-[10px] font-black text-[#6EE7B7] ring-1 ring-[#19E58B]/45">
                  <Clock className="h-2.5 w-2.5" />
                  Timer Paused
                </span>
              )}
              <span
                style={{
                  backgroundColor: spec.theme.pillBg,
                  color: spec.theme.pillText
                }}
                className="rounded-full px-2 py-0.5 text-[10px] font-extrabold"
              >
                {spec.playersBadge}
              </span>
            </div>
            <h3 className="mt-1 flex items-center gap-1.5 font-display text-xl font-black leading-tight text-white">
              <span>{spec.emoji}</span>
              <span className="truncate">{spec.title}</span>
            </h3>
            <p className="mt-0.5 text-[11.5px] font-semibold leading-snug text-[#E9D5FF]">
              {spec.tagline}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-black/35 p-1.5 text-white/90 transition hover:bg-black/55 active:scale-90"
            aria-label="Close rules"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Rules Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5 text-xs">
          <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
            <p
              style={{ color: spec.theme.accentHex }}
              className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Objective</span>
            </p>
            <p className="mt-1 leading-relaxed text-[#F3E8FF]">{spec.objective}</p>
          </div>

          <div className="space-y-1.5">
            <p
              style={{ color: spec.theme.accentHex }}
              className="text-[11px] font-black uppercase tracking-wider"
            >
              How to Play
            </p>
            <ol className="space-y-1.5">
              {spec.howToPlay.map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded-xl bg-white/5 px-3 py-2 text-[#E9D5FF]"
                >
                  <span
                    style={{
                      backgroundColor: spec.theme.pillBg,
                      color: spec.theme.pillText
                    }}
                    className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-black"
                  >
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {spec.specialRules.length > 0 && (
            <div className="space-y-1.5">
              <p
                style={{ color: spec.theme.accentHex }}
                className="text-[11px] font-black uppercase tracking-wider"
              >
                Roles &amp; Key Rules
              </p>
              <ul className="space-y-1">
                {spec.specialRules.map((rule, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-xl bg-black/20 px-3 py-1.5 text-[#D8C9EA]"
                  >
                    <CheckCircle2
                      style={{ color: spec.theme.accentHex }}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    />
                    <span className="leading-relaxed">{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-[#FFD43B]/30 bg-[#FFD43B]/10 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#FFD43B]">
              <Trophy className="h-3.5 w-3.5" />
              <span>How to Win</span>
            </p>
            <p className="mt-1 font-semibold leading-relaxed text-white">
              {spec.howToWin}
            </p>
          </div>

          {/* Screen Buttons & Important Controls */}
          <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/25 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-cyan-300">
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>Important Screen Controls</span>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10.5px]">
              <div className="rounded-xl bg-black/30 px-2.5 py-1.5">
                <span className="font-black text-[#FFD43B]">📖 Rule:</span>{" "}
                <span className="text-[#D8C9EA]">Open this guide anytime.</span>
              </div>
              <div className="rounded-xl bg-black/30 px-2.5 py-1.5">
                <span className="font-black text-cyan-300">😊 / 🎨:</span>{" "}
                <span className="text-[#D8C9EA]">Live emotes &amp; table theme.</span>
              </div>
              <div className="rounded-xl bg-black/30 px-2.5 py-1.5">
                <span className="font-black text-emerald-300">🖥️ / ↻:</span>{" "}
                <span className="text-[#D8C9EA]">Switch Portrait / Landscape.</span>
              </div>
              <div className="rounded-xl bg-black/30 px-2.5 py-1.5">
                <span className="font-black text-amber-300">⏱️ 60s Clock:</span>{" "}
                <span className="text-[#D8C9EA]">Default 60s turn timer.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#140826] px-4 py-3">
          {onPlayNow ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-2xl bg-white/10 px-4 py-2.5 text-xs font-extrabold text-[#D8C9EA] active:scale-95"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => onPlayNow(spec.id)}
                className="gm-create-btn flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2.5 text-sm font-extrabold"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play Now</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="gm-create-btn flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-sm font-extrabold"
            >
              <span>Got it, Let&apos;s Play!</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
