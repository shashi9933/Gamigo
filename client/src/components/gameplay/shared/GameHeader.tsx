import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, BookOpen, ChevronDown, ChevronUp, Maximize2, Minimize2, Monitor, MoreVertical, Settings, Smartphone } from "lucide-react";
import type { ScreenOrientationPref } from "../../../utils/screenOrientation";
import { Modal } from "../../common/Modal";

interface GameHeaderProps {
  coins: number;
  inProgress: boolean;
  isHost: boolean;
  showLandscapeToggle?: boolean;
  orientationPref?: ScreenOrientationPref;
  isLandscapeMode?: boolean;
  onChangeOrientation?: (pref: ScreenOrientationPref) => void;
  onBackToLobby: () => void;
  onLeaveRoom: () => void;
  onOpenSettings: () => void;
  onOpenRules?: () => void;
  rightExtra?: ReactNode;
}

export function GameHeader({
  coins,
  inProgress,
  isHost,
  showLandscapeToggle = true,
  orientationPref = "auto",
  isLandscapeMode = false,
  onChangeOrientation,
  onBackToLobby,
  onLeaveRoom,
  onOpenSettings,
  onOpenRules,
  rightExtra
}: GameHeaderProps) {
  const [confirmExit, setConfirmExit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [showOrientationMenu, setShowOrientationMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  useEffect(() => {
    const syncFs = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      setHeaderCollapsed(fs);
    };
    document.addEventListener("fullscreenchange", syncFs);
    return () => document.removeEventListener("fullscreenchange", syncFs);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowDown" && headerCollapsed) {
        e.preventDefault();
        setHeaderCollapsed(false);
      } else if (e.key === "ArrowUp" && !headerCollapsed) {
        e.preventDefault();
        setHeaderCollapsed(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, headerCollapsed]);

  const toggleLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        await orientation?.lock?.(orientationPref === "portrait" ? "portrait" : "landscape").catch(() => {});
        if (orientationPref === "auto" && onChangeOrientation) {
          onChangeOrientation("landscape");
        }
      } else {
        const orientation = screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        orientation?.unlock?.();
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore browser fullscreen / orientation lock restrictions
    }
  };

  const handleBack = () => {
    if (inProgress) {
      setConfirmExit(true);
      return;
    }
    if (isHost) {
      onBackToLobby();
    } else {
      onLeaveRoom();
    }
  };

  return (
    <>
      {isFullscreen && headerCollapsed && (
        <button
          type="button"
          onClick={() => setHeaderCollapsed(false)}
          className="fixed left-1/2 top-1 z-[65] flex h-6 -translate-x-1/2 items-center gap-1 rounded-full border border-[#BD83FF]/50 bg-[#1B0B36]/90 px-3 text-[10px] font-black text-[#FFD43B] shadow-lg backdrop-blur transition hover:bg-[#2F1458] active:scale-95"
          title="Pull Down Header (↓ Arrow)"
          aria-label="Show header"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      )}

      {(!isFullscreen || !headerCollapsed) && (
      <header className="gm-glass-bar gm-hud-header relative z-30 flex w-full shrink-0 items-center justify-between gap-1.5 px-2.5 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 text-white transition active:scale-90 sm:h-9 sm:w-9"
            aria-label="Back to lobby"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleBack}
            className="flex shrink-0 items-center active:scale-95"
            aria-label="Gamigo"
          >
            <img
              src="/assets/brand/gamigo-logo.svg"
              alt="Gamigo"
              className="h-7 w-auto select-none sm:h-8"
            />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {rightExtra}

          {showLandscapeToggle && (
            <div className="relative flex items-center gap-1">
              {onChangeOrientation && (
                <button
                  type="button"
                  onClick={() => setShowOrientationMenu((v) => !v)}
                  className={`hidden h-9 items-center justify-center gap-1 rounded-full border px-2.5 text-[11px] font-extrabold transition active:scale-90 sm:flex ${
                    isLandscapeMode
                      ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                      : "border-[#BD83FF]/30 bg-[#34145B]/85 text-white"
                  }`}
                  title="Set Screen Orientation"
                >
                  {orientationPref === "portrait" ? (
                    <Smartphone className="h-3.5 w-3.5 text-amber-300" />
                  ) : (
                    <Monitor className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                  <span className="capitalize">{orientationPref}</span>
                </button>
              )}

              {showOrientationMenu && onChangeOrientation && (
                <div className="glass-panel absolute right-0 top-11 z-50 w-44 rounded-2xl border border-white/15 bg-[#1C0B36] p-1.5 shadow-2xl">
                  {(
                    [
                      { id: "auto", label: "Auto (Table = Wide)" },
                      { id: "landscape", label: "Landscape (Max Space)" },
                      { id: "portrait", label: "Portrait Mode" }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChangeOrientation(opt.id);
                        setShowOrientationMenu(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-bold ${
                        orientationPref === opt.id
                          ? "bg-[#942EFF] text-white"
                          : "text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => void toggleLandscapeFullscreen()}
                className={`flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-extrabold transition active:scale-90 sm:h-9 sm:w-9 ${
                  isFullscreen
                    ? "border-[#19E58B]/60 bg-[#19E58B]/20 text-[#19E58B]"
                    : "border-[#BD83FF]/30 bg-[#34145B]/85 text-white"
                }`}
                title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 text-[#BD83FF]" />
                )}
              </button>
              {isFullscreen && (
                <button
                  type="button"
                  onClick={() => setHeaderCollapsed(true)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#FFD43B]/45 bg-[#34145B]/90 text-[#FFD43B] transition active:scale-90 sm:h-9 sm:w-9"
                  title="Collapse Header (↑ Arrow)"
                  aria-label="Hide header"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          <div className="flex h-8 items-center gap-1.5 rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 px-2.5 shadow max-sm:hidden">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-b from-[#FFE873] to-[#FF9E24] text-[10px] font-black text-[#4B2300]">
              ★
            </span>
            <span className="font-ui text-xs font-extrabold text-white">
              {coins.toLocaleString()}
            </span>
          </div>

          {onOpenRules && (
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full border border-[#FFD43B]/45 bg-[#34145B]/90 px-2.5 text-[11px] font-black text-[#FFD43B] shadow transition hover:bg-[#441C74] active:scale-90 sm:h-9 sm:px-3 sm:text-xs"
              title="View Rules & Controls"
              aria-label="Rule"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Rule</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 text-white transition active:scale-90 sm:flex"
            aria-label="Game settings"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* Compact mobile overflow menu for Coins, Rules & Settings */}
          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setShowMoreMenu((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 text-white transition active:scale-90"
              aria-label="More options"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {showMoreMenu && (
              <>
                <div
                  onPointerDown={() => setShowMoreMenu(false)}
                  className="fixed inset-0 z-40"
                  aria-hidden="true"
                />
                <div className="glass-panel absolute right-0 top-10 z-50 w-48 rounded-2xl border border-white/15 bg-[#1C0B36] p-2 shadow-2xl">
                <div className="mb-1.5 flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5">
                  <span className="text-[11px] font-bold text-[#D8C9EA]">Coins</span>
                  <span className="text-xs font-black text-[#FFD43B]">
                    ★ {coins.toLocaleString()}
                  </span>
                </div>
                {showLandscapeToggle && onChangeOrientation && (
                  <div className="mb-1.5 rounded-xl bg-white/5 p-1.5">
                    <p className="mb-1 px-1 text-[9.5px] font-black uppercase tracking-wider text-[#C6B2E5]">
                      Screen Layout
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "auto", label: "Auto" },
                          { id: "landscape", label: "Wide" },
                          { id: "portrait", label: "Tall" }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onChangeOrientation(opt.id);
                            setShowMoreMenu(false);
                          }}
                          className={`rounded-lg py-1 text-center text-[10px] font-extrabold transition ${
                            orientationPref === opt.id
                              ? "bg-[#942EFF] text-white"
                              : "bg-white/5 text-slate-200 hover:bg-white/10"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {onOpenRules && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenRules();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-white hover:bg-white/10"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#FFD43B]" />
                    <span>Rule</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onOpenSettings();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-white hover:bg-white/10"
                >
                  <Settings className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Settings</span>
                </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      )}

      <Modal
        open={confirmExit}
        onClose={() => setConfirmExit(false)}
        title="Leave Active Match?"
      >
        <p className="text-xs font-medium text-[#D8C9EA]">
          {isHost
            ? "A match is currently running. Return everyone to the lobby or exit the room?"
            : "A match is currently running. Leaving will hand your seat to a bot if auto-bot takeover is enabled."}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {isHost && (
            <button
              type="button"
              onClick={() => {
                setConfirmExit(false);
                onBackToLobby();
              }}
              className="gm-create-btn w-full rounded-2xl py-2.5 text-sm font-extrabold"
            >
              Return Room to Lobby
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setConfirmExit(false);
              onLeaveRoom();
            }}
            className="w-full rounded-2xl bg-[#FF304D] py-2.5 text-sm font-extrabold text-white"
          >
            Leave Room
          </button>
          <button
            type="button"
            onClick={() => setConfirmExit(false)}
            className="w-full rounded-2xl bg-white/10 py-2 text-xs font-bold text-[#D8C9EA]"
          >
            Stay in Game
          </button>
        </div>
      </Modal>
    </>
  );
}
