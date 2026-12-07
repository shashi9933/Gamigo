import { defaultPocketTanksConfig, pocketTanksModule } from "../pocket-tanks/engine";

export const defaultTankUltraConfig = {
  ...defaultPocketTanksConfig
};

export const tankUltraModule = {
  ...pocketTanksModule,
  id: "tank-ultra" as const
};
