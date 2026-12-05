import { Pause, Play, RotateCcw } from "lucide-react";
import type { GameId } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { THEME_OPTIONS, type GuestProfile, type ThemeId } from "../../../utils/profile";
import { BOARD_THEMES, type BoardThemeId } from "../../../utils/boardThemes";
import type { ScreenOrientationPref } from "../../../utils/screenOrientation";
import { BottomSheet } from "../../common/BottomSheet";

interface GameSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: GuestProfile;
  onUpdateProfile: (next: GuestProfile) => void;
  activeGame?: GameId;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  orientationPref?: ScreenOrientationPref;
  onChangeOrientation?: (pref: ScreenOrientationPref) => void;
  isHost: boolean;
  phase: "lobby" | "playing" | "paused" | "finished";
  send: (msg: ClientMessage) => void;
}

export function GameSettingsDrawer({
  open,
  onClose,
  profile,
  onUpdateProfile,
  activeGame,
  boardThemeId,
  onChangeBoardTheme,
  orientationPref = "auto",
  onChangeOrientation,
  isHost,
  phase,
  send
}: GameSettingsDrawerProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Match & Lounge Settings">
      <div className="space-y-4">
        <div className="space-y-2.5 rounded-2xl bg-[#170B2B] p-3.5 text-sm font-bold">
          <label className="flex items-center justify-between">
            <span>Sound Effects</span>
            <input
              type="checkbox"
              checked={profile.soundEnabled}
              onChange={(e) =>
                onUpdateProfile({ ...profile, soundEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#FF9E24]"
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Haptic Feedback</span>
            <input
              type="checkbox"
              checked={profile.hapticsEnabled}
              onChange={(e) =>
                onUpdateProfile({ ...profile, hapticsEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#FF9E24]"
            />
          </label>
        </div>

        {onChangeOrientation && (
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
              Screen Orientation
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "auto", label: "Auto" },
                  { id: "landscape", label: "Landscape" },
                  { id: "portrait", label: "Portrait" }
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeOrientation(opt.id)}
                  className={`rounded-2xl px-2 py-2 text-center text-xs font-bold transition ${
                    orientationPref === opt.id
                      ? "bg-cyan-500 text-slate-950 ring-2 ring-amber-300"
                      : "bg-[#170B2B] text-[#D8C9EA]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {boardThemeId && onChangeBoardTheme && (
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
              {activeGame ? `${activeGame.toUpperCase()} Room Theme` : "Room Theme"}{" "}
              <span className="text-[10px] font-bold text-[#D8C9EA]">
                {isHost ? "(Synced for All Players)" : "(Host Controls)"}
              </span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {BOARD_THEMES.map((bt) => (
                <button
                  key={bt.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => isHost && onChangeBoardTheme(bt.id)}
                  className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs font-bold transition ${
                    !isHost ? "cursor-not-allowed opacity-70" : ""
                  } ${
                    boardThemeId === bt.id
                      ? "bg-[#942EFF] text-white ring-2 ring-[#FFD43B]"
                      : "bg-[#170B2B] text-[#D8C9EA]"
                  }`}
                >
                  <span className="truncate">{bt.name}</span>
                  <span className="flex shrink-0 -space-x-1">
                    {bt.previewSwatch.map((hex, i) => (
                      <span
                        key={i}
                        style={{ backgroundColor: hex }}
                        className="h-3.5 w-3.5 rounded-full border border-white/70"
                      />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#BD83FF]">
            Accessibility & UI Theme
          </p>
          <div className="grid grid-cols-2 gap-2">
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  onUpdateProfile({ ...profile, theme: t.id as ThemeId })
                }
                className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold ${
                  profile.theme === t.id
                    ? "bg-[#942EFF] text-white ring-2 ring-[#FFD43B]"
                    : "bg-[#170B2B] text-[#D8C9EA]"
                }`}
              >
                <span>{t.badge}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {isHost && (
          <div className="flex gap-2 pt-1">
            {phase === "playing" && (
              <button
                type="button"
                onClick={() => {
                  send({ type: "pause_game" });
                  onClose();
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#34145B] py-2.5 text-xs font-extrabold text-white"
              >
                <Pause className="h-4 w-4" />
                Pause
              </button>
            )}
            {phase === "paused" && (
              <button
                type="button"
                onClick={() => {
                  send({ type: "resume_game" });
                  onClose();
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#00D9A0] py-2.5 text-xs font-extrabold text-[#05291C]"
              >
                <Play className="h-4 w-4" />
                Resume
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                send({ type: "return_to_lobby" });
                onClose();
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#FF9E24] py-2.5 text-xs font-extrabold text-[#170B2B]"
            >
              <RotateCcw className="h-4 w-4" />
              Back to Lobby
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
