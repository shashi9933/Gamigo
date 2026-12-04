import type { SpyfallLocationPack } from "./types";

export interface SpyfallLocationDef {
  id: string;
  name: string;
  pack: Exclude<SpyfallLocationPack, "all">;
  emoji: string;
  accentHex: string;
  roles: string[];
  botAnswers: string[];
}

export const SPYFALL_LOCATIONS: SpyfallLocationDef[] = [
  {
    id: "airport",
    name: "Airport",
    pack: "travel",
    emoji: "✈️",
    accentHex: "#38BDF8",
    roles: ["Pilot", "Flight Attendant", "Security Officer", "Tourist", "Customs Agent", "Mechanic", "Duty-Free Clerk", "Baggage Handler"],
    botAnswers: ["Lots of waiting around with bags.", "People keep checking big glowing screens.", "Security checks take forever here.", "You definitely need a pass to get through."]
  },
  {
    id: "hotel",
    name: "Hotel",
    pack: "travel",
    emoji: "🏨",
    accentHex: "#F59E0B",
    roles: ["Concierge", "Bellhop", "Housekeeper", "VIP Guest", "Receptionist", "Chef", "Valet", "Inspector"],
    botAnswers: ["Most people stay for a few nights.", "Service and quiet hallways matter a lot.", "Keycards are everywhere.", "Breakfast rushes get busy around morning."]
  },
  {
    id: "cruise_ship",
    name: "Cruise Ship",
    pack: "travel",
    emoji: "🚢",
    accentHex: "#06B6D4",
    roles: ["Captain", "Bartender", "Entertainer", "Deckhand", "Vacationer", "Navigator", "Lifeguard", "Photographer"],
    botAnswers: ["You can feel a gentle sway under your feet.", "The view outside doesn't change much for hours.", "Everything you need is packed onto multiple decks.", "Sunscreen is very popular here."]
  },
  {
    id: "space_station",
    name: "Space Station",
    pack: "travel",
    emoji: "🛰️",
    accentHex: "#818CF8",
    roles: ["Commander", "Flight Engineer", "Scientist", "Doctor", "Botanist", "Pilot", "Technician", "Mission Specialist"],
    botAnswers: ["Gravity feels very unusual here.", "You definitely cannot step outside casually.", "Every supply delivery is scheduled months ahead.", "Everything is sealed and closely monitored."]
  },
  {
    id: "hospital",
    name: "Hospital",
    pack: "city",
    emoji: "🏥",
    accentHex: "#10B981",
    roles: ["Surgeon", "Nurse", "Patient", "Paramedic", "Pharmacist", "Anesthesiologist", "Lab Tech", "Visitor"],
    botAnswers: ["It runs 24/7 with bright hallways.", "People wear specific uniforms and badges.", "Silence and cleanliness are top priorities.", "Nobody usually wants to stay longer than needed."]
  },
  {
    id: "stadium",
    name: "Stadium",
    pack: "city",
    emoji: "🏟️",
    accentHex: "#F43F5E",
    roles: ["Referee", "Coach", "Commentator", "Mascot", "Ticket Usher", "Star Player", "Superfan", "Vendor"],
    botAnswers: ["It gets deafeningly loud when something big happens.", "Thousands of eyes look toward the middle.", "Snacks and merchandise cost a fortune.", "Chants echo everywhere."]
  },
  {
    id: "school",
    name: "School",
    pack: "city",
    emoji: "🏫",
    accentHex: "#A855F7",
    roles: ["Principal", "Teacher", "Student", "Librarian", "Coach", "Janitor", "Counselor", "Substitute"],
    botAnswers: ["Bells decide when everyone moves.", "People carry heavy bags and notebooks.", "Morning schedules are super strict.", "Noise drops quickly once someone walks in."]
  },
  {
    id: "restaurant",
    name: "Restaurant",
    pack: "city",
    emoji: "🍽️",
    accentHex: "#FB923C",
    roles: ["Head Chef", "Waiter", "Food Critic", "Host", "Dishwasher", "Sommelier", "Regular Diner", "Cashier"],
    botAnswers: ["Smells amazing near the back.", "Evenings are way busier than afternoons.", "People debate choices before ordering.", "Timing makes or breaks the experience."]
  },
  {
    id: "bank",
    name: "Bank",
    pack: "city",
    emoji: "🏦",
    accentHex: "#34D399",
    roles: ["Branch Manager", "Teller", "Armored Guard", "Auditor", "Loan Officer", "Customer", "Vault Tech", "Analyst"],
    botAnswers: ["Cameras cover every corner.", "People wait patiently in neat lines.", "Thick metal doors protect the back area.", "ID is required for most requests."]
  },
  {
    id: "cinema",
    name: "Cinema",
    pack: "city",
    emoji: "🎬",
    accentHex: "#EC4899",
    roles: ["Projectionist", "Usher", "Ticket Seller", "Film Buff", "Reviewer", "Concession Clerk", "Manager", "Date Guest"],
    botAnswers: ["The lights dim right before it starts.", "Whispering is strongly encouraged.", "You can smell butter from the lobby.", "Everyone faces the exact same direction."]
  },
  {
    id: "casino",
    name: "Casino",
    pack: "city",
    emoji: "🎰",
    accentHex: "#EAB308",
    roles: ["Dealer", "Pit Boss", "High Roller", "Security", "Bartender", "Server", "Card Counter", "Tourist"],
    botAnswers: ["There are no clocks on the walls.", "Neon lights and chimes never stop.", "Small colored tokens matter a lot here.", "People get excited or tense very fast."]
  },
  {
    id: "museum",
    name: "Museum",
    pack: "city",
    emoji: "🏛️",
    accentHex: "#CBD5E1",
    roles: ["Curator", "Tour Guide", "Security Guard", "Art Student", "Historian", "Restorer", "Photographer", "Visitor"],
    botAnswers: ["You look with your eyes, not your hands.", "Very old items sit behind glass.", "People walk slowly and read little plaques.", "Flash photography is usually banned."]
  },
  {
    id: "beach",
    name: "Beach",
    pack: "adventure",
    emoji: "🏖️",
    accentHex: "#22D3EE",
    roles: ["Lifeguard", "Surfer", "Sunbather", "Ice Cream Vendor", "Volleyball Player", "Photographer", "Diver", "Tourist"],
    botAnswers: ["Shoes come off pretty quickly here.", "Weather can change everyone's plans fast.", "Towels and umbrellas claim the best spots.", "Sand somehow gets into everything."]
  },
  {
    id: "secret_lab",
    name: "Secret Lab",
    pack: "adventure",
    emoji: "🧪",
    accentHex: "#C084FC",
    roles: ["Lead Researcher", "Bio-Engineer", "Security Chief", "Intern", "Hazmat Tech", "AI Programmer", "Inspector", "Subject"],
    botAnswers: ["Clearance badges are required at every door.", "Very few outsiders know what goes on inside.", "Protective gear is standard protocol.", "Experiments run behind reinforced glass."]
  },
  {
    id: "submarine",
    name: "Submarine",
    pack: "adventure",
    emoji: "🌊",
    accentHex: "#0EA5E9",
    roles: ["Captain", "Sonar Operator", "Torpedo Officer", "Cook", "Engineer", "Medic", "Radio Tech", "Navigator"],
    botAnswers: ["Space is super tight in every corridor.", "There are no windows to look outside.", "Everyone listens carefully to sonar pings.", "Fresh air is strictly recycled."]
  },
  {
    id: "movie_studio",
    name: "Movie Studio",
    pack: "adventure",
    emoji: "🎥",
    accentHex: "#F472B6",
    roles: ["Director", "Lead Actor", "Stunt Double", "Makeup Artist", "Boom Operator", "Camera Crew", "Producer", "Extra"],
    botAnswers: ["Someone shouts quiet before every take.", "Fake walls and props are everywhere.", "Costumes and bright spotlights fill the room.", "Things get repeated dozens of times."]
  }
];

export const SPYFALL_QUESTION_SUGGESTIONS = [
  "Is this place usually crowded?",
  "Do people work here every day?",
  "Would you visit this place at night?",
  "Do you need special permission or a ticket to enter?",
  "What are people usually wearing here?",
  "How noisy is it around you right now?",
  "Do you usually spend money here?",
  "How long do people normally stay here?",
  "Is food or drink common in this place?",
  "Would kids usually be here?"
];

export const SPYFALL_BOT_QUESTIONS = [
  "Is it usually busy around this time of day?",
  "Do most people here wear a uniform?",
  "Would you come here on a weekend trip?",
  "Do you need a badge or ticket to get inside?",
  "Is this indoors or outdoors mostly?",
  "Do people spend hours here or leave quickly?"
];

export const SPYFALL_BOT_SPY_ANSWERS = [
  "Depends on the day, honestly!",
  "Mostly regulars, though some visitors pass through.",
  "It can get busy when you least expect it.",
  "Only if you know what you're doing here.",
  "I prefer the quieter side of this place.",
  "Usually fairly active around peak hours."
];

export function getSpyfallLocationsForPack(pack: SpyfallLocationPack): SpyfallLocationDef[] {
  if (pack === "all") return SPYFALL_LOCATIONS;
  const filtered = SPYFALL_LOCATIONS.filter((loc) => loc.pack === pack);
  return filtered.length > 0 ? filtered : SPYFALL_LOCATIONS;
}
