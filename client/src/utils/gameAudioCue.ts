import type { GameId } from "@shared/engine";
import type { ClientMessage, RoomSnapshot } from "@shared/protocol";
import { extractMatchTelemetry } from "./matchStatExtractor";
import { playSound, type SoundEffect } from "./sound";

/**
 * Extracts active turn player ID across any of the 35 Gamito engines without
 * pulling server engine modules into the client bundle.
 */
export function extractActiveTurnId(snapshot: RoomSnapshot | null): string | null {
  if (!snapshot?.gameState || snapshot.phase !== "playing") return null;
  const s = snapshot.gameState.state as unknown as Record<string, unknown>;
  if (typeof s.currentTurnId === "string") return s.currentTurnId;
  if (typeof s.currentTurnPlayerId === "string") return s.currentTurnPlayerId;
  if (typeof s.activeTurnPlayerId === "string") return s.activeTurnPlayerId;
  if (typeof s.coopTurnPlayerId === "string") return s.coopTurnPlayerId;
  if (
    typeof s.currentTurnIndex === "number" &&
    Array.isArray(s.playerOrder) &&
    typeof s.playerOrder[s.currentTurnIndex] === "string"
  ) {
    return s.playerOrder[s.currentTurnIndex] as string;
  }
  return null;
}

/**
 * Plays crisp tactile audio whenever a player sends an action in ANY game.
 * `playSound` enforces a 55ms per-effect cooldown so boards that also play their
 * own custom sound will never double-stack loudly.
 */
export function playActionDispatchSound(
  game: GameId | undefined,
  action: Record<string, unknown>
): void {
  const rawType = typeof action.type === "string" ? action.type.toLowerCase() : "";

  // Tank Blitz / Tank Ultra play specialized 30-weapon launch & diesel track sounds
  if (game === "pocket-tanks" || game === "tank-ultra" || game === "divyastra") {
    if (rawType === "pick_weapon") playSound("select");
    return;
  }

  let effect: SoundEffect = "select";

  if (rawType === "aim") return;

  if (
    rawType.includes("bet") ||
    rawType.includes("raise") ||
    rawType.includes("call") && rawType !== "call_uno" ||
    rawType === "bid" ||
    rawType === "chaal" ||
    rawType === "blind" ||
    rawType === "double" ||
    rawType === "all_in" ||
    rawType === "sideshow"
  ) {
    effect = "chip";
  } else if (
    rawType.includes("card") ||
    rawType === "hit" ||
    rawType === "stand" ||
    rawType === "play" ||
    rawType === "jump_in" ||
    rawType === "discard" ||
    rawType === "meld" ||
    rawType === "declare" ||
    rawType === "fold" ||
    rawType === "pack" ||
    rawType === "pass_after_draw"
  ) {
    effect = "card";
  } else if (rawType === "call_uno" || rawType === "catch_uno" || rawType === "show") {
    effect = "uno";
  } else if (rawType === "roll" || rawType === "roll_dice") {
    effect = "dice_roll";
  } else if (rawType === "strike" || rawType === "throw") {
    effect = "whoosh";
  } else if (rawType === "fire") {
    effect = game === "battleship" ? "whoosh" : "explosion";
  } else if (rawType === "confirm_fleet" || rawType === "ready") {
    effect = "ready";
  } else if (
    rawType === "move" ||
    rawType === "drop" ||
    rawType === "place" ||
    rawType === "sow" ||
    rawType === "draw_line" ||
    rawType === "play_tile"
  ) {
    effect = "wood_tap";
  } else if (
    rawType.includes("guess") ||
    rawType.includes("submit") ||
    rawType.includes("reveal") ||
    rawType === "draw_tile" ||
    rawType === "pick"
  ) {
    effect = "tile";
  } else if (
    rawType.includes("vote") ||
    rawType.includes("accuse") ||
    rawType.includes("challenge") ||
    rawType.includes("block") ||
    rawType.includes("kill") ||
    rawType.includes("eliminate")
  ) {
    effect = "gavel";
  } else if (rawType === "next_round" || rawType === "next_hand") {
    effect = "start";
  } else if (rawType === "pass" || rawType === "skip") {
    effect = "move";
  } else if (
    game === "uno" ||
    game === "poker" ||
    game === "blackjack" ||
    game === "teenpatti" ||
    game === "rummy" ||
    game === "callbreak" ||
    game === "bluff"
  ) {
    effect = "card";
  } else if (
    game === "chess" ||
    game === "checkers" ||
    game === "othello" ||
    game === "mancala" ||
    game === "dominoes" ||
    game === "dots" ||
    game === "connect4" ||
    game === "tictactoe" ||
    game === "carrom"
  ) {
    effect = "wood_tap";
  }

  playSound(effect);
}

/**
 * Plays crisp audio feedback on outgoing room / lobby / reaction messages.
 */
export function playClientMessageSound(msg: ClientMessage): void {
  switch (msg.type) {
    case "toggle_ready":
    case "rematch":
      playSound("ready");
      break;
    case "start_game":
      playSound("start");
      break;
    case "select_game":
    case "set_room_theme":
    case "update_game_config":
    case "update_room_settings":
      playSound("select");
      break;
    case "return_to_lobby":
      playSound("move");
      break;
    case "respond_join_request":
      playSound(msg.accept ? "ready" : "error");
      break;
    default:
      break;
  }
}

/**
 * Reacts to state_sync transitions across all 35 games:
 * - Match start chime
 * - Player joined lobby cue
 * - Active turn handoff cue to viewer
 * - Match finish win / loss / draw cue
 */
export function processRoomSnapshotAudio(
  prev: RoomSnapshot | null,
  next: RoomSnapshot
): void {
  if (!prev || prev.roomCode !== next.roomCode) return;

  // Player joined / left in lobby
  if (prev.phase === "lobby" && next.phase === "lobby") {
    if (next.players.length > prev.players.length) {
      playSound("ready");
    }
    return;
  }

  // Lobby -> Match started
  if (prev.phase === "lobby" && next.phase === "playing") {
    playSound("start");
    return;
  }

  // Match finished: play outcome-appropriate cue (tank boards play theirs after final shot lands & settles)
  if (prev.phase !== "finished" && next.phase === "finished") {
    if (
      next.selectedGame === "tank-ultra" ||
      next.selectedGame === "pocket-tanks" ||
      next.selectedGame === "divyastra"
    ) {
      return;
    }
    const telemetry = extractMatchTelemetry(next);
    if (telemetry) {
      if (telemetry.won) {
        playSound("win");
      } else {
        playSound("loss");
      }
    } else {
      playSound("win");
    }
    return;
  }

  // Turn handoff to viewer in active gameplay (PocketTanksBoard / TankUltraBoard trigger turn sound after 2s shot hold)
  if (
    next.phase === "playing" &&
    next.selectedGame !== "pocket-tanks" &&
    next.selectedGame !== "tank-ultra" &&
    next.selectedGame !== "divyastra"
  ) {
    const prevTurnId = extractActiveTurnId(prev);
    const nextTurnId = extractActiveTurnId(next);
    if (nextTurnId && nextTurnId === next.viewerId && prevTurnId !== next.viewerId) {
      playSound("turn");
    }
  }
}
