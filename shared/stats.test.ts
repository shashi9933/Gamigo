import { describe, expect, it } from "vitest";
import { ACHIEVEMENT_DEFS, ALL_GAME_IDS, getCareerRankTier } from "./stats";
import { ClientMessageSchema } from "./protocol";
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

  it("covers all 8 games and unique achievement IDs", () => {
    expect(ALL_GAME_IDS).toHaveLength(8);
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
  });
});
