import type { ImposterPublicState } from "./imposter/types";
import type { MafiaPublicState } from "./mafia/types";
import type { SpyfallPublicState } from "./spyfall/types";
import type { WerewolfPublicState } from "./werewolf/types";

export interface DeductionMvpBadge {
  title: string;
  emoji: string;
  bonusXp: number;
  bonusCoins: number;
}

export type DeductionPublicPayload =
  | { game: "imposter"; state: ImposterPublicState }
  | { game: "spyfall"; state: SpyfallPublicState }
  | { game: "werewolf"; state: WerewolfPublicState }
  | { game: "mafia"; state: MafiaPublicState };

export function computeDeductionBadges(
  payload: DeductionPublicPayload
): Record<string, DeductionMvpBadge> {
  const badges: Record<string, DeductionMvpBadge> = {};

  switch (payload.game) {
    case "imposter": {
      const s = payload.state;
      if (s.phase !== "finished") return badges;
      const guessedWin = Boolean(s.endReason?.toLowerCase().includes("guessed"));
      const votes = s.revealedVotes ?? {};

      for (const id of s.winnerIds) {
        if (s.knownImposterIds.includes(id)) {
          badges[id] = guessedWin
            ? { title: "Clutch Word Guess", emoji: "🎯", bonusXp: 35, bonusCoins: 35 }
            : { title: "Smooth Bluffer", emoji: "🎭", bonusXp: 30, bonusCoins: 30 };
        } else {
          const spottedImposter = s.knownImposterIds.includes(votes[id] ?? "");
          badges[id] = spottedImposter
            ? { title: "Master Detective", emoji: "🔎", bonusXp: 30, bonusCoins: 30 }
            : { title: "Sharp Crewmate", emoji: "🛡️", bonusXp: 15, bonusCoins: 15 };
        }
      }
      return badges;
    }

    case "spyfall": {
      const s = payload.state;
      if (s.phase !== "finished") return badges;
      const spyGuessed = Boolean(
        s.guessedLocationId && s.guessedLocationId === s.secretLocationId
      );

      for (const id of s.winnerIds) {
        if (s.knownSpyIds.includes(id)) {
          badges[id] = spyGuessed
            ? { title: "Location Mastermind", emoji: "📍", bonusXp: 35, bonusCoins: 35 }
            : { title: "Smooth Bluffer", emoji: "🕵️", bonusXp: 30, bonusCoins: 30 };
        } else if (s.accuserId === id) {
          badges[id] = {
            title: "Master Detective",
            emoji: "🔎",
            bonusXp: 30,
            bonusCoins: 30
          };
        } else {
          badges[id] = {
            title: "Sharp Agent",
            emoji: "🧭",
            bonusXp: 20,
            bonusCoins: 20
          };
        }
      }
      return badges;
    }

    case "werewolf": {
      const s = payload.state;
      if (s.phase !== "finished") return badges;
      const roles = s.revealedFinalRoles ?? {};
      const survivingWolves = s.aliveIds.filter(
        (id) => roles[id] === "werewolf" || roles[id] === "alpha_wolf"
      );

      for (const id of s.winnerIds) {
        const role = roles[id] ?? "villager";
        if (s.winningTeam === "lovers") {
          badges[id] = {
            title: "Fated Lovers",
            emoji: "💘",
            bonusXp: 35,
            bonusCoins: 35
          };
        } else if (role === "werewolf" || role === "alpha_wolf") {
          badges[id] =
            s.aliveIds.includes(id) && survivingWolves.length === 1
              ? {
                  title: "Last Wolf Standing",
                  emoji: "🐺",
                  bonusXp: 35,
                  bonusCoins: 35
                }
              : { title: "Smooth Bluffer", emoji: "🐺", bonusXp: 25, bonusCoins: 25 };
        } else if (role === "seer" || role === "witch") {
          badges[id] = {
            title: "Village Oracle",
            emoji: "🔮",
            bonusXp: 30,
            bonusCoins: 30
          };
        } else if (role === "doctor" || role === "bodyguard") {
          badges[id] = {
            title: "Guardian Angel",
            emoji: "🛡️",
            bonusXp: 25,
            bonusCoins: 25
          };
        } else if (s.aliveIds.includes(id)) {
          badges[id] = {
            title: "Master Detective",
            emoji: "🔎",
            bonusXp: 25,
            bonusCoins: 25
          };
        } else {
          badges[id] = {
            title: "Brave Villager",
            emoji: "🏡",
            bonusXp: 15,
            bonusCoins: 15
          };
        }
      }
      return badges;
    }

    case "mafia": {
      const s = payload.state;
      if (s.phase !== "finished") return badges;
      const roles = s.revealedFinalRoles ?? {};

      for (const id of s.winnerIds) {
        const role = roles[id] ?? "citizen";
        if (s.winningTeam === "jester" && role === "jester") {
          badges[id] = {
            title: "Smooth Bluffer",
            emoji: "🃏",
            bonusXp: 35,
            bonusCoins: 35
          };
        } else if (role === "mafia" || role === "don") {
          badges[id] =
            role === "don"
              ? { title: "Syndicate Boss", emoji: "🕶️", bonusXp: 30, bonusCoins: 30 }
              : { title: "Smooth Bluffer", emoji: "🕶️", bonusXp: 30, bonusCoins: 30 };
        } else if (role === "detective") {
          badges[id] = {
            title: "Master Detective",
            emoji: "🔎",
            bonusXp: 30,
            bonusCoins: 30
          };
        } else if (role === "doctor" || role === "bodyguard") {
          badges[id] = {
            title: "Town Savior",
            emoji: "💉",
            bonusXp: 25,
            bonusCoins: 25
          };
        } else {
          badges[id] = {
            title: "Master Detective",
            emoji: "🏛️",
            bonusXp: 20,
            bonusCoins: 20
          };
        }
      }
      return badges;
    }
  }
}
