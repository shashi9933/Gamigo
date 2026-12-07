import { defaultPocketTanksConfig, pocketTanksModule } from "../pocket-tanks/engine";
import type { PocketTanksMasterState } from "../pocket-tanks/types";

export const defaultTankUltraConfig = {
  ...defaultPocketTanksConfig
};

export const tankUltraModule = {
  ...pocketTanksModule,
  id: "tank-ultra" as const,
  getBotDelayMs: (state: PocketTanksMasterState) => {
    if (state.phase === "draft") return 1850;
    if (state.lastShotReplay) {
      // Matches Tank Ultra's 0.58x cinematic projectile speed + 2.7s aftermath hold + transition beat
      const flightMs = Math.round(((state.lastShotReplay.flightSteps ?? 95) / (60 * 0.58)) * 1000);
      return Math.min(9500, Math.max(4800, flightMs + 2900));
    }
    return 2200;
  }
};
