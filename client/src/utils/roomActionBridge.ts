import { useEffect, useState } from "react";
import type { ClientMessage } from "@shared/protocol";

export interface RoomActionContextState {
  isSpectator: boolean;
  hostName: string;
  send: ((msg: ClientMessage) => void) | null;
  onLeaveRoom: (() => void) | null;
}

let currentState: RoomActionContextState = {
  isSpectator: false,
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
