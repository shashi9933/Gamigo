import { useCallback, useEffect, useRef, useState } from "react";
import PartySocket from "partysocket";
import type { GameId } from "@shared/engine";
import type {
  ChatMessage,
  ClientMessage,
  ReactionEvent,
  RoomSnapshot,
  ServerMessage,
  VoiceSignalPayload
} from "@shared/protocol";
import { localFriendService } from "../services/friendService";
import type { GuestProfile } from "../utils/profile";
import { syncPlayerAvatarCache } from "../components/gameplay/shared/avatarMap";
import { playSound, triggerHaptic } from "../utils/sound";
import { playSoundEmote } from "../utils/soundEmotes";
import {
  playActionDispatchSound,
  playClientMessageSound,
  processRoomSnapshotAudio
} from "../utils/gameAudioCue";

export interface VoiceSignalEvent {
  fromId: string;
  fromName: string;
  signal: VoiceSignalPayload;
}

export interface UseRoomResult {
  snapshot: RoomSnapshot | null;
  connected: boolean;
  latencyMs: number | null;
  error: string | null;
  toast: string | null;
  kickedReason: string | null;
  chatMessages: ChatMessage[];
  reactions: ReactionEvent[];
  voicePeerIds: string[];
  voiceMutedIds: string[];
  send: (msg: ClientMessage) => void;
  sendGameAction: (action: Record<string, unknown>) => void;
  subscribeVoiceSignal: (listener: (evt: VoiceSignalEvent) => void) => () => void;
  clearError: () => void;
  clearToast: () => void;
}

interface CachedRoomPayload {
  snapshot: RoomSnapshot;
  chatMessages: ChatMessage[];
  savedAt: number;
}

const ROOM_CACHE_PREFIX = "gamito_room_cache_v1_";
const ACTIVE_ROOM_KEY = "gamito_active_room_v1";
const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function loadRoomCache(roomCode: string | null): CachedRoomPayload | null {
  if (!roomCode || typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(`${ROOM_CACHE_PREFIX}${roomCode.toUpperCase()}`) ??
      window.sessionStorage.getItem(`${ROOM_CACHE_PREFIX}${roomCode.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRoomPayload;
    if (!parsed?.snapshot || Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface ReconnectRoomHint {
  roomCode: string;
  game?: GameId;
  phase?: RoomSnapshot["phase"];
  playerCount?: number;
  savedAt: number;
}

function saveRoomCache(
  roomCode: string | null,
  snapshot: RoomSnapshot | null,
  chatMessages: ChatMessage[]
): void {
  if (!roomCode || !snapshot || typeof window === "undefined") return;
  const key = `${ROOM_CACHE_PREFIX}${roomCode.toUpperCase()}`;
  const payload: CachedRoomPayload = {
    snapshot,
    chatMessages: chatMessages.slice(-24),
    savedAt: Date.now()
  };
  const serialized = JSON.stringify(payload);
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // Ignore quota errors
  }

  const seatedCount = snapshot.players.filter((p) => !p.isSpectator).length;
  const activeHint: ReconnectRoomHint = {
    roomCode: roomCode.toUpperCase(),
    game: snapshot.selectedGame,
    phase: snapshot.phase,
    playerCount: seatedCount,
    savedAt: Date.now()
  };
  try {
    window.localStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify(activeHint));
  } catch {
    // Ignore
  }
}

export function clearRoomCache(roomCode?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ACTIVE_ROOM_KEY);
    window.sessionStorage.removeItem(ACTIVE_ROOM_KEY);
    if (roomCode) {
      const key = `${ROOM_CACHE_PREFIX}${roomCode.toUpperCase()}`;
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

export function saveActiveRoomCode(roomCode: string): void {
  if (typeof window === "undefined") return;
  const payload = JSON.stringify({ roomCode: roomCode.toUpperCase(), savedAt: Date.now() });
  try {
    window.localStorage.setItem(ACTIVE_ROOM_KEY, payload);
  } catch {
    // Ignore
  }
  try {
    window.sessionStorage.setItem(ACTIVE_ROOM_KEY, payload);
  } catch {
    // Ignore
  }
}

export function loadActiveRoomCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { roomCode?: string; savedAt?: number };
    if (!parsed.roomCode || !parsed.savedAt) return null;
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      window.sessionStorage.removeItem(ACTIVE_ROOM_KEY);
      return null;
    }
    return parsed.roomCode;
  } catch {
    return null;
  }
}

export function loadReconnectRoomHint(): ReconnectRoomHint | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(ACTIVE_ROOM_KEY) ??
      window.sessionStorage.getItem(ACTIVE_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReconnectRoomHint;
    if (!parsed?.roomCode || !parsed?.savedAt) return null;
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      clearRoomCache(parsed.roomCode);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function useRoom(
  roomCode: string | null,
  profile: GuestProfile,
  preferredGame: GameId | null = null
): UseRoomResult {
  const initialCache = loadRoomCache(roomCode);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(() => {
    if (initialCache?.snapshot) {
      syncPlayerAvatarCache(initialCache.snapshot.players);
      return initialCache.snapshot;
    }
    return null;
  });
  const [connected, setConnected] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [kickedReason, setKickedReason] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(
    () => initialCache?.chatMessages ?? []
  );
  const [voicePeerIds, setVoicePeerIds] = useState<string[]>([]);
  const [voiceMutedIds, setVoiceMutedIds] = useState<string[]>([]);
  const voiceListenersRef = useRef<Set<(evt: VoiceSignalEvent) => void>>(new Set());
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);

  const socketRef = useRef<PartySocket | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const preferredGameRef = useRef(preferredGame);
  preferredGameRef.current = preferredGame;

  const snapshotRef = useRef<RoomSnapshot | null>(snapshot);
  snapshotRef.current = snapshot;
  const chatRef = useRef<ChatMessage[]>(chatMessages);
  chatRef.current = chatMessages;

  const pendingQueueRef = useRef<ClientMessage[]>([]);
  const syncAckTimerRef = useRef<number | null>(null);
  const intentionalCloseRef = useRef(false);
  const lastSentProfileKeyRef = useRef<string>("");

  // When switching roomCode, hydrate immediately from cache if available
  useEffect(() => {
    const cached = loadRoomCache(roomCode);
    if (cached) {
      syncPlayerAvatarCache(cached.snapshot.players);
      setSnapshot(cached.snapshot);
      setChatMessages(cached.chatMessages);
    } else if (!roomCode) {
      setSnapshot(null);
      setChatMessages([]);
    }
  }, [roomCode]);

  const send = useCallback((msg: ClientMessage) => {
    playClientMessageSound(msg);
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      if (
        msg.type !== "request_sync" &&
        msg.type !== "join" &&
        msg.type !== "voice_signal" &&
        msg.type !== "voice_state"
      ) {
        pendingQueueRef.current = [...pendingQueueRef.current.slice(-14), msg];
        ws?.reconnect();
      }
      return;
    }
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      if (
        msg.type !== "request_sync" &&
        msg.type !== "join" &&
        msg.type !== "voice_signal" &&
        msg.type !== "voice_state"
      ) {
        pendingQueueRef.current = [...pendingQueueRef.current.slice(-14), msg];
      }
      ws.reconnect();
    }
  }, []);

  const sendGameAction = useCallback(
    (action: Record<string, unknown>) => {
      playActionDispatchSound(snapshotRef.current?.selectedGame, action);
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

    intentionalCloseRef.current = false;
    saveActiveRoomCode(roomCode);

    const host = window.location.host;
    const socket = new PartySocket({
      host,
      party: "arcade-room",
      room: roomCode.toUpperCase(),
      minReconnectionDelay: 200,
      maxReconnectionDelay: 1500,
      connectionTimeout: 3500
    });
    socketRef.current = socket;

    const clearAckTimer = () => {
      if (syncAckTimerRef.current !== null) {
        window.clearTimeout(syncAckTimerRef.current);
        syncAckTimerRef.current = null;
      }
    };

    let cacheSaveTimer: number | null = null;
    const scheduleCacheSave = () => {
      if (cacheSaveTimer !== null) return;
      cacheSaveTimer = window.setTimeout(() => {
        cacheSaveTimer = null;
        saveRoomCache(roomCode, snapshotRef.current, chatRef.current);
      }, 1500);
    };
    const flushCacheSave = () => {
      if (cacheSaveTimer !== null) {
        window.clearTimeout(cacheSaveTimer);
        cacheSaveTimer = null;
      }
      saveRoomCache(roomCode, snapshotRef.current, chatRef.current);
    };

    const sendJoinAndFlush = () => {
      const p = profileRef.current;
      lastSentProfileKeyRef.current = `${p.name}|${p.avatar}|${p.avatarUrl}|${p.color}`;
      socket.send(
        JSON.stringify({
          type: "join",
          playerId: p.playerId,
          name: p.name,
          avatar: p.avatar,
          avatarUrl: p.avatarUrl,
          color: p.color,
          ...(preferredGameRef.current ? { preferredGame: preferredGameRef.current } : {})
        } satisfies ClientMessage)
      );
      if (pendingQueueRef.current.length > 0) {
        const queued = [...pendingQueueRef.current];
        pendingQueueRef.current = [];
        for (const qMsg of queued) {
          socket.send(JSON.stringify(qMsg));
        }
      }
    };

    socket.addEventListener("open", () => {
      clearAckTimer();
      setConnected(true);
      setKickedReason(null);
      sendJoinAndFlush();
      try {
        socket.send(JSON.stringify({ type: "ping", t: Date.now() } satisfies ClientMessage));
      } catch {
        // Ignore
      }
    });

    socket.addEventListener("close", () => {
      clearAckTimer();
      setConnected(false);
      // Persist current state to cache right away when OS drops socket during minimize
      flushCacheSave();
    });

    socket.addEventListener("message", (evt) => {
      if (typeof evt.data !== "string") return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(evt.data) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === "pong") {
        setLatencyMs(Math.max(1, Date.now() - msg.t));
        return;
      }

      if (msg.type === "state_sync") {
        clearAckTimer();
        setConnected(true);
        const prevPlayers = snapshotRef.current?.players;
        const mergedPlayers =
          prevPlayers && prevPlayers.length > 0
            ? msg.snapshot.players.map((p) => {
                if (p.avatarUrl) return p;
                const old = prevPlayers.find((op) => op.id === p.id);
                return old?.avatarUrl ? { ...p, avatarUrl: old.avatarUrl } : p;
              })
            : msg.snapshot.players;

        const prevChat = chatRef.current;
        const incomingIds = new Set(msg.snapshot.chat.map((c) => c.id));
        const mergedTail =
          prevChat.length > 0
            ? msg.snapshot.chat.map((c) => {
                if (c.audioData) return c;
                const old = prevChat.find((oc) => oc.id === c.id);
                return old?.audioData ? { ...c, audioData: old.audioData } : c;
              })
            : msg.snapshot.chat;
        const keptOlder =
          prevChat.length > 0 && msg.snapshot.phase === "playing"
            ? prevChat.filter((c) => !incomingIds.has(c.id)).slice(-28)
            : [];
        const mergedChat = [...keptOlder, ...mergedTail].slice(-40);

        const prevConfigs = snapshotRef.current?.gameConfigs;
        const mergedConfigs = prevConfigs
          ? { ...prevConfigs, ...msg.snapshot.gameConfigs }
          : msg.snapshot.gameConfigs;

        const mergedSnapshot: RoomSnapshot = {
          ...msg.snapshot,
          gameConfigs: mergedConfigs,
          players: mergedPlayers,
          chat: mergedChat
        };

        const prevSnapshot = snapshotRef.current;
        syncPlayerAvatarCache(mergedSnapshot.players);
        processRoomSnapshotAudio(prevSnapshot, mergedSnapshot);
        setSnapshot(mergedSnapshot);
        setChatMessages(mergedChat);
        scheduleCacheSave();
      } else if (msg.type === "chat_message") {
        setChatMessages((prev) => {
          const next = [...prev.slice(-39), msg.message];
          scheduleCacheSave();
          return next;
        });
      } else if (msg.type === "reaction") {
        if (msg.reaction.soundId) {
          playSoundEmote(msg.reaction.soundId);
        } else {
          playSound("reaction");
        }
        setReactions((prev) => [...prev.slice(-12), msg.reaction]);
        setTimeout(() => {
          setReactions((prev) => prev.filter((r) => r.id !== msg.reaction.id));
        }, 2500);
      } else if (msg.type === "voice_peers") {
        setVoicePeerIds(msg.peerIds);
        setVoiceMutedIds(msg.mutedIds);
      } else if (msg.type === "voice_signal") {
        for (const listener of voiceListenersRef.current) {
          listener({ fromId: msg.fromId, fromName: msg.fromName, signal: msg.signal });
        }
      } else if (msg.type === "friend_invite") {
        void localFriendService.receiveRoomFriendRequest({
          id: msg.fromPlayer.id,
          username: msg.fromPlayer.name,
          avatar: msg.fromPlayer.avatarUrl ?? "/assets/avatars/avatar-default.jpg"
        });
        setToast(`${msg.fromPlayer.name} sent you a friend request!`);
        playSound("turn");
        triggerHaptic(18);
      } else if (msg.type === "friend_accept") {
        void localFriendService.upsertRoomFriend({
          id: msg.fromPlayer.id,
          username: msg.fromPlayer.name,
          avatar: msg.fromPlayer.avatarUrl ?? "/assets/avatars/avatar-default.jpg"
        });
        setToast(`${msg.fromPlayer.name} accepted your friend request!`);
        playSound("win");
        triggerHaptic(20);
      } else if (msg.type === "error") {
        setError(msg.message);
        playSound("error");
        triggerHaptic(30);
      } else if (msg.type === "kicked") {
        clearRoomCache(roomCode);
        setKickedReason(msg.reason);
      }
    });

    const resyncNow = () => {
      if (intentionalCloseRef.current) return;
      if (socket.readyState === WebSocket.OPEN) {
        try {
          sendJoinAndFlush();
          socket.send(JSON.stringify({ type: "request_sync" } satisfies ClientMessage));
          clearAckTimer();
          // Guard against mobile half-open zombie sockets: reconnect fast if no ack within 1200ms
          syncAckTimerRef.current = window.setTimeout(() => {
            if (!intentionalCloseRef.current) {
              socket.reconnect();
            }
          }, 1200);
        } catch {
          socket.reconnect();
        }
      } else if (socket.readyState !== WebSocket.CONNECTING) {
        // Never abort an in-flight WebSocket handshake on initial focus/pageshow
        socket.reconnect();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushCacheSave();
      } else if (document.visibilityState === "visible") {
        resyncNow();
      }
    };

    const handlePageHide = () => {
      flushCacheSave();
    };

    const handlePageShow = () => resyncNow();
    const handleFocus = () => resyncNow();
    const handleOnline = () => resyncNow();

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);

    // Keep NAT / mobile carrier WebSocket warm + track live RTT via zero-overhead ping
    const keepaliveId = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        socket.readyState === WebSocket.OPEN
      ) {
        try {
          socket.send(JSON.stringify({ type: "ping", t: Date.now() } satisfies ClientMessage));
        } catch {
          socket.reconnect();
        }
      }
    }, 15_000);

    return () => {
      intentionalCloseRef.current = true;
      clearAckTimer();
      if (cacheSaveTimer !== null) {
        window.clearTimeout(cacheSaveTimer);
        cacheSaveTimer = null;
      }
      window.clearInterval(keepaliveId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
      socket.close();
      socketRef.current = null;
    };
  }, [roomCode]);

  // Live sync profile edits (only when actually changed after initial join)
  useEffect(() => {
    if (!roomCode || !connected) return;
    const nextKey = `${profile.name}|${profile.avatar}|${profile.avatarUrl}|${profile.color}`;
    if (nextKey === lastSentProfileKeyRef.current) return;
    lastSentProfileKeyRef.current = nextKey;
    send({
      type: "update_profile",
      name: profile.name,
      avatar: profile.avatar,
      avatarUrl: profile.avatarUrl,
      color: profile.color
    });
  }, [roomCode, connected, profile.name, profile.avatar, profile.avatarUrl, profile.color, send]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(t);
  }, [error]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const subscribeVoiceSignal = useCallback((listener: (evt: VoiceSignalEvent) => void) => {
    voiceListenersRef.current.add(listener);
    return () => {
      voiceListenersRef.current.delete(listener);
    };
  }, []);

  return {
    snapshot,
    connected,
    latencyMs,
    error,
    toast,
    kickedReason,
    chatMessages,
    reactions,
    voicePeerIds,
    voiceMutedIds,
    send,
    sendGameAction,
    subscribeVoiceSignal,
    clearError: () => setError(null),
    clearToast: () => setToast(null)
  };
}
