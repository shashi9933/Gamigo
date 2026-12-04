import { useEffect, useState } from "react";
import type { GameId, Player } from "@shared/engine";
import type { ClientMessage, PostMatchVotes } from "@shared/protocol";

export interface RoomActionContextState {
  viewerId: string;
  selectedGame: GameId;
  maxPlayers: number;
  players: Player[];
  postMatchVotes: PostMatchVotes;
  isSpectator: boolean;
  joinNextRoundQueued: boolean;
  hostName: string;
  send: ((msg: ClientMessage) => void) | null;
  onLeaveRoom: (() => void) | null;
}

const EMPTY_VOTES: PostMatchVotes = {
  rematchPlayerIds: [],
  nextGameVotes: {}
};

let currentState: RoomActionContextState = {
  viewerId: "",
  selectedGame: "uno",
  maxPlayers: 8,
  players: [],
  postMatchVotes: EMPTY_VOTES,
  isSpectator: false,
  joinNextRoundQueued: false,
  hostName: "Host",
  send: null,
  onLeaveRoom: null
};

const listeners = new Set<(state: RoomActionContextState) => void>();

export function setRoomActionBridge(next: RoomActionContextState): void {
  currentState = next;
  for (const listener of listeners) {
    listener(currentState);
  }
}

export function useRoomActionBridge(): RoomActionContextState {
  const [state, setState] = useState<RoomActionContextState>(currentState);
  useEffect(() => {
    setState(currentState);
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);
  return state;
}
