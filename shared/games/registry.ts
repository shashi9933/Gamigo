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
import { connect4Module, defaultConnect4Config } from "./connect4/engine";
import { tictactoeModule, defaultTicTacToeConfig } from "./tictactoe/engine";
import { dotsModule, defaultDotsConfig } from "./dots/engine";
import { rpsModule, defaultRpsConfig } from "./rps/engine";
import { bluffModule, defaultBluffConfig } from "./bluff/engine";
import { teenpattiModule, defaultTeenPattiConfig } from "./teenpatti/engine";
import { blackjackModule, defaultBlackjackConfig } from "./blackjack/engine";
import { chessModule, defaultChessConfig } from "./chess/engine";
import { checkersModule, defaultCheckersConfig } from "./checkers/engine";
import { othelloModule, defaultOthelloConfig } from "./othello/engine";
import { battleshipModule, defaultBattleshipConfig } from "./battleship/engine";
import { mancalaModule, defaultMancalaConfig } from "./mancala/engine";
import { carromModule, defaultCarromConfig } from "./carrom/engine";
import { dominoesModule, defaultDominoConfig } from "./dominoes/engine";
import { codenamesModule, defaultCodenamesConfig } from "./codenames/engine";
import { garticModule, defaultGarticConfig } from "./gartic/engine";
import { mindSyncModule, defaultMindSyncConfig } from "./mindsync/engine";
import { coupModule, defaultCoupConfig } from "./coup/engine";
import { callbreakModule, defaultCallbreakConfig } from "./callbreak/engine";
import { rummyModule, defaultRummyConfig } from "./rummy/engine";
import { categoriesModule, defaultCategoriesConfig } from "./categories/engine";
import { group4Module, defaultGroup4Config } from "./group4/engine";
import { pocketTanksModule, defaultPocketTanksConfig } from "./pocket-tanks/engine";
import { tankUltraModule, defaultTankUltraConfig } from "./tank-ultra/engine";
import { divyastraModule, defaultDivyastraConfig } from "./divyastra/engine";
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
  mafia: mafiaModule,
  connect4: connect4Module,
  tictactoe: tictactoeModule,
  dots: dotsModule,
  rps: rpsModule,
  bluff: bluffModule,
  teenpatti: teenpattiModule,
  blackjack: blackjackModule,
  chess: chessModule,
  checkers: checkersModule,
  othello: othelloModule,
  battleship: battleshipModule,
  mancala: mancalaModule,
  carrom: carromModule,
  dominoes: dominoesModule,
  codenames: codenamesModule,
  gartic: garticModule,
  mindsync: mindSyncModule,
  coup: coupModule,
  callbreak: callbreakModule,
  rummy: rummyModule,
  categories: categoriesModule,
  group4: group4Module,
  "pocket-tanks": pocketTanksModule,
  "tank-ultra": tankUltraModule,
  divyastra: divyastraModule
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
    mafia: { ...defaultMafiaConfig },
    connect4: { ...defaultConnect4Config },
    tictactoe: { ...defaultTicTacToeConfig },
    dots: { ...defaultDotsConfig },
    rps: { ...defaultRpsConfig },
    bluff: { ...defaultBluffConfig },
    teenpatti: { ...defaultTeenPattiConfig },
    blackjack: { ...defaultBlackjackConfig },
    chess: { ...defaultChessConfig },
    checkers: { ...defaultCheckersConfig },
    othello: { ...defaultOthelloConfig },
    battleship: { ...defaultBattleshipConfig },
    mancala: { ...defaultMancalaConfig },
    carrom: { ...defaultCarromConfig },
    dominoes: { ...defaultDominoConfig },
    codenames: { ...defaultCodenamesConfig },
    gartic: { ...defaultGarticConfig },
    mindsync: { ...defaultMindSyncConfig },
    coup: { ...defaultCoupConfig },
    callbreak: { ...defaultCallbreakConfig },
    rummy: { ...defaultRummyConfig },
    categories: { ...defaultCategoriesConfig },
    group4: { ...defaultGroup4Config },
    "pocket-tanks": { ...defaultPocketTanksConfig },
    "tank-ultra": { ...defaultTankUltraConfig },
    divyastra: { ...defaultDivyastraConfig }
  };
}
