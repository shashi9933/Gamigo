import type { GameId, GameModule } from "../engine";
import { wordleModule, defaultWordleConfig } from "./wordle/engine";
import { unoModule, defaultUnoConfig } from "./uno/engine";
import { pokerModule, defaultPokerConfig } from "./poker/engine";
import { ludoModule, defaultLudoConfig } from "./ludo/engine";
import { snakesModule, defaultSnakesConfig } from "./snakes/engine";
import { scribbleModule, defaultScribbleConfig } from "./scribble/engine";
import { crosswordModule, defaultCrosswordConfig } from "./crossword/engine";
import { crossplayModule, defaultCrossplayConfig } from "./crossplay/engine";
import { imposterModule, defaultImposterConfig } from "./imposter/engine";
import { spyfallModule, defaultSpyfallConfig } from "./spyfall/engine";
import { werewolfModule, defaultWerewolfConfig } from "./werewolf/engine";
import { mafiaModule, defaultMafiaConfig } from "./mafia/engine";
import type { GameConfigs } from "../protocol";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_REGISTRY: Record<GameId, GameModule<any, any, any, any>> = {
  wordle: wordleModule,
  uno: unoModule,
  poker: pokerModule,
  ludo: ludoModule,
  snakes: snakesModule,
  scribble: scribbleModule,
  crossword: crosswordModule,
  crossplay: crossplayModule,
  imposter: imposterModule,
  spyfall: spyfallModule,
  werewolf: werewolfModule,
  mafia: mafiaModule
};

export function createDefaultGameConfigs(): GameConfigs {
  return {
    wordle: { ...defaultWordleConfig },
    uno: { ...defaultUnoConfig },
    poker: { ...defaultPokerConfig },
    ludo: { ...defaultLudoConfig },
    snakes: { ...defaultSnakesConfig },
    scribble: { ...defaultScribbleConfig },
    crossword: { ...defaultCrosswordConfig },
    crossplay: { ...defaultCrossplayConfig },
    imposter: { ...defaultImposterConfig },
    spyfall: { ...defaultSpyfallConfig },
    werewolf: { ...defaultWerewolfConfig },
    mafia: { ...defaultMafiaConfig }
  };
}
