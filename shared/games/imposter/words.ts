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
  // FOOD (22)
  { word: "PIZZA", category: "food", difficulty: "easy", clues: ["Cheese", "Italian", "Crust", "Oven", "Slice", "Topping"] },
  { word: "SUSHI", category: "food", difficulty: "easy", clues: ["Rice", "Seaweed", "Chopsticks", "Roll", "Fresh", "Wasabi"] },
  { word: "BURGER", category: "food", difficulty: "easy", clues: ["Bun", "Grill", "Patty", "Fries", "Diner", "Stacked"] },
  { word: "PANCAKES", category: "food", difficulty: "easy", clues: ["Syrup", "Breakfast", "Stack", "Butter", "Griddle", "Fluffy"] },
  { word: "TACOS", category: "food", difficulty: "easy", clues: ["Shell", "Salsa", "Tuesday", "Folded", "Lime", "Street"] },
  { word: "BIRYANI", category: "food", difficulty: "easy", clues: ["Saffron", "Spices", "Basmati", "Feast", "Steamed", "Raita"] },
  { word: "DONUT", category: "food", difficulty: "easy", clues: ["Glazed", "Ring", "Sprinkles", "Bakery", "Sweet", "Morning"] },
  { word: "POPCORN", category: "food", difficulty: "easy", clues: ["Cinema", "Buttered", "Crunchy", "Bucket", "Kernels", "Salty"] },
  { word: "GELATO", category: "food", difficulty: "medium", clues: ["Scoop", "Italian", "Chilled", "Creamy", "Cone", "Sweet"] },
  { word: "CROISSANT", category: "food", difficulty: "medium", clues: ["Flaky", "Bakery", "Crescent", "French", "Butter", "Morning"] },
  { word: "RAMEN", category: "food", difficulty: "medium", clues: ["Broth", "Noodles", "Bowl", "Slurp", "Egg", "Steaming"] },
  { word: "LASAGNA", category: "food", difficulty: "medium", clues: ["Layers", "Pasta", "Baked", "Ricotta", "Sauce", "Square"] },
  { word: "WAFFLES", category: "food", difficulty: "medium", clues: ["Grid", "Crispy", "Syrup", "Golden", "Brunch", "Pockets"] },
  { word: "SAMOSA", category: "food", difficulty: "medium", clues: ["Triangle", "Crispy", "Chutney", "Potato", "Spiced", "Tea"] },
  { word: "AVOCADO", category: "food", difficulty: "medium", clues: ["Green", "Toast", "Pit", "Guacamole", "Creamy", "Brunch"] },
  { word: "TIRAMISU", category: "food", difficulty: "hard", clues: ["Espresso", "Layered", "Dusting", "Italian", "Dessert", "Cream"] },
  { word: "FONDUE", category: "food", difficulty: "hard", clues: ["Pot", "Dipping", "Melted", "Alpine", "Skewers", "Shared"] },
  { word: "RISOTTO", category: "food", difficulty: "hard", clues: ["Stirring", "Creamy", "Arborio", "Broth", "Mushroom", "Slow"] },
  { word: "PAELLA", category: "food", difficulty: "hard", clues: ["Saffron", "Spanish", "Wide Pan", "Seafood", "Coastal", "Rice"] },
  { word: "MACARON", category: "food", difficulty: "hard", clues: ["Pastel", "Almond", "Meringue", "Paris", "Delicate", "Box"] },

  // MOVIES (20)
  { word: "TITANIC", category: "movies", difficulty: "easy", clues: ["Ship", "Iceberg", "Romance", "Ocean", "1997", "Violin"] },
  { word: "AVATAR", category: "movies", difficulty: "easy", clues: ["Blue", "Pandora", "Sci-Fi", "3D", "Forest", "Cameron"] },
  { word: "FROZEN", category: "movies", difficulty: "easy", clues: ["Snowman", "Ice", "Sisters", "Kingdom", "Song", "Castle"] },
  { word: "JOKER", category: "movies", difficulty: "easy", clues: ["Gotham", "Clown", "Stairs", "Smile", "Drama", "Makeup"] },
  { word: "AVENGERS", category: "movies", difficulty: "easy", clues: ["Team", "Snap", "Tower", "Capes", "Hammer", "Assemble"] },
  { word: "SHREK", category: "movies", difficulty: "easy", clues: ["Swamp", "Green", "Donkey", "Fairy Tale", "Onions", "Castle"] },
  { word: "LION KING", category: "movies", difficulty: "easy", clues: ["Savanna", "Cub", "Pride", "Circle", "Sunrise", "Roar"] },
  { word: "TOY STORY", category: "movies", difficulty: "easy", clues: ["Cowboy", "Astronaut", "Bedroom", "Animated", "Claw", "Friend"] },
  { word: "INCEPTION", category: "movies", difficulty: "medium", clues: ["Dream", "Spinning", "Layers", "Heist", "Nolan", "Totem"] },
  { word: "GLADIATOR", category: "movies", difficulty: "medium", clues: ["Arena", "Rome", "Sword", "Emperor", "Crowd", "Sand"] },
  { word: "INTERSTELLAR", category: "movies", difficulty: "medium", clues: ["Wormhole", "Gravity", "Farm", "Watch", "Space", "Time"] },
  { word: "JURASSIC", category: "movies", difficulty: "medium", clues: ["Island", "Amber", "Fossils", "Roar", "Jeep", "Fence"] },
  { word: "MATRIX", category: "movies", difficulty: "medium", clues: ["Simulation", "Green Code", "Trench", "Pill", "Sunglasses", "Dodge"] },
  { word: "COCO", category: "movies", difficulty: "medium", clues: ["Guitar", "Petals", "Ancestors", "Remember", "Festival", "Music"] },
  { word: "PARASITE", category: "movies", difficulty: "hard", clues: ["Basement", "Tutor", "Seoul", "Oscar", "Stairs", "Wealth"] },
  { word: "WHIPLASH", category: "movies", difficulty: "hard", clues: ["Drums", "Tempo", "Conservatory", "Jazz", "Solo", "Sweat"] },
  { word: "MEMENTO", category: "movies", difficulty: "hard", clues: ["Polaroid", "Memory", "Backwards", "Clues", "Notes", "Mystery"] },
  { word: "PRESTIGE", category: "movies", difficulty: "hard", clues: ["Rivals", "Illusion", "Stage", "Top Hat", "Secrets", "Twist"] },
  { word: "DUNE", category: "movies", difficulty: "hard", clues: ["Spice", "Desert", "Worms", "Suit", "Dynasty", "Visions"] },
  { word: "UP", category: "movies", difficulty: "easy", clues: ["Balloons", "House", "Wilderness", "Scout", "Adventure", "Porch"] },

  // SPORTS (20)
  { word: "CRICKET", category: "sports", difficulty: "easy", clues: ["Wicket", "Bat", "Over", "Pitch", "Boundary", "Century"] },
  { word: "TENNIS", category: "sports", difficulty: "easy", clues: ["Racket", "Net", "Serve", "Wimbledon", "Ace", "Deuce"] },
  { word: "BASKETBALL", category: "sports", difficulty: "easy", clues: ["Hoop", "Dribble", "Court", "Three", "Dunk", "Buzzer"] },
  { word: "MARATHON", category: "sports", difficulty: "easy", clues: ["Miles", "Runners", "Shoes", "Finish", "Endurance", "Bib"] },
  { word: "FOOTBALL", category: "sports", difficulty: "easy", clues: ["Goalpost", "Stadium", "Penalty", "Jersey", "Whistle", "Striker"] },
  { word: "SWIMMING", category: "sports", difficulty: "easy", clues: ["Goggles", "Lanes", "Lap", "Pool", "Relay", "Freestyle"] },
  { word: "BOXING", category: "sports", difficulty: "easy", clues: ["Gloves", "Ring", "Bell", "Round", "Corner", "Hook"] },
  { word: "CYCLING", category: "sports", difficulty: "easy", clues: ["Helmet", "Pedals", "Peloton", "Gear", "Sprint", "Route"] },
  { word: "FENCING", category: "sports", difficulty: "medium", clues: ["Mask", "Lunge", "Foil", "Duel", "Touch", "Strip"] },
  { word: "ARCHERY", category: "sports", difficulty: "medium", clues: ["Bow", "Quiver", "Bullseye", "Target", "Steady", "Release"] },
  { word: "BADMINTON", category: "sports", difficulty: "medium", clues: ["Shuttle", "Net", "Smash", "Feather", "Court", "Rally"] },
  { word: "VOLLEYBALL", category: "sports", difficulty: "medium", clues: ["Spike", "Sand", "Set", "Block", "Rotation", "Dive"] },
  { word: "GOLF", category: "sports", difficulty: "medium", clues: ["Caddy", "Tee", "Bunker", "Green", "Club", "Par"] },
  { word: "SURFING", category: "sports", difficulty: "medium", clues: ["Wave", "Wax", "Barrel", "Board", "Balance", "Tide"] },
  { word: "BASEBALL", category: "sports", difficulty: "medium", clues: ["Diamond", "Inning", "Pitcher", "Glove", "Home Run", "Bases"] },
  { word: "CURLING", category: "sports", difficulty: "hard", clues: ["Broom", "Ice", "Stone", "Sweep", "House", "Winter"] },
  { word: "TRIATHLON", category: "sports", difficulty: "hard", clues: ["Three", "Transition", "Endurance", "Swim", "Bike", "Run"] },
  { word: "POLO", category: "sports", difficulty: "hard", clues: ["Horse", "Mallet", "Chukker", "Field", "Saddle", "Turf"] },
  { word: "KAYAKING", category: "sports", difficulty: "hard", clues: ["Paddle", "Rapids", "Vest", "River", "Helm", "Current"] },
  { word: "SQUASH", category: "sports", difficulty: "hard", clues: ["Glass Wall", "Nick", "Racket", "Indoor", "Corner", "Fast"] },

  // PLACES (20)
  { word: "AIRPORT", category: "places", difficulty: "easy", clues: ["Gate", "Luggage", "Boarding", "Runway", "Passport", "Lounge"] },
  { word: "HOSPITAL", category: "places", difficulty: "easy", clues: ["Scrubs", "Checkup", "Ambulance", "Ward", "Pulse", "Quiet"] },
  { word: "MUSEUM", category: "places", difficulty: "easy", clues: ["Gallery", "Exhibit", "Guide", "Ancient", "Frame", "Quiet"] },
  { word: "LIBRARY", category: "places", difficulty: "easy", clues: ["Shelves", "Whisper", "Return", "Index", "Desk", "Reading"] },
  { word: "BEACH", category: "places", difficulty: "easy", clues: ["Umbrella", "Waves", "Sand", "Sunscreen", "Tide", "Shells"] },
  { word: "BAKERY", category: "places", difficulty: "easy", clues: ["Warm", "Oven", "Flour", "Display", "Morning", "Sweet"] },
  { word: "STADIUM", category: "places", difficulty: "easy", clues: ["Floodlights", "Chants", "Seats", "Scoreboard", "Field", "Row"] },
  { word: "ZOO", category: "places", difficulty: "easy", clues: ["Enclosures", "Map", "Keeper", "Habitats", "Tickets", "Paths"] },
  { word: "CASINO", category: "places", difficulty: "medium", clues: ["Chips", "Roulette", "Neon", "Dealer", "Jackpot", "Velvet"] },
  { word: "SUBWAY", category: "places", difficulty: "medium", clues: ["Underground", "Ticket", "Platform", "Tunnel", "Rush", "Line"] },
  { word: "AQUARIUM", category: "places", difficulty: "medium", clues: ["Tank", "Glass", "Coral", "Sharks", "Blue", "Tunnel"] },
  { word: "CARNIVAL", category: "places", difficulty: "medium", clues: ["Ferris", "Booths", "Prizes", "Lights", "Music", "Cotton"] },
  { word: "CAMPGROUND", category: "places", difficulty: "medium", clues: ["Tents", "Lantern", "Pine", "Firepit", "Trails", "Stars"] },
  { word: "BOWLING ALLEY", category: "places", difficulty: "medium", clues: ["Lanes", "Rental", "Strike", "Arcade", "Shoes", "Neon"] },
  { word: "LIGHTHOUSE", category: "places", difficulty: "hard", clues: ["Beam", "Coast", "Cliffs", "Spiral", "Keeper", "Fog"] },
  { word: "OBSERVATORY", category: "places", difficulty: "hard", clues: ["Dome", "Night", "Lens", "Hilltop", "Stars", "Quiet"] },
  { word: "GREENHOUSE", category: "places", difficulty: "hard", clues: ["Humid", "Glass", "Soil", "Vines", "Misting", "Rows"] },
  { word: "SUBMARINE", category: "places", difficulty: "hard", clues: ["Depth", "Hatch", "Sonar", "Steel", "Crew", "Silent"] },
  { word: "VINEYARD", category: "places", difficulty: "hard", clues: ["Rows", "Autumn", "Hillside", "Barrels", "Harvest", "Tasting"] },
  { word: "MONASTERY", category: "places", difficulty: "hard", clues: ["Courtyard", "Bells", "Stone", "Mountain", "Silence", "Cloister"] },

  // CELEBRITIES (18)
  { word: "MESSI", category: "celebrities", difficulty: "easy", clues: ["Ten", "Left", "World Cup", "Argentina", "Dribble", "Legend"] },
  { word: "BEYONCE", category: "celebrities", difficulty: "easy", clues: ["Stage", "Queen", "Grammy", "Vocals", "Tour", "Icon"] },
  { word: "EINSTEIN", category: "celebrities", difficulty: "easy", clues: ["Hair", "Physics", "Relativity", "Chalkboard", "Nobel", "Genius"] },
  { word: "RONALDO", category: "celebrities", difficulty: "easy", clues: ["Seven", "Portugal", "Leap", "Header", "Striker", "Trophy"] },
  { word: "TAYLOR SWIFT", category: "celebrities", difficulty: "easy", clues: ["Eras", "Guitar", "Bracelets", "Lyrics", "Tour", "Pop"] },
  { word: "SPIDERMAN", category: "celebrities", difficulty: "easy", clues: ["Mask", "Queens", "Rooftops", "Photographer", "Suit", "Swing"] },
  { word: "SHAKESPEARE", category: "celebrities", difficulty: "medium", clues: ["Globe", "Playwright", "Quill", "Sonnet", "Tragedy", "Stage"] },
  { word: "CLEOPATRA", category: "celebrities", difficulty: "medium", clues: ["Nile", "Crown", "Ancient", "Pharaoh", "Palace", "Royal"] },
  { word: "MICHAEL JORDAN", category: "celebrities", difficulty: "medium", clues: ["23", "Chicago", "Rings", "Sneakers", "Air", "Bulls"] },
  { word: "MOZART", category: "celebrities", difficulty: "medium", clues: ["Vienna", "Piano", "Prodigy", "Symphony", "Wig", "Notes"] },
  { word: "BRUCE LEE", category: "celebrities", difficulty: "medium", clues: ["Yellow Suit", "Speed", "Dojo", "Cinema", "Focus", "Dragon"] },
  { word: "DARWIN", category: "celebrities", difficulty: "medium", clues: ["Voyage", "Islands", "Notebook", "Species", "Beagle", "Theory"] },
  { word: "TESLA", category: "celebrities", difficulty: "hard", clues: ["Coil", "Alternating", "Inventor", "Sparks", "Patent", "Genius"] },
  { word: "CHAPLIN", category: "celebrities", difficulty: "hard", clues: ["Silent", "Cane", "Hat", "Comedy", "Mustache", "Classic"] },
  { word: "DA VINCI", category: "celebrities", difficulty: "hard", clues: ["Sketchbook", "Studio", "Florence", "Wings", "Canvas", "Mirror"] },
  { word: "MARIE CURIE", category: "celebrities", difficulty: "hard", clues: ["Paris", "Two Nobels", "Glow", "Notebook", "Lab", "Pioneer"] },
  { word: "HOUDINI", category: "celebrities", difficulty: "hard", clues: ["Handcuffs", "Locks", "Stage", "Trunk", "Escape", "Mystery"] },
  { word: "FRIDA KAHLO", category: "celebrities", difficulty: "hard", clues: ["Flowers", "Mexico", "Mirror", "Palette", "Bold", "Portrait"] },

  // ANIMALS (20)
  { word: "PENGUIN", category: "animals", difficulty: "easy", clues: ["Tuxedo", "Waddle", "Ice", "Flightless", "Colony", "Slide"] },
  { word: "OCTOPUS", category: "animals", difficulty: "easy", clues: ["Eight", "Ink", "Clever", "Ocean", "Suction", "Camouflage"] },
  { word: "FLAMINGO", category: "animals", difficulty: "easy", clues: ["Pink", "One Leg", "Lagoon", "Feathers", "Tall", "Flock"] },
  { word: "DOLPHIN", category: "animals", difficulty: "easy", clues: ["Pod", "Leap", "Clicks", "Smart", "Fin", "Waves"] },
  { word: "KANGAROO", category: "animals", difficulty: "easy", clues: ["Pouch", "Bounce", "Outback", "Tail", "Box", "Fast"] },
  { word: "GIRAFFE", category: "animals", difficulty: "easy", clues: ["Canopy", "Spots", "Savanna", "Leaves", "Height", "Gentle"] },
  { word: "ELEPHANT", category: "animals", difficulty: "easy", clues: ["Memory", "Herd", "Ears", "Tusks", "River", "Gray"] },
  { word: "CHEETAH", category: "animals", difficulty: "easy", clues: ["Sprint", "Spots", "Fastest", "Chase", "Plains", "Gold"] },
  { word: "CHAMELEON", category: "animals", difficulty: "medium", clues: ["Color", "Tongue", "Branch", "Eyes", "Blend", "Reptile"] },
  { word: "PORCUPINE", category: "animals", difficulty: "medium", clues: ["Quills", "Sharp", "Forest", "Slow", "Defense", "Spines"] },
  { word: "HEDGEHOG", category: "animals", difficulty: "medium", clues: ["Curl", "Tiny", "Garden", "Nocturnal", "Sniff", "Spikes"] },
  { word: "PEACOCK", category: "animals", difficulty: "medium", clues: ["Fan", "Emerald", "Courtyard", "Strut", "Display", "Blue"] },
  { word: "MEERKAT", category: "animals", difficulty: "medium", clues: ["Lookout", "Desert", "Burrow", "Standing", "Sentry", "Sun"] },
  { word: "KOALA", category: "animals", difficulty: "medium", clues: ["Nap", "Leaves", "Eucalyptus", "Tree", "Fuzzy", "Quiet"] },
  { word: "PLATYPUS", category: "animals", difficulty: "hard", clues: ["Bill", "River", "Eggs", "Australia", "Rare", "Beaver"] },
  { word: "NARWHAL", category: "animals", difficulty: "hard", clues: ["Arctic", "Spiral", "Pod", "Tusk", "Icy", "Legend"] },
  { word: "AXOLOTL", category: "animals", difficulty: "hard", clues: ["Lake", "Smile", "Regenerate", "Pink", "Underwater", "Rare"] },
  { word: "PANGOLIN", category: "animals", difficulty: "hard", clues: ["Scales", "Armor", "Night", "Roll", "Tongue", "Forest"] },
  { word: "ALBATROSS", category: "animals", difficulty: "hard", clues: ["Wingspan", "Glide", "Open Sea", "Wind", "Voyage", "Cliff"] },
  { word: "CAPYBARA", category: "animals", difficulty: "hard", clues: ["Chill", "Riverbank", "Hot Spring", "Social", "Giant", "South America"] }
];

export interface ImposterQuestionPair {
  category: Exclude<ImposterCategory, "all">;
  crewQuestion: string;
  imposterQuestion: string;
}

export const IMPOSTER_QUESTION_BANK: ImposterQuestionPair[] = [
  { category: "food", crewQuestion: "What food could you happily eat three times a week?", imposterQuestion: "What food do you only eat on special holidays?" },
  { category: "food", crewQuestion: "Which snack disappears fastest at a house party?", imposterQuestion: "Which snack is usually left untouched at the end of a party?" },
  { category: "food", crewQuestion: "What breakfast makes a Sunday morning feel amazing?", imposterQuestion: "What food would feel strange to eat before 9 AM?" },
  { category: "food", crewQuestion: "Which dessert is worth ordering even when you're full?", imposterQuestion: "Which dessert tastes better homemade than at a restaurant?" },
  { category: "places", crewQuestion: "Which place would you visit for a relaxing weekend?", imposterQuestion: "Which place makes you feel the most stressed in a crowd?" },
  { category: "places", crewQuestion: "Where would you take an out-of-town friend on day one?", imposterQuestion: "Where do tourists go that locals almost always avoid?" },
  { category: "places", crewQuestion: "Which room or spot is the hardest to stay quiet in?", imposterQuestion: "Which place feels eerie when nobody else is around?" },
  { category: "places", crewQuestion: "Where did you spend the longest time waiting in line?", imposterQuestion: "Which place smells immediately recognizable when you walk in?" },
  { category: "movies", crewQuestion: "Name a movie character you would want on your team.", imposterQuestion: "Name a movie villain who actually had a good point." },
  { category: "movies", crewQuestion: "Which movie could you rewatch ten times without getting bored?", imposterQuestion: "Which movie had an ending that genuinely shocked you?" },
  { category: "movies", crewQuestion: "Which animated film hits even harder as an adult?", imposterQuestion: "Which comedy makes everyone laugh out loud in a crowded theater?" },
  { category: "movies", crewQuestion: "Name a fictional world you would actually want to live in.", imposterQuestion: "Name a movie soundtrack you instantly recognize from the first 3 notes." },
  { category: "animals", crewQuestion: "Which animal would make the funniest roommate?", imposterQuestion: "Which animal would be terrifying to meet in the wild?" },
  { category: "animals", crewQuestion: "Which animal has the coolest natural superpower?", imposterQuestion: "Which tiny creature is surprisingly brave for its size?" },
  { category: "animals", crewQuestion: "If you could understand one animal species for a day, which one?", imposterQuestion: "Which animal looks completely calm even when surrounded by chaos?" },
  { category: "sports", crewQuestion: "What sport is the most exciting to watch live?", imposterQuestion: "What sport looks way harder than people think?" },
  { category: "sports", crewQuestion: "Which backyard or street game gets way too competitive?", imposterQuestion: "Which Olympic event takes the calmest nerves?" },
  { category: "sports", crewQuestion: "What game needs the best teamwork to win?", imposterQuestion: "What sport relies completely on split-second reflexes?" },
  { category: "celebrities", crewQuestion: "Which famous person would you invite to dinner?", imposterQuestion: "Which famous person would make a great game show host?" },
  { category: "celebrities", crewQuestion: "Which musician throws the most unforgettable live concert?", imposterQuestion: "Which athlete became bigger than their entire sport?" },
  { category: "celebrities", crewQuestion: "Whose autograph or selfie would you frame on your desk?", imposterQuestion: "Which historical figure had the wildest life story?" }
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
