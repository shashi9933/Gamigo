import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import type { GameId } from "@shared/engine";
import { loadProfile, saveProfile, type GuestProfile, type ThemeId } from "./utils/profile";
import { setSoundEnabled } from "./utils/sound";
import { useRoom } from "./hooks/useRoom";
import { Home } from "./views/Home";
import { Lobby } from "./views/Lobby";
import { InviteModal } from "./components/InviteModal";
import { ChatDrawer, FloatingReactions, TopBar } from "./components/SocialLayer";
import { WordleBoard } from "./boards/WordleBoard";
import { UnoTable } from "./boards/UnoTable";
import { PokerTable } from "./boards/PokerTable";

function getInitialRoomFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get("room")?.trim().toUpperCase();
  return code && code.length >= 3 ? code : null;
}

export function App() {
  const [profile, setProfile] = useState<GuestProfile>(() => {
    const p = loadProfile();
    setSoundEnabled(p.soundEnabled);
    return p;
  });
  const [roomCode, setRoomCode] = useState<string | null>(getInitialRoomFromUrl);
  const [preferredGame, setPreferredGame] = useState<GameId | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);

  const {
    snapshot,
    connected,
    error,
    kickedReason,
    chatMessages,
    reactions,
    send,
    sendGameAction,
    clearError
  } = useRoom(roomCode, profile);

  const updateProfile = (next: GuestProfile) => {
    setProfile(next);
    saveProfile(next);
    setSoundEnabled(next.soundEnabled);
  };

  const joinRoom = (code: string, initialGame?: GameId) => {
    const upper = code.toUpperCase();
    setPreferredGame(initialGame ?? null);
    setRoomCode(upper);
    const url = new URL(window.location.href);
    url.searchParams.set("room", upper);
    window.history.replaceState({}, "", url.toString());
  };

  const leaveRoom = () => {
    setRoomCode(null);
    setPreferredGame(null);
    setShowInvite(false);
    setShowChat(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState({}, "", url.toString());
  };

  // Automatically select preferred game when host creates a room from a game card
  useEffect(() => {
    if (!snapshot || !preferredGame) return;
    const me = snapshot.players.find((p) => p.id === snapshot.viewerId);
    if (me?.isHost && snapshot.phase === "lobby") {
      if (snapshot.selectedGame !== preferredGame) {
        send({ type: "select_game", game: preferredGame });
      }
      setPreferredGame(null);
    }
  }, [snapshot, preferredGame, send]);

  useEffect(() => {
    if (showChat) {
      setLastSeenChatCount(chatMessages.length);
    }
  }, [showChat, chatMessages.length]);

  if (!roomCode) {
    return (
      <Home
        profile={profile}
        onUpdateProfile={updateProfile}
        onJoinRoom={joinRoom}
      />
    );
  }

  if (kickedReason) {
    return (
      <div className="app-shell felt-surface flex items-center justify-center p-4">
        <div className="glass-panel max-w-xs space-y-3 rounded-3xl p-5 text-center">
          <p className="text-lg font-bold">Disconnected</p>
          <p className="text-sm text-[var(--text-muted)]">{kickedReason}</p>
          <button
            onClick={leaveRoom}
            className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-bold text-[var(--accent-fg)]"
          >
            Back Home
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="app-shell felt-surface flex flex-col items-center justify-center gap-3 p-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
        <p className="text-sm font-semibold text-[var(--text-muted)]">
          Connecting to room <span className="font-mono font-bold">{roomCode}</span>...
        </p>
        <button
          onClick={leaveRoom}
          className="rounded-xl bg-white/10 px-4 py-1.5 text-xs font-semibold"
        >
          Cancel
        </button>
      </div>
    );
  }

  const unreadChat = !showChat && chatMessages.length > lastSeenChatCount;

  return (
    <div className="app-shell flex flex-col overflow-hidden bg-[var(--bg-app)]">
      <TopBar
        snapshot={snapshot}
        connected={connected}
        theme={profile.theme}
        soundEnabled={profile.soundEnabled}
        onChangeTheme={(theme: ThemeId) => updateProfile({ ...profile, theme })}
        onToggleSound={() =>
          updateProfile({ ...profile, soundEnabled: !profile.soundEnabled })
        }
        onOpenInvite={() => setShowInvite(true)}
        onToggleChat={() => setShowChat((v) => !v)}
        unreadChat={unreadChat}
        send={send}
        onLeaveRoom={leaveRoom}
      />

      {error && (
        <div
          onClick={clearError}
          className="fixed left-1/2 top-14 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-xl"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {snapshot.phase === "paused" && (
        <div className="fixed inset-x-0 top-12 z-40 bg-amber-500/90 py-1 text-center text-xs font-black text-black">
          GAME PAUSED BY HOST
        </div>
      )}

      {snapshot.phase === "lobby" || !snapshot.gameState ? (
        <Lobby
          snapshot={snapshot}
          send={send}
          onOpenInvite={() => setShowInvite(true)}
        />
      ) : snapshot.gameState.game === "wordle" ? (
        <WordleBoard
          state={snapshot.gameState.state}
          players={snapshot.players}
          viewerId={snapshot.viewerId}
          theme={profile.theme}
          sendGameAction={sendGameAction}
          send={send}
        />
      ) : snapshot.gameState.game === "uno" ? (
        <UnoTable
          state={snapshot.gameState.state}
          players={snapshot.players}
          viewerId={snapshot.viewerId}
          theme={profile.theme}
          sendGameAction={sendGameAction}
          send={send}
        />
      ) : (
        <PokerTable
          state={snapshot.gameState.state}
          players={snapshot.players}
          viewerId={snapshot.viewerId}
          sendGameAction={sendGameAction}
          send={send}
        />
      )}

      <FloatingReactions reactions={reactions} />

      {showInvite && (
        <InviteModal roomCode={snapshot.roomCode} onClose={() => setShowInvite(false)} />
      )}

      {showChat && (
        <ChatDrawer
          messages={chatMessages}
          onClose={() => setShowChat(false)}
          send={send}
        />
      )}
    </div>
  );
}

export default App;
