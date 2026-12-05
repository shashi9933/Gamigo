import { cryptoShuffle } from "../../random";
import type { ScribbleCategory, ScribbleDifficulty } from "./types";

const WORDS: Record<
  Exclude<ScribbleCategory, "all">,
  Record<ScribbleDifficulty, string[]>
> = {
  animals: {
    easy: [
      "cat", "dog", "fish", "bird", "frog", "duck", "lion", "bear", "cow", "owl",
      "bee", "pig", "fox", "bat", "ant", "crab", "deer", "seal", "swan", "goat"
    ],
    medium: [
      "penguin", "dolphin", "giraffe", "octopus", "kangaroo", "turtle", "panda", "rabbit",
      "shark", "monkey", "elephant", "peacock", "koala", "lobster", "parrot", "zebra"
    ],
    hard: [
      "chameleon", "platypus", "flamingo", "hedgehog", "jellyfish", "porcupine",
      "narwhal", "armadillo", "seahorse", "scorpions", "dragonfly", "pelican"
    ]
  },
  food: {
    easy: [
      "pizza", "cake", "apple", "bread", "egg", "taco", "grape", "corn", "ice cream", "donut",
      "pie", "pear", "cheese", "cookie", "soup", "candy", "lemon", "fries", "mango", "toast"
    ],
    medium: [
      "burger", "pancake", "sushi", "popcorn", "avocado", "noodles", "banana", "hotdog",
      "cupcake", "pretzel", "carrot", "cherry", "sandwich", "muffin", "waffle", "tomato"
    ],
    hard: [
      "croissant", "pineapple", "spaghetti", "watermelon", "milkshake", "cheesecake",
      "burrito", "lobster", "coconut", "strawberry", "lasagna", "tiramisu"
    ]
  },
  objects: {
    easy: [
      "car", "book", "hat", "key", "cup", "bed", "lamp", "clock", "shoe", "ball",
      "chair", "ring", "boat", "door", "bell", "kite", "sock", "fork", "spoon", "bag"
    ],
    medium: [
      "bicycle", "guitar", "camera", "umbrella", "backpack", "glasses", "rocket", "robot",
      "ladder", "candle", "hammer", "mirror", "compass", "pencil", "suitcase", "Anchor"
    ].map((w) => w.toLowerCase()),
    hard: [
      "telescope", "helicopter", "microphone", "headphones", "skateboard", "magnifying glass",
      "typewriter", "hourglass", "chandelier", "parachute", "submarine", "calculator"
    ]
  },
  nature: {
    easy: [
      "sun", "moon", "tree", "star", "rain", "cloud", "fire", "leaf", "wave", "snow",
      "rock", "hill", "seed", "rose", "lake", "wind", "mud", "nest", "sand", "cave"
    ],
    medium: [
      "rainbow", "volcano", "mountain", "cactus", "flower", "island", "tornado", "ocean",
      "desert", "forest", "iceberg", "meteor", "eclipse", "jungle", "canyon", "geyser"
    ],
    hard: [
      "waterfall", "lightning", "aurora", "glacier", "constellation", "coral reef",
      "sandstorm", "whirlpool", "avalanche", "mushroom", "sunflower", "palm tree"
    ]
  },
  fun: {
    easy: [
      "crown", "ghost", "king", "smile", "dice", "gift", "drum", "wand", "flag", "mask",
      "sword", "coin", "tent", "map", "cape", "lock", "gem", "hat", "star", "bell"
    ],
    medium: [
      "pirate", "wizard", "dragon", "castle", "trophy", "balloon", "treasure", "ninja",
      "unicorn", "vampire", "knight", "clown", "snowman", "mermaid", "genie", "zombie"
    ],
    hard: [
      "astronaut", "spaceship", "rollercoaster", "fireworks", "superhero", "magician",
      "carousel", "treasure map", "time machine", "haunted house", "scarecrow", "pinata"
    ]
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
  pool = Array.from(new Set(pool));

  const usedSet = new Set(usedWords.map((w) => w.toLowerCase()));
  const unused = pool.filter((w) => !usedSet.has(w.toLowerCase()));
  if (unused.length >= count) {
    return cryptoShuffle(unused).slice(0, count);
  }
  // If pool is nearly exhausted, prefer unused first and fill remaining from least-recent
  const recentSet = new Set(usedWords.slice(-8).map((w) => w.toLowerCase()));
  const fallback = pool.filter((w) => !unused.includes(w) && !recentSet.has(w.toLowerCase()));
  const combined = [...cryptoShuffle(unused), ...cryptoShuffle(fallback)];
  const finalPool = combined.length >= count ? combined : cryptoShuffle(pool);
  return finalPool.slice(0, count);
}
