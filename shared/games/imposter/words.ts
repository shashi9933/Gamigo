import type { ImposterCategory, ImposterDifficulty } from "./types";

export interface ImposterWordEntry {
  word: string;
  category: Exclude<ImposterCategory, "all">;
  difficulty: ImposterDifficulty;
  clues: string[];
}

export const IMPOSTER_CATEGORY_LABELS: Record<Exclude<ImposterCategory, "all">, string> = {
  food: "Food",
  movies: "Movies",
  sports: "Sports",
  places: "Places",
  celebrities: "Celebrities",
  animals: "Animals"
};

export const IMPOSTER_WORD_BANK: ImposterWordEntry[] = [
  // FOOD
  { word: "PIZZA", category: "food", difficulty: "easy", clues: ["Cheese", "Italian", "Crust", "Oven", "Slice", "Topping"] },
  { word: "SUSHI", category: "food", difficulty: "easy", clues: ["Rice", "Seaweed", "Chopsticks", "Roll", "Fresh", "Wasabi"] },
  { word: "BURGER", category: "food", difficulty: "easy", clues: ["Bun", "Grill", "Patty", "Fries", "Diner", "Stacked"] },
  { word: "PANCAKES", category: "food", difficulty: "easy", clues: ["Syrup", "Breakfast", "Stack", "Butter", "Griddle", "Fluffy"] },
  { word: "TACOS", category: "food", difficulty: "easy", clues: ["Shell", "Salsa", "Tuesday", "Folded", "Lime", "Street"] },
  { word: "GELATO", category: "food", difficulty: "medium", clues: ["Scoop", "Italian", "Chilled", "Creamy", "Cone", "Sweet"] },
  { word: "CROISSANT", category: "food", difficulty: "medium", clues: ["Flaky", "Bakery", "Crescent", "French", "Butter", "Morning"] },
  { word: "TIRAMISU", category: "food", difficulty: "hard", clues: ["Espresso", "Layered", "Dusting", "Italian", "Dessert", "Cream"] },
  { word: "RAMEN", category: "food", difficulty: "medium", clues: ["Broth", "Noodles", "Bowl", "Slurp", "Egg", "Steaming"] },
  { word: "FONDUE", category: "food", difficulty: "hard", clues: ["Pot", "Dipping", "Melted", "Alpine", "Skewers", "Shared"] },

  // MOVIES
  { word: "TITANIC", category: "movies", difficulty: "easy", clues: ["Ship", "Iceberg", "Romance", "Ocean", "1997", "Violin"] },
  { word: "AVATAR", category: "movies", difficulty: "easy", clues: ["Blue", "Pandora", "Sci-Fi", "3D", "Forest", "Cameron"] },
  { word: "FROZEN", category: "movies", difficulty: "easy", clues: ["Snowman", "Ice", "Sisters", "Kingdom", "Song", "Castle"] },
  { word: "INCEPTION", category: "movies", difficulty: "medium", clues: ["Dream", "Spinning", "Layers", "Heist", "Nolan", "Totem"] },
  { word: "JOKER", category: "movies", difficulty: "easy", clues: ["Gotham", "Clown", "Stairs", "Smile", "Drama", "Makeup"] },
  { word: "GLADIATOR", category: "movies", difficulty: "medium", clues: ["Arena", "Rome", "Sword", "Emperor", "Crowd", "Sand"] },
  { word: "PARASITE", category: "movies", difficulty: "hard", clues: ["Basement", "Tutor", "Seoul", "Oscar", "Stairs", "Wealth"] },
  { word: "INTERSTELLAR", category: "movies", difficulty: "medium", clues: ["Wormhole", "Gravity", "Farm", "Watch", "Space", "Time"] },
  { word: "WHIPLASH", category: "movies", difficulty: "hard", clues: ["Drums", "Tempo", "Conservatory", "Jazz", "Solo", "Sweat"] },

  // SPORTS
  { word: "CRICKET", category: "sports", difficulty: "easy", clues: ["Wicket", "Bat", "Over", "Pitch", "Boundary", "Century"] },
  { word: "TENNIS", category: "sports", difficulty: "easy", clues: ["Racket", "Net", "Serve", "Wimbledon", "Ace", "Deuce"] },
  { word: "BASKETBALL", category: "sports", difficulty: "easy", clues: ["Hoop", "Dribble", "Court", "Three", "Dunk", "Buzzer"] },
  { word: "FENCING", category: "sports", difficulty: "medium", clues: ["Mask", "Lunge", "Foil", "Duel", "Touch", "Strip"] },
  { word: "ARCHERY", category: "sports", difficulty: "medium", clues: ["Bow", "Quiver", "Bullseye", "Target", "Steady", "Release"] },
  { word: "CURLING", category: "sports", difficulty: "hard", clues: ["Broom", "Ice", "Stone", "Sweep", "House", "Winter"] },
  { word: "MARATHON", category: "sports", difficulty: "easy", clues: ["Miles", "Runners", "Shoes", "Finish", "Endurance", "Bib"] },
  { word: "BADMINTON", category: "sports", difficulty: "medium", clues: ["Shuttle", "Net", "Smash", "Feather", "Court", "Rally"] },

  // PLACES
  { word: "AIRPORT", category: "places", difficulty: "easy", clues: ["Gate", "Luggage", "Boarding", "Runway", "Passport", "Lounge"] },
  { word: "HOSPITAL", category: "places", difficulty: "easy", clues: ["Scrubs", "Checkup", "Ambulance", "Ward", "Pulse", "Quiet"] },
  { word: "CASINO", category: "places", difficulty: "medium", clues: ["Chips", "Roulette", "Neon", "Dealer", "Jackpot", "Velvet"] },
  { word: "MUSEUM", category: "places", difficulty: "easy", clues: ["Gallery", "Exhibit", "Guide", "Ancient", "Frame", "Quiet"] },
  { word: "LIGHTHOUSE", category: "places", difficulty: "hard", clues: ["Beam", "Coast", "Cliffs", "Spiral", "Keeper", "Fog"] },
  { word: "SUBWAY", category: "places", difficulty: "medium", clues: ["Underground", "Ticket", "Platform", "Tunnel", "Rush", "Line"] },
  { word: "AQUARIUM", category: "places", difficulty: "medium", clues: ["Tank", "Glass", "Coral", "Sharks", "Blue", "Tunnel"] },
  { word: "LIBRARY", category: "places", difficulty: "easy", clues: ["Shelves", "Whisper", "Return", "Index", "Desk", "Reading"] },

  // CELEBRITIES
  { word: "MESSI", category: "celebrities", difficulty: "easy", clues: ["Ten", "Left", "World Cup", "Argentina", "Dribble", "Legend"] },
  { word: "BEYONCE", category: "celebrities", difficulty: "easy", clues: ["Stage", "Queen", "Grammy", "Vocals", "Tour", "Icon"] },
  { word: "EINSTEIN", category: "celebrities", difficulty: "easy", clues: ["Hair", "Physics", "Relativity", "Chalkboard", "Nobel", "Genius"] },
  { word: "SHAKESPEARE", category: "celebrities", difficulty: "medium", clues: ["Globe", "Playwright", "Quill", "Sonnet", "Tragedy", "Stage"] },
  { word: "CLEOPATRA", category: "celebrities", difficulty: "medium", clues: ["Nile", "Crown", "Ancient", "Pharaoh", "Palace", "Royal"] },
  { word: "TESLA", category: "celebrities", difficulty: "hard", clues: ["Coil", "Alternating", "Inventor", "Sparks", "Patent", "Genius"] },
  { word: "CHAPLIN", category: "celebrities", difficulty: "hard", clues: ["Silent", "Cane", "Hat", "Comedy", "Mustache", "Black-and-White"] },

  // ANIMALS
  { word: "PENGUIN", category: "animals", difficulty: "easy", clues: ["Tuxedo", "Waddle", "Ice", "Flightless", "Colony", "Slide"] },
  { word: "OCTOPUS", category: "animals", difficulty: "easy", clues: ["Eight", "Ink", "Clever", "Ocean", "Suction", "Camouflage"] },
  { word: "CHAMELEON", category: "animals", difficulty: "medium", clues: ["Color", "Tongue", "Branch", "Eyes", "Blend", "Reptile"] },
  { word: "FLAMINGO", category: "animals", difficulty: "easy", clues: ["Pink", "One Leg", "Lagoon", "Feathers", "Tall", "Flock"] },
  { word: "PLATYPUS", category: "animals", difficulty: "hard", clues: ["Bill", "River", "Eggs", "Australia", "Rare", "Beaver"] },
  { word: "DOLPHIN", category: "animals", difficulty: "easy", clues: ["Pod", "Leap", "Clicks", "Smart", "Fin", "Waves"] },
  { word: "PORCUPINE", category: "animals", difficulty: "medium", clues: ["Quills", "Sharp", "Forest", "Slow", "Defense", "Spines"] }
];

export interface ImposterQuestionPair {
  category: Exclude<ImposterCategory, "all">;
  crewQuestion: string;
  imposterQuestion: string;
}

export const IMPOSTER_QUESTION_BANK: ImposterQuestionPair[] = [
  {
    category: "food",
    crewQuestion: "What food could you happily eat three times a week?",
    imposterQuestion: "What food do you only eat on special holidays?"
  },
  {
    category: "places",
    crewQuestion: "Which place would you visit for a relaxing weekend?",
    imposterQuestion: "Which place makes you feel the most stressed in a crowd?"
  },
  {
    category: "movies",
    crewQuestion: "Name a movie character you would want on your team.",
    imposterQuestion: "Name a movie villain who actually had a good point."
  },
  {
    category: "animals",
    crewQuestion: "Which animal would make the funniest roommate?",
    imposterQuestion: "Which animal would be terrifying to meet in the wild?"
  },
  {
    category: "sports",
    crewQuestion: "What sport is the most exciting to watch live?",
    imposterQuestion: "What sport looks way harder than people think?"
  },
  {
    category: "celebrities",
    crewQuestion: "Which famous person would you invite to dinner?",
    imposterQuestion: "Which famous person would make a great game show host?"
  }
];

export interface ImposterImageCard {
  id: string;
  word: string;
  category: Exclude<ImposterCategory, "all">;
  imageUrl: string;
  clues: string[];
}

export const IMPOSTER_IMAGE_BANK: ImposterImageCard[] = [
  {
    id: "img_pizza",
    word: "PIZZA",
    category: "food",
    imageUrl: "/assets/deduction/img-pizza.svg",
    clues: ["Melted", "Pepperoni", "Slice", "Table", "Italian", "Crust"]
  },
  {
    id: "img_beach",
    word: "BEACH",
    category: "places",
    imageUrl: "/assets/deduction/img-beach.svg",
    clues: ["Waves", "Palm", "Sunset", "Umbrella", "Sand", "Summer"]
  },
  {
    id: "img_space",
    word: "ROCKET",
    category: "places",
    imageUrl: "/assets/deduction/img-space.svg",
    clues: ["Orbit", "Planets", "Blast", "Stars", "Thrust", "Galaxy"]
  },
  {
    id: "img_cinema",
    word: "CINEMA",
    category: "movies",
    imageUrl: "/assets/deduction/img-cinema.jpg",
    clues: ["Popcorn", "Screen", "Velvet", "Tickets", "Dark", "Showtime"]
  }
];

export const IMPOSTER_BOT_BLUFF_CLUES = [
  "Classic",
  "Iconic",
  "Unforgettable",
  "Favorite",
  "Famous",
  "Everyday",
  "Distinct",
  "Bold",
  "Popular",
  "Special"
];
