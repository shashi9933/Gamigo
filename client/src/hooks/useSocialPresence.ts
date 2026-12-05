import { useCallback, useEffect, useRef, useState } from "react";
import type { GameId } from "@shared/engine";
import type { RoomSnapshot } from "@shared/protocol";
import {
  ackRoomSignals,
  applyServerSocialSnapshot,
  localFriendService,
  type Friend,
  type FriendRequest,
  type IncomingRoomSignal
} from "../services/friendService";
import {
  LFG_UPDATED_EVENT,
  loadLfgStatus
} from "../services/communityService";
import type { GuestProfile } from "../utils/profile";
import { playSound, triggerHaptic } from "../utils/sound";

interface UseSocialPresenceArgs {
  profile: GuestProfile;
  roomCode: string | null;
  snapshot: RoomSnapshot | null;
  onEnterRoom: (roomCode: string, preferredGame?: GameId) => void;
}

export function useSocialPresence({
  profile,
  roomCode,
  snapshot,
  onEnterRoom
}: UseSocialPresenceArgs) {
  const [incomingInvite, setIncomingInvite] = useState<IncomingRoomSignal | null>(null);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);
  const [pendingJoinRoomCode, setPendingJoinRoomCode] = useState<string | null>(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const onEnterRoomRef = useRef(onEnterRoom);
  onEnterRoomRef.current = onEnterRoom;
  const handledSignalIdsRef = useRef<Set<string>>(new Set());
  const lastUploadedAvatarRef = useRef<string | null>(null);

  const syncOnce = useCallback(async (forceAvatar = false) => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    const p = profileRef.current;
    const rc = roomCodeRef.current;
    const snap = snapshotRef.current;

    let status: "online" | "in-room" | "in-game" = "online";
    if (rc && snap) {
      status =
        snap.phase === "playing" || snap.phase === "paused" ? "in-game" : "in-room";
    } else if (rc) {
      status = "in-room";
    }

    const seatedCount = snap ? snap.players.filter((pl) => !pl.isSpectator).length : 0;
    const meHost = Boolean(snap?.players.find((pl) => pl.id === snap.viewerId)?.isHost);
    const isCompactUrl = Boolean(p.avatarUrl && !p.avatarUrl.startsWith("data:"));
    const shouldSendAvatar =
      forceAvatar || isCompactUrl || lastUploadedAvatarRef.current !== p.avatarUrl;

    const lfg = loadLfgStatus();

    try {
      const res = await fetch("/api/social/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: p.playerId,
          name: p.name,
          avatar: p.avatar,
          ...(shouldSendAvatar ? { avatarUrl: p.avatarUrl } : {}),
          color: p.color,
          status,
          roomCode: rc ? rc.toUpperCase() : null,
          game: snap?.selectedGame ?? null,
          roomPhase: snap?.phase ?? null,
          isHost: meHost,
          isPublic: snap?.settings.isPublic !== false,
          requireApproval: Boolean(snap?.settings.requireJoinApproval),
          lfgTag: lfg.lfgTag,
          lfgCategory: lfg.lfgCategory,
          playerCount: seatedCount,
          maxPlayers: snap?.settings.maxPlayers ?? 0,
          friendIds: localFriendService.getLocalFriendIds()
        })
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        presences?: Friend[];
        hubFriendIds?: string[];
        incomingRequests?: FriendRequest[];
        outgoingIds?: string[];
        roomSignals?: IncomingRoomSignal[];
      };
      if (!data.ok) return;
      if (shouldSendAvatar) {
        lastUploadedAvatarRef.current = p.avatarUrl;
      }

      applyServerSocialSnapshot({
        presences: data.presences,
        hubFriendIds: data.hubFriendIds,
        incomingRequests: data.incomingRequests,
        outgoingIds: data.outgoingIds
      });

      const signals = data.roomSignals ?? [];
      const ackIds: string[] = [];
      for (const sig of signals) {
        if (handledSignalIdsRef.current.has(sig.id)) continue;
        handledSignalIdsRef.current.add(sig.id);
        ackIds.push(sig.id);

        if (sig.kind === "join_accepted") {
          setPendingJoinRoomCode(null);
          setJoinNotice(`${sig.fromName} accepted your join request!`);
          onEnterRoomRef.current(sig.roomCode, sig.game);
        } else if (sig.kind === "join_rejected") {
          setPendingJoinRoomCode(null);
          setJoinNotice(`${sig.fromName} declined your request to join.`);
        } else if (sig.kind === "room_invite") {
          if (sig.roomCode.toUpperCase() !== roomCodeRef.current?.toUpperCase()) {
            setIncomingInvite(sig);
            playSound("invite");
            triggerHaptic(35);
          }
        }
      }
      if (ackIds.length > 0) {
        void ackRoomSignals(p.playerId, ackIds);
      }
    } catch {
      // Offline / non-worker dev mode fallback
    }
  }, []);

  // Immediate sync on key state changes (debounced lightly to coalesce bursts)
  useEffect(() => {
    const id = window.setTimeout(() => {
      void syncOnce();
    }, 150);
    return () => window.clearTimeout(id);
  }, [
    roomCode,
    snapshot?.phase,
    snapshot?.selectedGame,
    snapshot?.players.length,
    snapshot?.settings.isPublic,
    snapshot?.settings.requireJoinApproval,
    profile.name,
    profile.avatarUrl,
    syncOnce
  ]);

  // Smart adaptive heartbeat: 3.5s while awaiting join acceptance, 60s mid-match, 25s otherwise
  useEffect(() => {
    const inLiveMatch = Boolean(roomCode && snapshot?.phase === "playing");
    const intervalMs = pendingJoinRoomCode ? 3500 : inLiveMatch ? 60_000 : 25_000;
    const id = window.setInterval(() => {
      void syncOnce();
    }, intervalMs);

    const onVis = () => {
      if (document.visibilityState === "visible") {
        void syncOnce();
      }
    };
    const onLfgChange = () => {
      void syncOnce();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener(LFG_UPDATED_EVENT, onLfgChange);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener(LFG_UPDATED_EVENT, onLfgChange);
    };
  }, [pendingJoinRoomCode, roomCode, snapshot?.phase, syncOnce]);

  const dismissInvite = useCallback(() => setIncomingInvite(null), []);
  const clearJoinNotice = useCallback(() => setJoinNotice(null), []);

  return {
    incomingInvite,
    dismissInvite,
    joinNotice,
    clearJoinNotice,
    pendingJoinRoomCode,
    setPendingJoinRoomCode,
    syncPresenceNow: syncOnce
  };
}
