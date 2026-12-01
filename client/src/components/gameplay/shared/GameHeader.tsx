import { useState } from "react";
import { ArrowLeft, Settings } from "lucide-react";
import { Modal } from "../../common/Modal";

interface GameHeaderProps {
  coins: number;
  inProgress: boolean;
  isHost: boolean;
  onBackToLobby: () => void;
  onLeaveRoom: () => void;
  onOpenSettings: () => void;
}

export function GameHeader({
  coins,
  inProgress,
  isHost,
  onBackToLobby,
  onLeaveRoom,
  onOpenSettings
}: GameHeaderProps) {
  const [confirmExit, setConfirmExit] = useState(false);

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
      <header className="gm-glass-bar relative z-30 flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 text-white transition active:scale-90"
            aria-label="Back to lobby"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleBack}
            className="flex items-center active:scale-95"
            aria-label="Gamigo"
          >
            <img
              src="/assets/brand/gamigo-logo.svg"
              alt="Gamigo"
              className="h-8 w-auto select-none"
            />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex h-8 items-center gap-1.5 rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 px-2.5 shadow">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-b from-[#FFE873] to-[#FF9E24] text-[10px] font-black text-[#4B2300]">
              ★
            </span>
            <span className="font-ui text-xs font-extrabold text-white">
              {coins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 text-white transition active:scale-90"
            aria-label="Game settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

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
