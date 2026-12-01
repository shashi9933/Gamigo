import {
  evaluate,
  getCardCode,
  type HandRank,
  rank as getEvaluatorRank,
  rankDescription
} from "@pokertools/evaluator";
import type { PokerVariant } from "./types";

const HR_STRAIGHT_FLUSH = 0 as HandRank;
const HR_FOUR_OF_A_KIND = 1 as HandRank;
const HR_FULL_HOUSE = 2 as HandRank;
const HR_FLUSH = 3 as HandRank;
const HR_STRAIGHT = 4 as HandRank;
const HR_THREE_OF_A_KIND = 5 as HandRank;
const HR_TWO_PAIR = 6 as HandRank;
const HR_ONE_PAIR = 7 as HandRank;
const HR_HIGH_CARD = 8 as HandRank;

const RANK_CHARS = "23456789TJQKA";
const SUITS = ["s", "h", "d", "c"] as const;

const RANK_PLURALS: Record<string, string> = {
  "2": "Twos",
  "3": "Threes",
  "4": "Fours",
  "5": "Fives",
  "6": "Sixes",
  "7": "Sevens",
  "8": "Eights",
  "9": "Nines",
  T: "Tens",
  J: "Jacks",
  Q: "Queens",
  K: "Kings",
  A: "Aces"
};

const RANK_SINGULAR: Record<string, string> = {
  "2": "Two",
  "3": "Three",
  "4": "Four",
  "5": "Five",
  "6": "Six",
  "7": "Seven",
  "8": "Eight",
  "9": "Nine",
  T: "Ten",
  J: "Jack",
  Q: "Queen",
  K: "King",
  A: "Ace"
};

export function createPokerDeck(variant: PokerVariant): string[] {
  const ranks = variant === "short_deck" ? "6789TJQKA" : RANK_CHARS;
  const deck: string[] = [];
  for (const r of ranks) {
    for (const s of SUITS) {
      deck.push(`${r}${s}`);
    }
  }
  return deck;
}

function combinations<T>(items: readonly T[], k: number): T[][] {
  const result: T[][] = [];
  function backtrack(start: number, cur: T[]) {
    if (cur.length === k) {
      result.push([...cur]);
      return;
    }
    for (let i = start; i <= items.length - (k - cur.length); i++) {
      cur.push(items[i]!);
      backtrack(i + 1, cur);
      cur.pop();
    }
  }
  backtrack(0, []);
  return result;
}

export interface EvaluatedHand {
  score: number; // lower is better
  category: HandRank;
  label: string;
  bestFiveCards: string[];
}

function describeFiveCards(cards: string[], category: HandRank): string {
  const counts: Record<string, number> = {};
  for (const c of cards) {
    const r = c[0]!;
    counts[r] = (counts[r] ?? 0) + 1;
  }
  const byFreqThenRank = Object.entries(counts).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return RANK_CHARS.indexOf(b[0]) - RANK_CHARS.indexOf(a[0]);
  });

  const topRank = byFreqThenRank[0]?.[0] ?? "A";
  const secondRank = byFreqThenRank[1]?.[0] ?? "K";

  switch (category) {
    case HR_STRAIGHT_FLUSH:
      return topRank === "A" && byFreqThenRank.some(([r]) => r === "K")
        ? "Royal Flush"
        : `Straight Flush — ${RANK_SINGULAR[topRank]} High`;
    case HR_FOUR_OF_A_KIND:
      return `Four of a Kind — ${RANK_PLURALS[topRank]}`;
    case HR_FULL_HOUSE:
      return `Full House — ${RANK_PLURALS[topRank]} full of ${RANK_PLURALS[secondRank]}`;
    case HR_FLUSH:
      return `Flush — ${RANK_SINGULAR[topRank]} High`;
    case HR_STRAIGHT:
      return `Straight — ${RANK_SINGULAR[topRank]} High`;
    case HR_THREE_OF_A_KIND:
      return `Three of a Kind — ${RANK_PLURALS[topRank]}`;
    case HR_TWO_PAIR:
      return `Two Pair — ${RANK_PLURALS[topRank]} & ${RANK_PLURALS[secondRank]}`;
    case HR_ONE_PAIR:
      return `Pair of ${RANK_PLURALS[topRank]}`;
    case HR_HIGH_CARD:
      return `High Card — ${RANK_SINGULAR[topRank]}`;
    default:
      return rankDescription(category);
  }
}

/**
 * Evaluates a 5-card hand under Short Deck (6+) rules where Flush beats Full House
 * and A-6-7-8-9 is the lowest straight (wheel).
 */
function evaluateShortDeckFive(five: string[]): { score: number; category: HandRank } {
  const codes = five.map(getCardCode);
  let baseScore = evaluate(codes);
  let cat = getEvaluatorRank(codes);

  // Check A-6-7-8-9 wrap straight in Short Deck
  const ranksSet = new Set(five.map((c) => c[0]!));
  const isWrapStraight =
    ranksSet.size === 5 &&
    ranksSet.has("A") &&
    ranksSet.has("6") &&
    ranksSet.has("7") &&
    ranksSet.has("8") &&
    ranksSet.has("9");
  const isFlush = five.every((c) => c[1] === five[0]![1]);

  if (isWrapStraight) {
    // Substitute A-6-7-8-9 with standard wheel-equivalent score just below 6-7-8-9-T
    if (isFlush) {
      cat = HR_STRAIGHT_FLUSH;
      baseScore = 10; // straight flush lowest
    } else {
      cat = HR_STRAIGHT;
      baseScore = 1609; // straight lowest
    }
  }

  // In Short Deck, Flush beats Full House!
  // Base evaluator orders: StraightFlush(0) < FourOfAKind(1) < FullHouse(2) < Flush(3) < ...
  // Remap score bucket so Flush sits strictly below FullHouse.
  if (cat === HR_FLUSH) {
    baseScore = baseScore - 1000;
  } else if (cat === HR_FULL_HOUSE) {
    baseScore = baseScore + 1000;
  }

  return { score: baseScore, category: cat };
}

export function evaluateBestHand(
  holeCards: string[],
  boardCards: string[],
  variant: PokerVariant
): EvaluatedHand | null {
  if (variant === "plo") {
    if (holeCards.length < 2 || boardCards.length < 3) return null;
    const holeCombos = combinations(holeCards, 2);
    const boardCombos = combinations(boardCards, 3);
    let best: EvaluatedHand | null = null;
    for (const h of holeCombos) {
      for (const b of boardCombos) {
        const five = [...h, ...b];
        const codes = five.map(getCardCode);
        const score = evaluate(codes);
        if (!best || score < best.score) {
          const category = getEvaluatorRank(codes);
          best = {
            score,
            category,
            label: describeFiveCards(five, category),
            bestFiveCards: five
          };
        }
      }
    }
    return best;
  }

  const all = [...holeCards, ...boardCards];
  if (all.length < 5) {
    // Pre-flop aid for 2 hole cards
    if (holeCards.length === 2) {
      const r1 = holeCards[0]![0]!;
      const r2 = holeCards[1]![0]!;
      if (r1 === r2) {
        return {
          score: 99999,
          category: HR_ONE_PAIR,
          label: `Pocket ${RANK_PLURALS[r1]}`,
          bestFiveCards: holeCards
        };
      }
      const hi = RANK_CHARS.indexOf(r1) >= RANK_CHARS.indexOf(r2) ? r1 : r2;
      const suited = holeCards[0]![1] === holeCards[1]![1] ? " Suited" : "";
      return {
        score: 99999,
        category: HR_HIGH_CARD,
        label: `${RANK_SINGULAR[hi]} High${suited}`,
        bestFiveCards: holeCards
      };
    }
    return null;
  }

  const fiveCombos = combinations(all, 5);
  let best: EvaluatedHand | null = null;
  for (const five of fiveCombos) {
    let score: number;
    let category: HandRank;
    if (variant === "short_deck") {
      const res = evaluateShortDeckFive(five);
      score = res.score;
      category = res.category;
    } else {
      const codes = five.map(getCardCode);
      score = evaluate(codes);
      category = getEvaluatorRank(codes);
    }
    if (!best || score < best.score) {
      best = {
        score,
        category,
        label: describeFiveCards(five, category),
        bestFiveCards: five
      };
    }
  }
  return best;
}
