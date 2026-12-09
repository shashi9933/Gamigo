import type { GameId } from "@shared/engine";

export interface GameRuleTheme {
  accentHex: string;
  headerBg: string;
  borderColor: string;
  pillBg: string;
  pillText: string;
}

export interface GameRuleSpec {
  id: GameId;
  title: string;
  emoji: string;
  playersBadge: string;
  tagline: string;
  image: string;
  objective: string;
  howToPlay: string[];
  specialRules: string[];
  howToWin: string;
  theme: GameRuleTheme;
}

const SEEN_RULES_KEY = "gamito_seen_game_rules_v1";

export function hasSeenGameRules(game: GameId): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SEEN_RULES_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return Boolean(parsed?.[game]);
  } catch {
    return false;
  }
}

export function markGameRulesSeen(game: GameId): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(SEEN_RULES_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    if (parsed[game]) return;
    parsed[game] = true;
    window.localStorage.setItem(SEEN_RULES_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors
  }
}

export const GAME_RULES_MAP: Record<GameId, GameRuleSpec> = {
  imposter: {
    id: "imposter",
    title: "Imposter",
    emoji: "🎭",
    playersBadge: "3–12 Players",
    tagline: "Find who doesn't know the secret word before they escape!",
    image: "/assets/games/imposter-card-art.jpg",
    objective:
      "Everyone receives the same secret word (or question/image) except the hidden Imposter(s), who must bluff their way through clue rounds.",
    howToPlay: [
      "Check your secret dossier privately (Crew sees the secret word; Imposter sees only the category or nothing in Blind mode).",
      "Take turns giving 1 short clue related to the word without saying the word itself.",
      "Debate suspicious or vague clues in Discussion, then vote out who you think the Imposter is."
    ],
    specialRules: [
      "Blind Mode hides even the category from the Imposter.",
      "Question Mode gives the Imposter a slightly different prompt.",
      "Image Mode shows a secret picture only to Crewmates.",
      "Final Word Guess: If enabled, a caught Imposter gets 1 last chance to guess the word and steal the win!"
    ],
    howToWin:
      "Crewmates win by voting out every Imposter (and surviving the Final Guess). Imposters win by escaping the vote or guessing the secret word.",
    theme: {
      accentHex: "#F472B6",
      headerBg: "linear-gradient(135deg, rgba(219,39,119,0.34), rgba(148,46,255,0.34))",
      borderColor: "rgba(244, 114, 182, 0.55)",
      pillBg: "rgba(244, 114, 182, 0.2)",
      pillText: "#FBCFE8"
    }
  },
  spyfall: {
    id: "spyfall",
    title: "Spyfall",
    emoji: "🕵️",
    playersBadge: "3–8 Players",
    tagline: "Ask sharp questions to catch the Spy before they pinpoint the location!",
    image: "/assets/games/spyfall-card-art.svg",
    objective:
      "All Agents share the same secret location (and an occupation), while the Spy has no idea where everyone is.",
    howToPlay: [
      "Read your dossier card privately. Agents learn the location; the Spy sees only SPY.",
      "Players take turns asking another player 1 question about the location without making it too obvious.",
      "Use the Question Ideas helper if stuck, or trigger an Accusation Vote anytime you suspect the Spy."
    ],
    specialRules: [
      "Whoever just answered automatically asks the next question.",
      "The Spy can reveal themselves anytime and tap a location on the Location Grid to try an instant win.",
      "Wrongful Accusation: Voting guilty on an innocent Agent wins the round for the Spy."
    ],
    howToWin:
      "Agents win by indicting the Spy via majority vote (and surviving Final Spy Guess). The Spy wins by guessing the location or running out the clock.",
    theme: {
      accentHex: "#22D3EE",
      headerBg: "linear-gradient(135deg, rgba(6,182,212,0.34), rgba(55,48,163,0.4))",
      borderColor: "rgba(34, 211, 238, 0.55)",
      pillBg: "rgba(34, 211, 238, 0.18)",
      pillText: "#A5F3FC"
    }
  },
  werewolf: {
    id: "werewolf",
    title: "Werewolf",
    emoji: "🐺",
    playersBadge: "3–20 Players",
    tagline: "Survive moonlit nights and unmask the beasts hiding in the village.",
    image: "/assets/games/werewolf-card-art.svg",
    objective:
      "Uncover every hidden Werewolf during daytime village debates before the pack outnumbers the villagers.",
    howToPlay: [
      "Night Phase: Special roles act in secret—Werewolves choose a victim, Seer inspects a player, Doctor/Bodyguard protects, and Witch uses potions.",
      "Morning Announcement: The village learns who survived or fell overnight.",
      "Day Discussion & Vote: Debate alibis and vote to banish one suspect."
    ],
    specialRules: [
      "One Night Mode: 1 fast night with 3 center cards, swaps/inspections, and a single decisive vote.",
      "Classic Mode: Multi-night survival with Seer, Doctor, Witch, Hunter (takes a target down), Cupid (linked Lovers), Bodyguard, and Alpha Wolf."
    ],
    howToWin:
      "Villagers win when all Werewolves are eliminated. Werewolves win when they equal or outnumber remaining Villagers (or Lovers survive together).",
    theme: {
      accentHex: "#818CF8",
      headerBg: "linear-gradient(135deg, rgba(67,56,202,0.42), rgba(15,23,42,0.55))",
      borderColor: "rgba(129, 140, 248, 0.55)",
      pillBg: "rgba(129, 140, 248, 0.2)",
      pillText: "#C7D2FE"
    }
  },
  mafia: {
    id: "mafia",
    title: "Mafia",
    emoji: "🕶️",
    playersBadge: "4–20 Players",
    tagline: "Nighttime syndicate hits vs. Detective investigations & town trials.",
    image: "/assets/games/mafia-card-art.svg",
    objective:
      "Citizens must investigate leads and vote out every Mafia operative before the syndicate gains parity.",
    howToPlay: [
      "Night Phase: Mafia & Don coordinate privately in Syndicate Chat and pick a target; Detective checks a suspect; Doctor saves one citizen.",
      "Morning Dispatch: Learn if anyone was eliminated or saved.",
      "Discussion & Voting: Cross-examine suspects and cast your elimination ballot."
    ],
    specialRules: [
      "The Don can scan a player each night to locate the Detective.",
      "Jester (optional): Wins solo if they trick the town into voting them out!",
      "Eliminated players join the private Spectator Lounge."
    ],
    howToWin:
      "Citizens win when all Mafia & Don are eliminated. Mafia wins when surviving Mafia equal or outnumber Citizens.",
    theme: {
      accentHex: "#FF4D6D",
      headerBg: "linear-gradient(135deg, rgba(220,38,38,0.38), rgba(15,7,12,0.65))",
      borderColor: "rgba(255, 77, 109, 0.55)",
      pillBg: "rgba(255, 48, 77, 0.2)",
      pillText: "#FDA4AF"
    }
  },
  uno: {
    id: "uno",
    title: "UNO",
    emoji: "🃏",
    playersBadge: "2–10 Players",
    tagline: "Match colors or numbers, stack penalties, and shout UNO on your last card!",
    image: "/assets/games/uno-card-art.jpg",
    objective: "Be the first player to empty your hand of all cards.",
    howToPlay: [
      "Play a card matching the discard pile's color, number, or symbol—or play a Wild card.",
      "If you have no playable card, draw from the deck (play immediately if playable).",
      "Tap UNO! before or right when dropping down to 1 card so opponents can't catch you."
    ],
    specialRules: [
      "House Rules (when enabled by host): Stack +2/+4 penalties, 7 swaps hands, 0 rotates all hands, and Jump-In lets anyone drop an exact card match.",
      "Catch UNO: Tap Catch on a player sitting at 1 card who forgot to call UNO!"
    ],
    howToWin: "Empty your hand first (or reach target match score across rounds).",
    theme: {
      accentHex: "#FFD43B",
      headerBg: "linear-gradient(135deg, rgba(239,68,68,0.42), rgba(153,27,27,0.5))",
      borderColor: "rgba(255, 212, 59, 0.55)",
      pillBg: "rgba(255, 212, 59, 0.2)",
      pillText: "#FEF08A"
    }
  },
  poker: {
    id: "poker",
    title: "Poker",
    emoji: "♠️",
    playersBadge: "2–9 Players",
    tagline: "No-Limit Hold'em, PLO 4-Card & Short Deck with real side pots.",
    image: "/assets/games/poker-card-art.jpg",
    objective: "Win chips by making the best 5-card poker hand or bluffing opponents into folding.",
    howToPlay: [
      "Receive private hole cards, then bet across Pre-Flop, Flop (3 community cards), Turn, and River.",
      "Choose Check, Call, Bet/Raise, All-In, or Fold when it's your turn.",
      "At Showdown, the highest ranked hand claims the pot (and any eligible side pots)."
    ],
    specialRules: [
      "PLO Mode deals 4 hole cards—you must use exactly 2 hole cards + 3 board cards.",
      "Short Deck removes 2s–5s, making Flush beat Full House.",
      "Time Bank gives extra thinking seconds in tough spots."
    ],
    howToWin: "Win every chip on the table (Tournament) or finish with the largest stack.",
    theme: {
      accentHex: "#19E58B",
      headerBg: "linear-gradient(135deg, rgba(16,185,129,0.38), rgba(6,78,59,0.55))",
      borderColor: "rgba(25, 229, 139, 0.55)",
      pillBg: "rgba(25, 229, 139, 0.2)",
      pillText: "#6EE7B7"
    }
  },
  ludo: {
    id: "ludo",
    title: "Ludo",
    emoji: "🎲",
    playersBadge: "2–5 Players",
    tagline: "Roll 6s, capture rival tokens, use safe stars, and race home!",
    image: "/assets/games/ludo-card-art.svg",
    objective: "Move all of your goti tokens out of the yard, around the track, and into the center Home.",
    howToPlay: [
      "Roll a 6 to bring a token out of your yard onto the starting square.",
      "Roll and move clockwise around the main track toward your colored home lane.",
      "Land on an opponent's single token outside safe star tiles to capture it and earn a bonus roll!"
    ],
    specialRules: [
      "Rolling a 6 grants a bonus roll (three consecutive 6s forfeits the turn).",
      "Star tiles and home-colored lanes are Safe Zones where tokens cannot be captured.",
      "You need an exact roll to enter the center finish triangle."
    ],
    howToWin: "Be the first player to get all your tokens into the center Home!",
    theme: {
      accentHex: "#56B4E9",
      headerBg: "linear-gradient(135deg, rgba(2,132,199,0.42), rgba(30,27,75,0.55))",
      borderColor: "rgba(86, 180, 233, 0.55)",
      pillBg: "rgba(86, 180, 233, 0.2)",
      pillText: "#BAE6FD"
    }
  },
  snakes: {
    id: "snakes",
    title: "Snakes & Ladders",
    emoji: "🐍",
    playersBadge: "2–5 Players",
    tagline: "Climb ladders, dodge snakes, grab shields & sprint to tile 100!",
    image: "/assets/games/snakes-card-art.svg",
    objective: "Race your token from tile 1 to the final square before anyone else.",
    howToPlay: [
      "Roll the dice on your turn to advance forward along the numbered board.",
      "Landing at the bottom of a Ladder boosts you upward immediately.",
      "Landing on a Snake head slides you down—unless you hold an active Shield!"
    ],
    specialRules: [
      "Power Tiles grant Shields, Bonus Rolls, or swaps depending on host settings.",
      "Exact Finish Bounce-Back sends excess steps backward from the final tile."
    ],
    howToWin: "Reach the final board tile first!",
    theme: {
      accentHex: "#F0E442",
      headerBg: "linear-gradient(135deg, rgba(217,119,6,0.42), rgba(69,26,3,0.6))",
      borderColor: "rgba(240, 228, 66, 0.55)",
      pillBg: "rgba(240, 228, 66, 0.2)",
      pillText: "#FEF08A"
    }
  },
  wordle: {
    id: "wordle",
    title: "Wordle Party",
    emoji: "🟩",
    playersBadge: "2–8 Players",
    tagline: "Crack the 5-letter mystery word faster and smarter than the room!",
    image: "/assets/games/wordle-card-art.jpg",
    objective: "Deduce the secret word using color-coded letter feedback.",
    howToPlay: [
      "Type a valid English word and press Enter to submit.",
      "Green = exact letter & spot; Yellow = in the word, wrong spot; Gray = not in the word.",
      "Use the clues to solve in as few guesses as possible!"
    ],
    specialRules: [
      "Race Mode: Everyone races simultaneously on the same secret word.",
      "Co-op Mode: Share one board and solve together before running out of guesses.",
      "Royale / Hard Mode: Survival elimination or strict hint reuse!"
    ],
    howToWin: "Solve in the fewest guesses (or outlast rivals in Royale) across the match.",
    theme: {
      accentHex: "#19E58B",
      headerBg: "linear-gradient(135deg, rgba(148,46,255,0.42), rgba(16,185,129,0.3))",
      borderColor: "rgba(189, 131, 255, 0.55)",
      pillBg: "rgba(25, 229, 139, 0.2)",
      pillText: "#6EE7B7"
    }
  },
  scribble: {
    id: "scribble",
    title: "Scribble",
    emoji: "🎨",
    playersBadge: "2–10 Players",
    tagline: "Sketch the secret word fast while rivals race to type the guess!",
    image: "/assets/games/scribble-card-art.svg",
    objective: "Earn maximum points by guessing drawings quickly—and drawing clearly so others guess yours!",
    howToPlay: [
      "The Drawer picks 1 of 3 secret words and sketches it live on the canvas (no letters or numbers!).",
      "Guessers type answers into the guess box; faster correct guesses earn higher points.",
      "Every player takes turns drawing across rounds."
    ],
    specialRules: [
      "Close Guesses give a subtle hint so you know you're nearly right.",
      "Progressive letter hints reveal blanks as the round clock winds down."
    ],
    howToWin: "Finish all rounds with the highest total score!",
    theme: {
      accentHex: "#F472B6",
      headerBg: "linear-gradient(135deg, rgba(204,121,167,0.42), rgba(125,42,232,0.45))",
      borderColor: "rgba(244, 114, 182, 0.55)",
      pillBg: "rgba(244, 114, 182, 0.2)",
      pillText: "#FBCFE8"
    }
  },
  crossword: {
    id: "crossword",
    title: "Crossword",
    emoji: "🧩",
    playersBadge: "2–8 Players",
    tagline: "Claim words, solve clues, and dominate the shared crossword grid!",
    image: "/assets/games/crossword-card-art.svg",
    objective: "Solve Across and Down clues to claim words and score points before opponents do.",
    howToPlay: [
      "Tap any clue or grid cell to select a word slot.",
      "Fill in letters and submit or auto-check depending on mode.",
      "Solved words lock in and award points based on length!"
    ],
    specialRules: [
      "Claim-the-Word & Race modes let players compete for each unsolved clue.",
      "Co-op Mode lets the whole room solve one puzzle together."
    ],
    howToWin: "Score the most points once the puzzle grid is completed.",
    theme: {
      accentHex: "#67E8F9",
      headerBg: "linear-gradient(135deg, rgba(6,182,212,0.38), rgba(37,99,235,0.45))",
      borderColor: "rgba(103, 232, 249, 0.55)",
      pillBg: "rgba(103, 232, 249, 0.2)",
      pillText: "#A5F3FC"
    }
  },
  crossplay: {
    id: "crossplay",
    title: "NYT Crossplay",
    emoji: "🔡",
    playersBadge: "2–4 Players",
    tagline: "15×15 tile strategy with Double/Triple multipliers & +40 Sweep bonus!",
    image: "/assets/games/crossplay-card-art.svg",
    objective: "Form intersecting English words from your 7-tile rack onto multiplier squares.",
    howToPlay: [
      "First move must cover the center star square.",
      "Drag or tap tiles from your rack onto connected horizontal or vertical board cells.",
      "Hit Play Word to score letter values + DW/TW/DL/TL bonuses and refill your rack."
    ],
    specialRules: [
      "7-Tile Sweep: Playing all 7 tiles in a single turn awards a +40 (or +50) Sweep bonus!",
      "Equal Final Turns: When the tile bag empties, remaining players get 1 final turn."
    ],
    howToWin: "Have the highest total word score when the match ends!",
    theme: {
      accentHex: "#FFE066",
      headerBg: "linear-gradient(135deg, rgba(79,70,229,0.45), rgba(2,132,199,0.45))",
      borderColor: "rgba(255, 224, 102, 0.55)",
      pillBg: "rgba(255, 224, 102, 0.2)",
      pillText: "#FEF08A"
    }
  },
  connect4: {
    id: "connect4",
    title: "Connect 4",
    emoji: "🔵",
    playersBadge: "2 Players",
    tagline: "Drop glowing discs to line up 4 horizontally, vertically, or diagonally!",
    image: "/assets/games/connect4-card-art.jpg",
    objective: "Be the first player to connect 4 of your colored discs in a straight line.",
    howToPlay: [
      "Take turns tapping any open column in the 7×6 rack.",
      "Discs drop to the lowest available slot in that column.",
      "Block opponent threats while setting up double-line traps!"
    ],
    specialRules: [
      "Best-of-3 default series alternates who drops first each round."
    ],
    howToWin: "Win the Best-of series by connecting 4 discs first.",
    theme: {
      accentHex: "#60A5FA",
      headerBg: "linear-gradient(135deg, rgba(37,99,235,0.45), rgba(29,78,216,0.45))",
      borderColor: "rgba(96, 165, 250, 0.55)",
      pillBg: "rgba(96, 165, 250, 0.2)",
      pillText: "#BFDBFE"
    }
  },
  tictactoe: {
    id: "tictactoe",
    title: "Tic-Tac-Toe",
    emoji: "❌",
    playersBadge: "2 Players",
    tagline: "Classic 3×3 blitz OR Ultimate 9-Board strategic routing!",
    image: "/assets/games/tictactoe-card-art.jpg",
    objective: "Win a row, column, or diagonal of Xs or Os (or 3 mini-boards in Ultimate mode).",
    howToPlay: [
      "Tap an empty square to place your X or O mark.",
      "In Ultimate Mode, whichever cell you pick forces your opponent into that corresponding mini-board!",
      "If sent to an already-decided mini-board, they may play anywhere open."
    ],
    specialRules: [
      "Switch between Classic 3×3 and Ultimate 9×9 in Lobby Rules."
    ],
    howToWin: "Complete 3 marks (or 3 mega-boards) in a line first.",
    theme: {
      accentHex: "#22D3EE",
      headerBg: "linear-gradient(135deg, rgba(124,58,237,0.45), rgba(34,211,238,0.35))",
      borderColor: "rgba(34, 211, 238, 0.55)",
      pillBg: "rgba(34, 211, 238, 0.2)",
      pillText: "#A5F3FC"
    }
  },
  dots: {
    id: "dots",
    title: "Dots & Boxes",
    emoji: "🟦",
    playersBadge: "2–4 Players",
    tagline: "Draw edges between dots — close a box to score and move again!",
    image: "/assets/games/dots-card-art.jpg",
    objective: "Capture more boxes than your opponents before all edges are filled.",
    howToPlay: [
      "Tap any dashed horizontal or vertical edge between two dots.",
      "When you complete the 4th side of a box, you claim it for +1 point.",
      "Every completed box grants an immediate bonus turn!"
    ],
    specialRules: [
      "Closing 2 boxes with 1 shared edge scores +2 points in a single turn!"
    ],
    howToWin: "Own the most boxes once every line on the grid is claimed.",
    theme: {
      accentHex: "#38BDF8",
      headerBg: "linear-gradient(135deg, rgba(2,132,199,0.45), rgba(14,165,233,0.4))",
      borderColor: "rgba(56, 189, 248, 0.55)",
      pillBg: "rgba(56, 189, 248, 0.2)",
      pillText: "#BAE6FD"
    }
  },
  rps: {
    id: "rps",
    title: "RPS Showdown",
    emoji: "✊",
    playersBadge: "2–8 Players",
    tagline: "Secret simultaneous throws — Rock, Paper, Scissors (+ Lizard & Spock)!",
    image: "/assets/games/rps-card-art.jpg",
    objective: "Outread opponents with secret simultaneous throws to reach target wins first.",
    howToPlay: [
      "Pick your secret move before opponents see anything.",
      "Once everyone locks in, all throws reveal at the same moment!",
      "Beat the most opponents in that throw to score +1 point."
    ],
    specialRules: [
      "Enable 5-way Rock-Paper-Scissors-Lizard-Spock in Lobby Presets!"
    ],
    howToWin: "First player to reach 3 (or 5) round wins claims the crown.",
    theme: {
      accentHex: "#FB923C",
      headerBg: "linear-gradient(135deg, rgba(234,88,12,0.45), rgba(124,45,18,0.5))",
      borderColor: "rgba(251, 146, 60, 0.55)",
      pillBg: "rgba(251, 146, 60, 0.2)",
      pillText: "#FED7AA"
    }
  },
  bluff: {
    id: "bluff",
    title: "Bluff (Cheat)",
    emoji: "🎭",
    playersBadge: "2–8 Players",
    tagline: "Play 1–4 face-down cards, lie with confidence, or Call Bluff!",
    image: "/assets/games/bluff-card-art.svg",
    objective: "Empty your hand first — without getting caught bluffing!",
    howToPlay: [
      "Lead any rank or match the active table rank by picking 1–4 cards.",
      "Play honest cards or sneak fake ones face-down into the pile.",
      "Anyone can tap Call Bluff! before the next play to expose the cards."
    ],
    specialRules: [
      "Caught bluffing? The liar picks up the entire center pile!",
      "Wrong accusation? The challenger picks up the pile instead."
    ],
    howToWin: "Play your final cards cleanly (or survive a final challenge) to win!",
    theme: {
      accentHex: "#FB7185",
      headerBg: "linear-gradient(135deg, rgba(225,29,72,0.45), rgba(126,34,206,0.45))",
      borderColor: "rgba(251, 113, 133, 0.55)",
      pillBg: "rgba(251, 113, 133, 0.2)",
      pillText: "#FECDD3"
    }
  },
  teenpatti: {
    id: "teenpatti",
    title: "Teen Patti",
    emoji: "🪙",
    playersBadge: "2–8 Players",
    tagline: "3-Card Indian Flush — play Blind for half price or Seen with Chaal!",
    image: "/assets/games/teenpatti-card-art.jpg",
    objective: "Build the strongest 3-card hand or bluff opponents into packing!",
    howToPlay: [
      "Everyone receives 3 cards face-down (Blind).",
      "Bet Blind at 1× stake, or tap See Cards and bet Chaal at 2× stake.",
      "When 2 players remain, tap Show to reveal and award the pot!"
    ],
    specialRules: [
      "Hand Order: Trail (Trio) > Pure Sequence > Sequence > Color (Flush) > Pair > High Card."
    ],
    howToWin: "Finish with the largest chip stack across the match hands.",
    theme: {
      accentHex: "#34D399",
      headerBg: "linear-gradient(135deg, rgba(5,150,105,0.45), rgba(6,78,59,0.5))",
      borderColor: "rgba(52, 211, 153, 0.55)",
      pillBg: "rgba(52, 211, 153, 0.2)",
      pillText: "#A7F3D0"
    }
  },
  blackjack: {
    id: "blackjack",
    title: "Blackjack 21",
    emoji: "🃏",
    playersBadge: "1–6 Players",
    tagline: "Hit, Stand, or Double Down to beat the Dealer without busting 21!",
    image: "/assets/games/blackjack-card-art.jpg",
    objective: "Score closer to 21 than the Dealer and build the highest bankroll!",
    howToPlay: [
      "Choose your bet ($50, $100, or $250) to deal.",
      "Tap Hit for another card, Stand to keep your total, or Double on 2 cards.",
      "After everyone acts, the Dealer draws to 17 and settles payouts."
    ],
    specialRules: [
      "Natural Blackjack (Ace + 10/Face) pays 3:2 bonus!",
      "Face cards count as 10; Aces count as 11 or 1."
    ],
    howToWin: "Finish all rounds with the biggest bankroll at the table!",
    theme: {
      accentHex: "#FDE047",
      headerBg: "linear-gradient(135deg, rgba(15,118,110,0.45), rgba(17,94,89,0.5))",
      borderColor: "rgba(253, 224, 71, 0.55)",
      pillBg: "rgba(253, 224, 71, 0.2)",
      pillText: "#FEF08A"
    }
  },
  chess: {
    id: "chess",
    title: "Chess Blitz",
    emoji: "♟️",
    playersBadge: "2 Players",
    tagline: "Outthink your rival across 64 squares and trap the enemy King!",
    image: "/assets/games/chess-card-art.jpg",
    objective: "Checkmate the opponent's King before your clock runs out.",
    howToPlay: [
      "White moves first. Tap any of your pieces to see highlighted legal moves.",
      "Capture enemy pieces, castle for King safety, and promote Pawns on the 8th rank.",
      "Deliver Checkmate to win immediately, or Resign anytime."
    ],
    specialRules: [
      "Supports Blitz (5m), Bullet (2m), and Casual time controls.",
      "En passant, castling, and 4-piece pawn promotion are fully enforced."
    ],
    howToWin: "Checkmate your opponent's King or win if they resign.",
    theme: {
      accentHex: "#818CF8",
      headerBg: "linear-gradient(135deg, rgba(67,56,202,0.45), rgba(30,27,75,0.5))",
      borderColor: "rgba(129, 140, 248, 0.55)",
      pillBg: "rgba(129, 140, 248, 0.2)",
      pillText: "#E0E7FF"
    }
  },
  checkers: {
    id: "checkers",
    title: "Checkers",
    emoji: "🔴",
    playersBadge: "2 Players",
    tagline: "Diagonal jumps, multi-capture chains, and crowned Kings!",
    image: "/assets/games/checkers-card-art.jpg",
    objective: "Capture all opponent pieces or leave them with zero legal moves.",
    howToPlay: [
      "Move diagonally forward on dark squares one step at a time.",
      "Jump over adjacent enemy checkers to capture them.",
      "Reach the opposite back row to crown a King that moves in all 4 diagonal directions!"
    ],
    specialRules: [
      "Multi-jump chains automatically keep your turn active until no more jumps exist.",
      "Forced Jump rule can be toggled in Lobby settings."
    ],
    howToWin: "Capture the last enemy piece or block every move.",
    theme: {
      accentHex: "#F87171",
      headerBg: "linear-gradient(135deg, rgba(185,28,28,0.45), rgba(127,29,29,0.5))",
      borderColor: "rgba(248, 113, 113, 0.55)",
      pillBg: "rgba(248, 113, 113, 0.2)",
      pillText: "#FECACA"
    }
  },
  othello: {
    id: "othello",
    title: "Othello (Reversi)",
    emoji: "⚫",
    playersBadge: "2 Players",
    tagline: "Flank enemy lines on the 8×8 grid to flip huge chains!",
    image: "/assets/games/othello-card-art.jpg",
    objective: "Finish the board with the majority of discs showing your color.",
    howToPlay: [
      "Place your disc to bracket one or more opponent discs vertically, horizontally, or diagonally.",
      "All bracketed enemy discs flip to your color instantly!",
      "If you have no valid flanking move, your turn automatically passes."
    ],
    specialRules: [
      "Corners are golden — they can never be flipped once captured!"
    ],
    howToWin: "Hold more discs than your opponent when the board is full or neither player can move.",
    theme: {
      accentHex: "#34D399",
      headerBg: "linear-gradient(135deg, rgba(5,150,105,0.45), rgba(6,78,59,0.5))",
      borderColor: "rgba(52, 211, 153, 0.55)",
      pillBg: "rgba(52, 211, 153, 0.2)",
      pillText: "#A7F3D0"
    }
  },
  battleship: {
    id: "battleship",
    title: "Battleship",
    emoji: "🚢",
    playersBadge: "2 Players",
    tagline: "Hide your naval fleet, scan the fog of war, and sink every ship!",
    image: "/assets/games/battleship-card-art.jpg",
    objective: "Locate and sink all 5 enemy vessels before your fleet goes down.",
    howToPlay: [
      "Shuffle your fleet layout on the 8×8 grid and tap Battle Ready.",
      "Take turns firing salvos at Enemy Waters coordinates.",
      "Score a Hit to keep firing immediately until you miss!"
    ],
    specialRules: [
      "Each fleet has 5 vessels totaling 14 grid cells (Carrier, Battleship, Destroyer, Sub, Patrol)."
    ],
    howToWin: "Sink every ship in your opponent's fleet first.",
    theme: {
      accentHex: "#38BDF8",
      headerBg: "linear-gradient(135deg, rgba(3,105,161,0.45), rgba(12,74,110,0.5))",
      borderColor: "rgba(56, 189, 248, 0.55)",
      pillBg: "rgba(56, 189, 248, 0.2)",
      pillText: "#BAE6FD"
    }
  },
  mancala: {
    id: "mancala",
    title: "Mancala (Kalah)",
    emoji: "🪨",
    playersBadge: "2 Players",
    tagline: "Sow colorful stones counter-clockwise and chain free bonus turns!",
    image: "/assets/games/mancala-card-art.jpg",
    objective: "Collect the most stones in your right-hand Store before one side clears.",
    howToPlay: [
      "Tap any of your bottom 6 pits to pick up all its stones and sow 1 per pit counter-clockwise.",
      "Land your last stone in your own Store for an instant Bonus Turn!",
      "Land your last stone in an empty pit on your side to capture opposite enemy stones."
    ],
    specialRules: [
      "When either player's 6 pits are completely empty, the rival claims all remaining stones on their side."
    ],
    howToWin: "End the match with more stones in your Store than your opponent.",
    theme: {
      accentHex: "#FBBF24",
      headerBg: "linear-gradient(135deg, rgba(180,83,9,0.45), rgba(120,53,15,0.5))",
      borderColor: "rgba(251, 191, 36, 0.55)",
      pillBg: "rgba(251, 191, 36, 0.2)",
      pillText: "#FDE68A"
    }
  },
  carrom: {
    id: "carrom",
    title: "Carrom Striker",
    emoji: "🎯",
    playersBadge: "2 Players",
    tagline: "Slide the striker, pull back to aim, and sink the Red Queen!",
    image: "/assets/games/carrom-card-art.jpg",
    objective: "Pocket your color coins + Red Queen to reach the target point goal!",
    howToPlay: [
      "Use the slider to position your blue Striker along your baseline.",
      "Drag back on the Striker like a slingshot and release to shoot!",
      "Pocketing your own coin keeps your turn alive."
    ],
    specialRules: [
      "Sinking the Red Queen requires covering it with one of your own coins on the same or next shot (+3 bonus pts).",
      "Pocketing the Striker is a foul that returns one coin and ends your turn."
    ],
    howToWin: "First player to reach Target Points (5 or 9) wins the board!",
    theme: {
      accentHex: "#F59E0B",
      headerBg: "linear-gradient(135deg, rgba(146,64,14,0.45), rgba(69,26,3,0.5))",
      borderColor: "rgba(245, 158, 11, 0.55)",
      pillBg: "rgba(245, 158, 11, 0.2)",
      pillText: "#FDE68A"
    }
  },
  dominoes: {
    id: "dominoes",
    title: "Dominoes",
    emoji: "🁣",
    playersBadge: "2–4 Players",
    tagline: "Match open chain pips from both ends and empty your tile rack!",
    image: "/assets/games/dominoes-card-art.svg",
    objective: "Be the first player to play every domino in your hand.",
    howToPlay: [
      "Tap a highlighted tile matching either the Left End or Right End of the table chain.",
      "If it fits both ends, pick whether to attach Left or Right.",
      "No match? Draw from the Boneyard (or Pass if Draw is off)."
    ],
    specialRules: [
      "If the board locks (every player passes consecutively), the player with the lowest remaining pip total wins!"
    ],
    howToWin: "Play your last domino first or win a locked table with lowest pips.",
    theme: {
      accentHex: "#94A3B8",
      headerBg: "linear-gradient(135deg, rgba(51,65,85,0.45), rgba(30,41,59,0.5))",
      borderColor: "rgba(148, 163, 184, 0.55)",
      pillBg: "rgba(148, 163, 184, 0.2)",
      pillText: "#E2E8F0"
    }
  },
  codenames: {
    id: "codenames",
    title: "Codewords",
    emoji: "🕵️",
    playersBadge: "2–10 Players",
    tagline: "Red vs Blue Spymasters give one-word clues to reveal secret agents!",
    image: "/assets/games/codenames-card-art.svg",
    objective: "Reveal all of your team's colored Agent cards before the other team.",
    howToPlay: [
      "Spymasters see the secret color key and give a one-word clue plus target count.",
      "Operatives tap word tiles on the 5×5 grid matching the clue.",
      "You get up to Clue Count + 1 guesses per turn."
    ],
    specialRules: [
      "Touching the dark Assassin card ends the game immediately in defeat!",
      "Hitting a neutral bystander or rival card ends your turn."
    ],
    howToWin: "Uncover all Red or Blue agents without hitting the Assassin.",
    theme: {
      accentHex: "#38BDF8",
      headerBg: "linear-gradient(135deg, rgba(159,18,57,0.45), rgba(7,89,133,0.5))",
      borderColor: "rgba(56, 189, 248, 0.55)",
      pillBg: "rgba(56, 189, 248, 0.2)",
      pillText: "#E0F2FE"
    }
  },
  gartic: {
    id: "gartic",
    title: "Draw Chain",
    emoji: "🎨",
    playersBadge: "2–10 Players",
    tagline: "Telephone Pictionary: Write prompts, draw them blind, and guess the chaos!",
    image: "/assets/games/gartic-card-art.svg",
    objective: "Complete funny drawing chains and earn votes during the storybook reveal.",
    howToPlay: [
      "Write a wacky prompt to kick off your sketchbook.",
      "Draw the prompt passed to you, then pass your doodle onward.",
      "Guess what the previous artist drew, then watch the full reveal!"
    ],
    specialRules: [
      "Everyone votes for their favorite album chain during the reveal finale."
    ],
    howToWin: "Earn the most votes and participation points across the reveal.",
    theme: {
      accentHex: "#F472B6",
      headerBg: "linear-gradient(135deg, rgba(126,34,206,0.45), rgba(14,165,233,0.35))",
      borderColor: "rgba(244, 114, 182, 0.55)",
      pillBg: "rgba(244, 114, 182, 0.2)",
      pillText: "#FCE7F3"
    }
  },
  mindsync: {
    id: "mindsync",
    title: "Mind Sync",
    emoji: "🧠",
    playersBadge: "2–12 Players",
    tagline: "Tune the spectrum dial to match the Psychic's hidden bullseye!",
    image: "/assets/games/mindsync-card-art.svg",
    objective: "Score bullseye points by reading your friend's clue along the spectrum.",
    howToPlay: [
      "The Psychic sees the hidden target wedge between two opposite concepts.",
      "They give one clue matching that exact position on the dial.",
      "Players slide and lock the needle before the reveal!"
    ],
    specialRules: [
      "Center bullseye pays +4 pts, outer rings pay +3 / +2 / +1 pts."
    ],
    howToWin: "Highest total score after all rotating Psychic rounds wins.",
    theme: {
      accentHex: "#22D3EE",
      headerBg: "linear-gradient(135deg, rgba(14,116,144,0.45), rgba(30,27,75,0.5))",
      borderColor: "rgba(34, 211, 238, 0.55)",
      pillBg: "rgba(34, 211, 238, 0.2)",
      pillText: "#CFFAFE"
    }
  },
  coup: {
    id: "coup",
    title: "Court Bluff",
    emoji: "👑",
    playersBadge: "2–6 Players",
    tagline: "Claim secret Court roles, steal coins, challenge bluffs & launch Coups!",
    image: "/assets/games/coup-card-art.svg",
    objective: "Be the last player with at least one unrevealed Court influence card.",
    howToPlay: [
      "Take Income (+1), Foreign Aid (+2), or claim Duke/Captain/Assassin/Ambassador powers.",
      "Anyone can Challenge a claimed role — if you lied, lose an influence card!",
      "Pay 7 coins to launch an unblockable Coup."
    ],
    specialRules: [
      "Starting a turn with 10+ coins forces an immediate Coup."
    ],
    howToWin: "Eliminate every rival's two hidden Court cards.",
    theme: {
      accentHex: "#FB7185",
      headerBg: "linear-gradient(135deg, rgba(159,18,57,0.45), rgba(88,28,135,0.5))",
      borderColor: "rgba(251, 113, 133, 0.55)",
      pillBg: "rgba(251, 113, 133, 0.2)",
      pillText: "#FFE4E6"
    }
  },
  callbreak: {
    id: "callbreak",
    title: "Callbreak",
    emoji: "♠️",
    playersBadge: "2–4 Players",
    tagline: "Predict your exact tricks and dominate with Spades trump!",
    image: "/assets/games/callbreak-card-art.svg",
    objective: "Meet or slightly exceed your trick bid across all rounds.",
    howToPlay: [
      "Bid 1–8 tricks before playing 13 tricks per round.",
      "Must follow lead suit with a higher card if able; Spades trump beats other suits.",
      "Score +Bid (and +0.1 per extra trick) if you make your bid, or -Bid if you fall short."
    ],
    specialRules: [
      "Over-winning does not hurt, just adds 0.1 per overtrick."
    ],
    howToWin: "Finish with the highest cumulative score after 3 or 5 rounds.",
    theme: {
      accentHex: "#60A5FA",
      headerBg: "linear-gradient(135deg, rgba(29,78,216,0.45), rgba(15,23,42,0.5))",
      borderColor: "rgba(96, 165, 250, 0.55)",
      pillBg: "rgba(96, 165, 250, 0.2)",
      pillText: "#DBEAFE"
    }
  },
  rummy: {
    id: "rummy",
    title: "Gin Rummy",
    emoji: "🃏",
    playersBadge: "2–4 Players",
    tagline: "Draw, form Sets & Runs, cut deadwood and knock or declare GIN!",
    image: "/assets/games/rummy-card-art.svg",
    objective: "Form Sets (3+ same rank) and Runs (3+ suited sequence) to reach target points.",
    howToPlay: [
      "Draw 1 card from the Stock pile or face-up Discard pile.",
      "Discard 1 card to end your turn — or Knock when deadwood is 10 or less.",
      "Zero deadwood triggers GIN (+25 bonus)!"
    ],
    specialRules: [
      "Beware the Undercut (+25 to defender if an opponent ties or beats your deadwood on Knock)."
    ],
    howToWin: "Reach 50 or 100 cumulative points first.",
    theme: {
      accentHex: "#34D399",
      headerBg: "linear-gradient(135deg, rgba(4,120,87,0.45), rgba(6,78,59,0.5))",
      borderColor: "rgba(52, 211, 153, 0.55)",
      pillBg: "rgba(52, 211, 153, 0.2)",
      pillText: "#D1FAE5"
    }
  },
  categories: {
    id: "categories",
    title: "Categories",
    emoji: "🔤",
    playersBadge: "1–10 Players",
    tagline: "Name Place Animal Thing! Race the letter wheel and score unique answers.",
    image: "/assets/games/categories-card-art.svg",
    objective: "Fill all 4 categories starting with the target letter faster than rivals.",
    howToPlay: [
      "Spin a fresh letter and enter a Name, Place, Animal, and Thing.",
      "Unique valid words score +10 pts; shared words score +5 pts.",
      "Review and tap any answer during dispute review before advancing."
    ],
    specialRules: [
      "Letters never repeat within a match!"
    ],
    howToWin: "Collect the highest score after 3 or 5 letter rounds.",
    theme: {
      accentHex: "#FBBF24",
      headerBg: "linear-gradient(135deg, rgba(217,119,6,0.45), rgba(120,53,15,0.5))",
      borderColor: "rgba(251, 191, 36, 0.55)",
      pillBg: "rgba(251, 191, 36, 0.2)",
      pillText: "#FEF3C7"
    }
  },
  group4: {
    id: "group4",
    title: "Group 4",
    emoji: "🟦",
    playersBadge: "1–10 Players",
    tagline: "Find the 4 hidden connections linking a 16-word puzzle grid!",
    image: "/assets/games/group4-card-art.svg",
    objective: "Group all 16 words into 4 secret categories before 4 mistakes.",
    howToPlay: [
      "Tap 4 words that share a hidden theme or wordplay link.",
      "Hit Submit — if 3 of 4 match, you get a 'One away!' hint.",
      "Solve all 4 groups with leftover lives for maximum bonus points!"
    ],
    specialRules: [
      "Players race simultaneously on the same puzzle grid!"
    ],
    howToWin: "Highest solve score with fewest mistakes wins.",
    theme: {
      accentHex: "#A78BFA",
      headerBg: "linear-gradient(135deg, rgba(79,70,229,0.45), rgba(30,27,75,0.5))",
      borderColor: "rgba(167, 139, 250, 0.55)",
      pillBg: "rgba(167, 139, 250, 0.2)",
      pillText: "#EDE9FE"
    }
  },
  "pocket-tanks": {
    id: "pocket-tanks",
    title: "Tank Blitz",
    emoji: "🚀",
    playersBadge: "2 Players (1v1)",
    tagline: "Draft 5 signature weapons, dial in wind & arc, and blast destructible terrain!",
    image: "/assets/games/pocket-tanks-card-art.jpg",
    objective: "Outscore your opponent over 5 rapid artillery volleys.",
    howToPlay: [
      "Alternate drafting 5 signature weapons from a randomized pool of 14 munitions.",
      "Drag directly on the sky canvas to slingshot-aim or fine-tune Angle & Power sliders.",
      "Tap ◀ Move / Move ▶ (up to 4 moves total) to climb ridges or dodge incoming arcs."
    ],
    specialRules: [
      "Dirt Mound & Super Heap pile earth to bury or shield; Napalm flows across slopes; Sniper & Sky Laser ignore wind!"
    ],
    howToWin: "Deal the highest total splash and direct-hit damage across all volleys.",
    theme: {
      accentHex: "#38BDF8",
      headerBg: "linear-gradient(135deg, rgba(14,165,233,0.45), rgba(30,27,75,0.5))",
      borderColor: "rgba(56, 189, 248, 0.55)",
      pillBg: "rgba(56, 189, 248, 0.2)",
      pillText: "#E0F2FE"
    }
  },
  "tank-ultra": {
    id: "tank-ultra",
    title: "Tank Ultra",
    emoji: "⚡",
    playersBadge: "2 Players (1v1)",
    tagline: "Next-gen aurora artillery with 3D-shaded tanks, dynamic camera zoom, glowing lava craters & 30 weapons!",
    image: "/assets/games/tank-ultra.jpg",
    objective: "Outscore your rival across cinematic ballistic volleys with all 30 munitions.",
    howToPlay: [
      "Draft your arsenal or enter Express Chaos with all 30 signature weapons unlocked.",
      "Drag on the aurora battlefield or use Angle & Power sliders to curve your shot through live wind.",
      "Watch dynamic tracking cam, scorched lava craters, volumetric shockwaves, and mud-burial traps!"
    ],
    specialRules: [
      "Includes all 30 physics munitions: Super Nuke mushroom blasts, Orbital Ion beams, Tunnel Worms, Plasma Spheres & more!"
    ],
    howToWin: "Rack up the highest total splash, direct-hit, and tactical bury score across all volleys.",
    theme: {
      accentHex: "#22D3EE",
      headerBg: "linear-gradient(135deg, rgba(14,165,233,0.55), rgba(88,28,135,0.65))",
      borderColor: "rgba(34, 211, 238, 0.65)",
      pillBg: "rgba(34, 211, 238, 0.22)",
      pillText: "#ECFEFF"
    }
  },
  divyastra: {
    id: "divyastra",
    title: "DIVYASTRA: Cosmic Clash",
    emoji: "🏹",
    playersBadge: "2 Players (1v1)",
    tagline: "Mythic bow-and-chariot duel powered by Tapasya energy & 8 signature elemental Astras!",
    image: "/assets/games/divyastra-card-art.jpg",
    objective: "Shatter your rival's Celestial Chariot or outlast them across 5 cosmic rounds.",
    howToPlay: [
      "Fire Celestial Arrows (0 TP) to build Tapasya charge while reading live wind on the 2.5D parallax sky.",
      "Combine elements: Varunastra extinguishes Agneyastra fire into Steam Storms; Indrastra conducts 1.5× lightning through flooded ground!",
      "Raise mountain walls with Parvatastra, tunnel underneath with Bhaumastra, or block Brahmastra cleanly using Brahmadanda (50 TP)!"
    ],
    specialRules: [
      "Powered by PixiJS WebGL 5-layer parallax, textured destructible ridges & reactive elemental terrain states."
    ],
    howToWin: "Reduce opponent HP to 0 or hold the higher remaining HP & damage score at Round 5.",
    theme: {
      accentHex: "#FACC15",
      headerBg: "linear-gradient(135deg, rgba(250,204,21,0.45), rgba(147,51,234,0.55))",
      borderColor: "rgba(250, 204, 21, 0.6)",
      pillBg: "rgba(250, 204, 21, 0.2)",
      pillText: "#FEF9C3"
    }
  }
};
