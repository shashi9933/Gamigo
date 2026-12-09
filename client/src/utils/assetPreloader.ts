import type { GameId } from "@shared/engine";
import { getAudioContext } from "./sound";
import { preloadSoundEmotes } from "./soundEmotes";

const preloadedImages = new Set<string>();
const preloadedBoards = new Set<GameId>();

const GAME_SPECIFIC_ASSETS: Partial<Record<GameId, string[]>> = {
  uno: ["/assets/backgrounds/uno-lounge-bg.jpg", "/assets/games/uno-card-art.jpg"],
  poker: ["/assets/games/poker-card-art.jpg"],
  ludo: ["/assets/games/ludo-card-art.svg"],
  snakes: ["/assets/games/snakes-card-art.svg"],
  wordle: ["/assets/games/wordle-card-art.jpg"],
  scribble: ["/assets/games/scribble-card-art.svg"],
  crossword: ["/assets/games/crossword-card-art.svg"],
  crossplay: ["/assets/games/crossplay-card-art.svg"],
  imposter: [
    "/assets/games/imposter-card-art.jpg",
    "/assets/deduction/role-crew.jpg",
    "/assets/deduction/role-imposter.svg",
    "/assets/deduction/img-pizza.svg",
    "/assets/deduction/img-beach.svg",
    "/assets/deduction/img-cinema.jpg",
    "/assets/deduction/img-space.svg"
  ],
  spyfall: [
    "/assets/games/spyfall-card-art.svg",
    "/assets/deduction/role-spy.svg",
    "/assets/deduction/role-crew.jpg"
  ],
  werewolf: [
    "/assets/games/werewolf-card-art.svg",
    "/assets/deduction/role-werewolf.svg",
    "/assets/deduction/role-seer.svg",
    "/assets/deduction/role-crew.jpg"
  ],
  mafia: [
    "/assets/games/mafia-card-art.svg",
    "/assets/deduction/role-mafia.svg",
    "/assets/deduction/role-detective.svg",
    "/assets/deduction/role-crew.jpg"
  ],
  connect4: ["/assets/games/connect4-card-art.jpg"],
  tictactoe: ["/assets/games/tictactoe-card-art.jpg"],
  dots: ["/assets/games/dots-card-art.jpg"],
  rps: ["/assets/games/rps-card-art.jpg"],
  bluff: ["/assets/games/bluff-card-art.svg"],
  teenpatti: ["/assets/games/teenpatti-card-art.jpg"],
  blackjack: ["/assets/games/blackjack-card-art.jpg"],
  chess: ["/assets/games/chess-card-art.jpg"],
  checkers: ["/assets/games/checkers-card-art.jpg"],
  othello: ["/assets/games/othello-card-art.jpg"],
  battleship: ["/assets/games/battleship-card-art.jpg"],
  mancala: ["/assets/games/mancala-card-art.jpg"],
  carrom: ["/assets/games/carrom-card-art.jpg"],
  dominoes: ["/assets/games/dominoes-card-art.svg"],
  codenames: ["/assets/games/codenames-card-art.svg"],
  gartic: ["/assets/games/gartic-card-art.svg"],
  mindsync: ["/assets/games/mindsync-card-art.svg"],
  coup: ["/assets/games/coup-card-art.svg"],
  callbreak: ["/assets/games/callbreak-card-art.svg"],
  rummy: ["/assets/games/rummy-card-art.svg"],
  categories: ["/assets/games/categories-card-art.svg"],
  group4: ["/assets/games/group4-card-art.svg"],
  "pocket-tanks": ["/assets/games/pocket-tanks-card-art.jpg"],
  "tank-ultra": ["/assets/games/tank-ultra.jpg"],
  divyastra: [
    "/assets/games/divyastra-card-art.jpg",
    "/assets/divyastra/bg_sky_nebula.jpg",
    "/assets/divyastra/bg_far_temples.png",
    "/assets/divyastra/bg_mid_cliffs.png",
    "/assets/divyastra/tex_rock_cliff.jpg",
    "/assets/divyastra/chariot_blue.png",
    "/assets/divyastra/chariot_red.png",
    "/assets/divyastra/archer_body.png",
    "/assets/divyastra/archer_red_body.png",
    "/assets/divyastra/archer_bow_arm.png"
  ]
};

const BOARD_LOADERS: Record<GameId, () => Promise<unknown>> = {
  wordle: () => import("../boards/WordleBoard"),
  uno: () => import("../boards/UnoTable"),
  poker: () => import("../boards/PokerTable"),
  ludo: () => import("../boards/LudoBoard"),
  snakes: () => import("../boards/SnakesBoard"),
  scribble: () => import("../boards/ScribbleBoard"),
  crossword: () => import("../boards/CrosswordBoard"),
  crossplay: () => import("../boards/CrossplayBoard"),
  imposter: () => import("../boards/ImposterBoard"),
  spyfall: () => import("../boards/SpyfallBoard"),
  werewolf: () => import("../boards/WerewolfBoard"),
  mafia: () => import("../boards/MafiaBoard"),
  connect4: () => import("../boards/Connect4Board"),
  tictactoe: () => import("../boards/TicTacToeBoard"),
  dots: () => import("../boards/DotsBoard"),
  rps: () => import("../boards/RpsBoard"),
  bluff: () => import("../boards/BluffBoard"),
  teenpatti: () => import("../boards/TeenPattiBoard"),
  blackjack: () => import("../boards/BlackjackBoard"),
  chess: () => import("../boards/ChessBoard"),
  checkers: () => import("../boards/CheckersBoard"),
  othello: () => import("../boards/OthelloBoard"),
  battleship: () => import("../boards/BattleshipBoard"),
  mancala: () => import("../boards/MancalaBoard"),
  carrom: () => import("../boards/CarromBoard"),
  dominoes: () => import("../boards/DominoesBoard"),
  codenames: () => import("../boards/CodenamesBoard"),
  gartic: () => import("../boards/GarticBoard"),
  mindsync: () => import("../boards/MindSyncBoard"),
  coup: () => import("../boards/CoupBoard"),
  callbreak: () => import("../boards/CallbreakBoard"),
  rummy: () => import("../boards/RummyBoard"),
  categories: () => import("../boards/CategoriesBoard"),
  group4: () => import("../boards/Group4Board"),
  "pocket-tanks": () => import("../boards/PocketTanksBoard"),
  "tank-ultra": () => import("../boards/TankUltraBoard"),
  divyastra: () => import("../boards/DivyastraBoard")
};

function preloadImageUrl(url: string): Promise<void> {
  if (!url || typeof window === "undefined") return Promise.resolve();
  if (preloadedImages.has(url)) return Promise.resolve();
  preloadedImages.add(url);

  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (typeof img.decode === "function") {
        void img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

export function preloadBoardChunk(gameId: GameId): Promise<void> {
  if (preloadedBoards.has(gameId)) return Promise.resolve();
  preloadedBoards.add(gameId);
  return BOARD_LOADERS[gameId]()
    .then(() => undefined)
    .catch(() => {
      preloadedBoards.delete(gameId);
    });
}

/**
 * Downloads and decodes all animations/chunks, board artwork, seated avatars,
 * and sound effect MP3 clips BEFORE the match starts so gameplay stays 60fps.
 */
export async function preloadGameAssets(
  gameId: GameId,
  extraAvatarUrls: string[] = []
): Promise<void> {
  if (typeof window === "undefined") return;
  getAudioContext();
  const gameImages = GAME_SPECIFIC_ASSETS[gameId] ?? [];
  const allImages = Array.from(
    new Set([...gameImages, ...extraAvatarUrls.filter(Boolean)])
  );

  await Promise.allSettled([
    preloadBoardChunk(gameId),
    preloadSoundEmotes(),
    import("../components/gameplay/shared/Dice3D"),
    ...allImages.map((url) => preloadImageUrl(url))
  ]);
}
