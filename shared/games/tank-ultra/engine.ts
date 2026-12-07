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
    if (state.phase === "draft") return 1900;
    if (state.lastShotReplay) {
      // Matches Tank Ultra's 0.40x projectile speed + 2.1s aftermath hold + 1.7s transition beat
      const flightMs = Math.round(((state.lastShotReplay.flightSteps ?? 95) / (60 * 0.40)) * 1000);
      return Math.min(13000, Math.max(6000, flightMs + 3700));
    }
    return 2200;
  }
};
