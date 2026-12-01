import type { GameId, GameModule } from "../engine";
import { wordleModule, defaultWordleConfig } from "./wordle/engine";
import { unoModule, defaultUnoConfig } from "./uno/engine";
import { pokerModule, defaultPokerConfig } from "./poker/engine";
import type { GameConfigs } from "../protocol";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_REGISTRY: Record<GameId, GameModule<any, any, any, any>> = {
  wordle: wordleModule,
  uno: unoModule,
  poker: pokerModule
};

export function createDefaultGameConfigs(): GameConfigs {
  return {
    wordle: { ...defaultWordleConfig },
    uno: { ...defaultUnoConfig },
    poker: { ...defaultPokerConfig }
  };
}
