import { useCallback, useEffect, useRef, useState } from "react";
import PartySocket from "partysocket";
import type {
  ChatMessage,
  ClientMessage,
  ReactionEvent,
  RoomSnapshot,
  ServerMessage
} from "@shared/protocol";
import type { GuestProfile } from "../utils/profile";
import { playSound, triggerHaptic } from "../utils/sound";
import { playSoundEmote } from "../utils/soundEmotes";

export interface UseRoomResult {
  snapshot: RoomSnapshot | null;
  connected: boolean;
  error: string | null;
  kickedReason: string | null;
  chatMessages: ChatMessage[];
  reactions: ReactionEvent[];
  send: (msg: ClientMessage) => void;
  sendGameAction: (action: Record<string, unknown>) => void;
  clearError: () => void;
}

export function useRoom(roomCode: string | null, profile: GuestProfile): UseRoomResult {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kickedReason, setKickedReason] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);

  const socketRef = useRef<PartySocket | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const send = useCallback((msg: ClientMessage) => {
    const ws = socketRef.current;
    if (!ws) return;
    ws.send(JSON.stringify(msg));
  }, []);

  const sendGameAction = useCallback(
    (action: Record<string, unknown>) => {
      send({ type: "game_action", action });
    },
    [send]
  );

  useEffect(() => {
    if (!roomCode) {
      setSnapshot(null);
      setConnected(false);
      return;
    }

    const host = window.location.host;
    const socket = new PartySocket({
      host,
      party: "arcade-room",
      room: roomCode.toUpperCase()
    });
    socketRef.current = socket;

    const sendJoin = () => {
      const p = profileRef.current;
      socket.send(
        JSON.stringify({
          type: "join",
          playerId: p.playerId,
          name: p.name,
          avatar: p.avatar,
          color: p.color
        } satisfies ClientMessage)
      );
    };

    socket.addEventListener("open", () => {
      setConnected(true);
      setKickedReason(null);
      sendJoin();
    });

    socket.addEventListener("close", () => {
      setConnected(false);
    });

    socket.addEventListener("message", (evt) => {
      if (typeof evt.data !== "string") return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(evt.data) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === "state_sync") {
        setSnapshot(msg.snapshot);
        setChatMessages(msg.snapshot.chat);
      } else if (msg.type === "chat_message") {
        setChatMessages((prev) => [...prev.slice(-39), msg.message]);
      } else if (msg.type === "reaction") {
        if (msg.reaction.soundId) {
          playSoundEmote(msg.reaction.soundId);
        }
        setReactions((prev) => [...prev.slice(-12), msg.reaction]);
        setTimeout(() => {
          setReactions((prev) => prev.filter((r) => r.id !== msg.reaction.id));
        }, 2500);
      } else if (msg.type === "error") {
        setError(msg.message);
        playSound("error");
        triggerHaptic(30);
      } else if (msg.type === "kicked") {
        setKickedReason(msg.reason);
      }
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: "request_sync" } satisfies ClientMessage));
        } else {
          socket.reconnect();
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      socket.close();
      socketRef.current = null;
    };
  }, [roomCode]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(t);
  }, [error]);

  return {
    snapshot,
    connected,
    error,
    kickedReason,
    chatMessages,
    reactions,
    send,
    sendGameAction,
    clearError: () => setError(null)
  };
}
