import { memo } from "react";
import { MessageCircle, Mic, MicOff, QrCode } from "lucide-react";
import type { VoiceChatController } from "../../../hooks/useVoiceChat";
import { ConnectionIndicator } from "./ConnectionIndicator";
import { TurnTimer } from "./TurnTimer";

interface RoomInfoBarProps {
  roomCode: string;
  seatedCount: number;
  maxPlayers: number;
  modeLabel: string;
  connected: boolean;
  latencyMs?: number | null;
  turnDeadline: number | null;
  pausedRemainingMs: number | null;
  isPlaying: boolean;
  unreadChat?: boolean;
  voice?: VoiceChatController;
  onOpenInvite: () => void;
  onOpenChat: () => void;
}

export const RoomInfoBar = memo(function RoomInfoBar({
  roomCode,
  seatedCount,
  maxPlayers,
  modeLabel,
  connected,
  latencyMs = null,
  turnDeadline,
  pausedRemainingMs,
  isPlaying,
  unreadChat = false,
  voice,
  onOpenInvite,
  onOpenChat
}: RoomInfoBarProps) {
  return (
    <div className="gm-hud-infobar relative z-20 flex w-full shrink-0 items-center justify-between gap-1.5 bg-[#170B2B]/92 px-2 py-1 text-[10px] sm:gap-2 sm:px-3 sm:py-1.5 sm:text-[11px]">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenInvite}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 px-2 py-0.5 font-mono font-extrabold text-white active:scale-95 sm:px-2.5"
        >
          <span>ROOM: {roomCode}</span>
          <QrCode className="h-3 w-3 shrink-0 text-[#BD83FF]" />
        </button>

        <span className="shrink-0 whitespace-nowrap font-bold text-[#D8C9EA]">
          {seatedCount}/{maxPlayers}
          <span className="hidden min-[390px]:inline"> PLAYERS</span>
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span className="hidden rounded-full bg-[#942EFF]/35 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#BD83FF] sm:inline">
          {modeLabel}
        </span>
        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={pausedRemainingMs}
          isPlaying={isPlaying}
        />
        {voice && (
          <button
            type="button"
            onClick={() => {
              if (voice.inVoice) {
                voice.toggleMute();
              } else {
                void voice.joinVoice();
              }
            }}
            disabled={voice.connecting}
            className={`relative flex h-6 items-center gap-1 rounded-full px-2 text-[10px] font-extrabold transition active:scale-90 ${
              voice.inVoice
                ? voice.muted
                  ? "bg-[#FF304D]/25 text-[#FF8A9E] ring-1 ring-[#FF304D]/50"
                  : "bg-[#19E58B]/20 text-[#19E58B] ring-1 ring-[#19E58B]/50"
                : "bg-[#34145B] text-[#D8C9EA]"
            }`}
            title={
              voice.inVoice
                ? voice.muted
                  ? "Unmute mic"
                  : "Mute mic"
                : "Join live voice"
            }
            aria-label={voice.inVoice ? (voice.muted ? "Unmute mic" : "Mute mic") : "Join live voice"}
          >
            {voice.inVoice && voice.muted ? (
              <MicOff className="h-3 w-3" />
            ) : (
              <Mic className="h-3 w-3" />
            )}
            <span className="hidden sm:inline">
              {voice.connecting ? "..." : voice.inVoice ? (voice.muted ? "Muted" : "Live") : "Voice"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenChat}
          className="relative flex h-6 items-center gap-1 rounded-full bg-[#34145B] px-2 text-[#BD83FF] active:scale-90"
          aria-label="Open chat and voice room"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span className="hidden text-[10px] font-extrabold text-white sm:inline">Chat</span>
          {unreadChat && (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#FF304D]" />
          )}
        </button>
        <ConnectionIndicator connected={connected} latencyMs={latencyMs} />
      </div>
    </div>
  );
});
