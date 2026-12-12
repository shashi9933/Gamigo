import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENT_DEFS,
  ALL_GAME_IDS,
  createBlankCareerStats,
  getCareerRankTier,
  mergeCareerStats,
  mergeCoinBalances
} from "./stats";
import { computeDeductionBadges } from "./games/deductionHighlights";
import type { ImposterPublicState } from "./games/imposter/types";
import type { WerewolfPublicState } from "./games/werewolf/types";
import { ClientMessageSchema } from "./protocol";
import {
  defaultPokerConfig,
  injectPokerPlayer,
  pokerModule,
  removePokerPlayer
} from "./games/poker/engine";
import * as v from "valibot";

describe("Career Stats & Protocol Extensions", () => {
  it("resolves career rank tiers cleanly across XP thresholds", () => {
    const r0 = getCareerRankTier(0);
    expect(r0.level).toBe(1);
    expect(r0.title).toBe("Rookie Spark");

    const rMid = getCareerRankTier(950);
    expect(rMid.level).toBe(10);
    expect(rMid.title).toBe("Gold Champion");

    const rMax = getCareerRankTier(5000);
    expect(rMax.title).toBe("Mythic Legend");
    expect(rMax.nextXp).toBeGreaterThan(rMax.minXp);
  });

  it("covers all 37 games and unique achievement IDs", () => {
    expect(ALL_GAME_IDS).toHaveLength(37);
    expect(ALL_GAME_IDS).toContain("tank-ultra");
    expect(ALL_GAME_IDS).toContain("divyastra");
    const ids = new Set(ACHIEVEMENT_DEFS.map((d) => d.id));
    expect(ids.size).toBe(ACHIEVEMENT_DEFS.length);
  });

  it("validates respond_join_request command with valibot", () => {
    const valid = v.safeParse(ClientMessageSchema, {
      type: "respond_join_request",
      requestId: "jr_123",
      accept: true
    });
    expect(valid.success).toBe(true);

    const invalid = v.safeParse(ClientMessageSchema, {
      type: "respond_join_request",
      requestId: "",
      accept: "yes"
    });
    expect(invalid.success).toBe(false);

    const themeCmd = v.safeParse(ClientMessageSchema, {
      type: "set_room_theme",
      game: "poker",
      boardThemeId: "emerald-jade"
    });
    expect(themeCmd.success).toBe(true);

    const pingCmd = v.safeParse(ClientMessageSchema, {
      type: "ping",
      t: Date.now()
    });
    expect(pingCmd.success).toBe(true);

    const imposterCmd = v.safeParse(ClientMessageSchema, {
      type: "select_game",
      game: "imposter"
    });
    expect(imposterCmd.success).toBe(true);

    const max20Cmd = v.safeParse(ClientMessageSchema, {
      type: "update_room_settings",
      settings: { maxPlayers: 20 }
    });
    expect(max20Cmd.success).toBe(true);
  });

  it("auto-deals next Poker hand via onTimeout after hand_over winner celebration", () => {
    const p1 = {
      id: "p1",
      name: "Alice",
      avatar: "😎",
      color: "#6366f1",
      isHost: true,
      isBot: false,
      isSpectator: false,
      connected: true,
      botTakeover: false,
      score: 0,
      wins: 0,
      gamesPlayed: 0
    };
    const p2 = { ...p1, id: "p2", name: "Bob", isHost: false };
    let state = pokerModule.init([p1, p2], defaultPokerConfig);
    expect(state.handNumber).toBe(1);
    const actingId = state.playerOrder[state.currentTurnIndex!]!;
    state = pokerModule.applyAction(state, actingId, { type: "fold" });
    expect(state.phase).toBe("hand_over");

    const next = pokerModule.onTimeout(state);
    expect(next.phase).toBe("playing");
    expect(next.handNumber).toBe(2);
    expect(next.players.p1?.holeCards.length).toBe(2);
    expect(next.players.p2?.holeCards.length).toBe(2);
  });

  it("seats new Poker bots/players via injectPokerPlayer and cleanly retires via removePokerPlayer", () => {
    const p1 = {
      id: "p1",
      name: "Alice",
      avatar: "😎",
      color: "#6366f1",
      isHost: true,
      isBot: false,
      isSpectator: false,
      connected: true,
      botTakeover: false,
      score: 0,
      wins: 0,
      gamesPlayed: 0
    };
    const p2 = { ...p1, id: "p2", name: "Bob", isHost: false };
    let state = pokerModule.init([p1, p2], defaultPokerConfig);
    state = injectPokerPlayer(state, "bot_1");
    expect(state.playerOrder).toContain("bot_1");
    expect(state.players.bot_1?.folded).toBe(true);

    // Next hand deals bot_1 into the game with full hole cards
    const actingId = state.playerOrder[state.currentTurnIndex!]!;
    state = pokerModule.applyAction(state, actingId, { type: "fold" });
    state = pokerModule.onTimeout(state);
    expect(state.players.bot_1?.holeCards.length).toBe(2);
    expect(state.players.bot_1?.folded).toBe(false);

    // Removing bot_1 mid-hand safely folds/busts it without crashing
    const retired = removePokerPlayer(state, "bot_1");
    expect(retired.players.bot_1?.busted).toBe(true);
  });

  it("computes Social Deduction MVP badges accurately", () => {
    const impBadges = computeDeductionBadges({
      game: "imposter",
      state: {
        phase: "finished",
        winnerIds: ["p1", "p2"],
        knownImposterIds: ["p3"],
        revealedVotes: { p1: "p3", p2: "p4", p3: "p1", p4: "p1" },
        endReason: "Crew caught the Imposter!"
      } as unknown as ImposterPublicState
    });

    expect(impBadges.p1?.title).toBe("Master Detective");
    expect(impBadges.p2?.title).toBe("Sharp Crewmate");

    const wolfBadges = computeDeductionBadges({
      game: "werewolf",
      state: {
        phase: "finished",
        winnerIds: ["w1"],
        winningTeam: "werewolves",
        aliveIds: ["w1", "v1"],
        revealedFinalRoles: { w1: "werewolf", v1: "villager" }
      } as unknown as WerewolfPublicState
    });

    expect(wolfBadges.w1?.title).toBe("Last Wolf Standing");
    expect(wolfBadges.w1?.bonusCoins).toBe(35);
  });

  it("losslessly merges guest & cloud career stats without double-counting duplicate matches", () => {
    const cloud = createBlankCareerStats();
    cloud.totalGames = 5;
    cloud.totalWins = 3;
    cloud.totalLosses = 2;
    cloud.totalPoints = 420;
    cloud.xp = 220;
    cloud.bestStreak = 2;
    cloud.unlockedAchievements = ["first_win"];
    cloud.recordedMatchKeys = ["R1_chess_1", "R2_carrom_2"];
    cloud.perGame.chess.gamesPlayed = 3;
    cloud.perGame.chess.wins = 2;
    cloud.perGame.carrom.gamesPlayed = 2;
    cloud.perGame.carrom.wins = 1;

    // Case 1: New device guest played 2 disjoint games before logging in
    const newGuest = createBlankCareerStats();
    newGuest.totalGames = 2;
    newGuest.totalWins = 2;
    newGuest.totalPoints = 190;
    newGuest.xp = 120;
    newGuest.bestStreak = 2;
    newGuest.unlockedAchievements = ["streak_3"];
    newGuest.recordedMatchKeys = ["R9_divyastra_9"];
    newGuest.perGame.divyastra.gamesPlayed = 2;
    newGuest.perGame.divyastra.wins = 2;

    const mergedDisjoint = mergeCareerStats(cloud, newGuest);
    expect(mergedDisjoint.totalGames).toBe(7);
    expect(mergedDisjoint.totalWins).toBe(5);
    expect(mergedDisjoint.totalPoints).toBe(610);
    expect(mergedDisjoint.xp).toBe(340);
    expect(mergedDisjoint.perGame.chess.wins).toBe(2);
    expect(mergedDisjoint.perGame.divyastra.wins).toBe(2);
    expect(mergedDisjoint.unlockedAchievements).toEqual(
      expect.arrayContaining(["first_win", "streak_3"])
    );

    // Case 2: Re-syncing overlapping device snapshot must NOT double-count matches
    const sameDevice = createBlankCareerStats();
    sameDevice.totalGames = 5;
    sameDevice.totalWins = 3;
    sameDevice.totalPoints = 420;
    sameDevice.xp = 220;
    sameDevice.recordedMatchKeys = ["R1_chess_1", "R2_carrom_2"];
    sameDevice.perGame.chess.gamesPlayed = 3;
    sameDevice.perGame.chess.wins = 2;

    const mergedOverlap = mergeCareerStats(cloud, sameDevice);
    expect(mergedOverlap.totalGames).toBe(5);
    expect(mergedOverlap.totalWins).toBe(3);

    // Coin balance merge adds surplus over 1250 on cross-device migration only
    expect(mergeCoinBalances(2400, 1650, true)).toBe(2800);
    expect(mergeCoinBalances(2400, 1650, false)).toBe(2400);
  });
});
