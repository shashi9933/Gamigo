import {
  applyPocketTanksAction,
  defaultPocketTanksConfig,
  pocketTanksModule
} from "../pocket-tanks/engine";
import type { PocketTanksAction, PocketTanksMasterState } from "../pocket-tanks/types";

export const defaultTankUltraConfig = {
  ...defaultPocketTanksConfig
};

export const tankUltraModule = {
  ...pocketTanksModule,
  id: "tank-ultra" as const,
  applyAction(
    state: PocketTanksMasterState,
    playerId: string,
    action: PocketTanksAction
  ): PocketTanksMasterState {
    return applyPocketTanksAction(state, playerId, action, {
      ultraMud: true,
      gameLabel: "Tank Ultra"
    });
  },
  getBotDelayMs: (state: PocketTanksMasterState) => {
    if (state.phase === "draft") return 1150;
    if (state.lastShotReplay) {
      // Matches Tank Ultra's 0.72x projectile playback + <= 1.3s post-damage aftermath & transition
      const flightMs = Math.round(((state.lastShotReplay.flightSteps ?? 85) / (60 * 0.72)) * 1000);
      return Math.min(8200, Math.max(2600, flightMs + 1350));
    }
    return 1400;
  }
};
