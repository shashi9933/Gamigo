import { cryptoShuffle } from "../../random";
import type { ScribbleCategory, ScribbleDifficulty } from "./types";

const WORDS: Record<
  Exclude<ScribbleCategory, "all">,
  Record<ScribbleDifficulty, string[]>
> = {
  animals: {
    easy: ["cat", "dog", "fish", "bird", "frog", "duck", "lion", "bear", "cow", "owl"],
    medium: ["penguin", "dolphin", "giraffe", "octopus", "kangaroo", "turtle", "panda", "rabbit"],
    hard: ["chameleon", "platypus", "flamingo", "hedgehog", "jellyfish", "porcupine"]
  },
  food: {
    easy: ["pizza", "cake", "apple", "bread", "egg", "taco", "grape", "corn", "ice cream", "donut"],
    medium: ["burger", "pancake", "sushi", "popcorn", "avocado", "cookie", "noodles", "banana"],
    hard: ["croissant", "pineapple", "spaghetti", "watermelon", "milkshake", "cheesecake"]
  },
  objects: {
    easy: ["car", "book", "hat", "key", "cup", "bed", "lamp", "clock", "shoe", "ball"],
    medium: ["bicycle", "guitar", "camera", "umbrella", "backpack", "glasses", "rocket", "robot"],
    hard: ["telescope", "compass", "helicopter", "microphone", "headphones", "skateboard"]
  },
  nature: {
    easy: ["sun", "moon", "tree", "star", "rain", "cloud", "fire", "leaf", "wave", "snow"],
    medium: ["rainbow", "volcano", "mountain", "cactus", "flower", "island", "tornado", "ocean"],
    hard: ["waterfall", "lightning", "aurora", "glacier", "constellation", "canyon"]
  },
  fun: {
    easy: ["crown", "ghost", "king", "smile", "dice", "kite", "gift", "drum", "wand", "flag"],
    medium: ["pirate", "wizard", "dragon", "castle", "trophy", "balloon", "treasure", "ninja"],
    hard: ["astronaut", "spaceship", "rollercoaster", "fireworks", "superhero", "magician"]
  }
};

export function pickScribbleChoices(
  category: ScribbleCategory,
  difficulty: ScribbleDifficulty,
  usedWords: string[],
  count = 3
): string[] {
  const categories =
    category === "all"
      ? (Object.keys(WORDS) as Exclude<ScribbleCategory, "all">[])
      : [category];

  let pool: string[] = [];
  for (const cat of categories) {
    pool = pool.concat(WORDS[cat][difficulty]);
  }

  const unused = pool.filter((w) => !usedWords.includes(w));
  const finalPool = unused.length >= count ? unused : pool;
  return cryptoShuffle(finalPool).slice(0, count);
}
