export const POCKET_TERRAIN_WIDTH = 1050;
export const POCKET_TERRAIN_HEIGHT = 450;
export const MAX_MOVES_PER_MATCH = 8;

export type PocketTerrainPreset =
  | "hills"
  | "desert_dunes"
  | "crater_moon"
  | "ice_world"
  | "lava_land"
  | "twin_peaks"
  | "canyon"
  | "flatlands"
  | "fortress"
  | "staircase";
export type PocketTerrainBiome =
  | "classic_hills"
  | "desert_dunes"
  | "lunar_craters"
  | "ice_world"
  | "lava_land";
export type PocketTanksMode =
  | "classic"
  | "moon_low_g"
  | "heavy_metal"
  | "sniper_duel"
  | "chaos_all_in";
export type PocketWallMode = "open" | "bouncy" | "wrap";
export type PocketWindMode = "dynamic" | "off" | "blind";
export type PocketDraftMode = "alternating" | "snake" | "all_weapons";

export type PocketWeaponId =
  | "single_shot"
  | "three_shot"
  | "five_shot"
  | "big_bertha"
  | "sniper"
  | "bouncer"
  | "digger"
  | "dirt_mover"
  | "dirt_ball"
  | "mud_splash"
  | "mud_geyser"
  | "napalm"
  | "air_strike"
  | "hopper"
  | "laser_beam"
  | "pineapple"
  | "cluster_bomb"
  | "plasma_orb"
  | "roller"
  | "jackhammer"
  | "spider_mine"
  | "heat_seeker"
  | "sand_worm"
  | "mega_nuke"
  | "thermobaric"
  | "meteor_shower"
  | "ion_cannon"
  | "seismic_quake"
  | "mud_tsunami"
  | "acid_rain"
  | "railgun"
  | "mortar_barrage"
  | "frost_bite"
  | "lightning_rod"
  | "black_hole"
  | "carpet_bomb"
  | "lava_bomb"
  | "tornado_shell"
  | "emp_blast"
  | "sawblade"
  | "mirv_pod"
  | "quicksand"
  | "bunker_buster"
  | "ricochet_star"
  | "flare_volley"
  | "sonic_boom"
  | "earth_pillar"
  | "phantom_shell"
  | "solar_flare"
  | "chain_mine";

export interface PocketWeaponDef {
  id: PocketWeaponId;
  name: string;
  shortDesc: string;
  damage: number;
  radius: number;
  color: string;
  badge: string;
}

export interface PocketTanksConfig {
  mode?: PocketTanksMode;
  rounds: 3 | 5 | 6 | 7 | 8 | 9 | 10;
  draftEnabled: boolean;
  draftMode?: PocketDraftMode;
  terrainPreset?: PocketTerrainPreset;
  terrainTheme?: PocketTerrainBiome;
  wallMode?: PocketWallMode;
  windMode?: PocketWindMode;
  suddenDeath2x?: boolean;
}

export type PocketTanksPhase = "draft" | "aim" | "match_over";

export interface PocketShotImpact {
  x: number;
  y: number;
  radius: number;
  mode: "crater" | "dirt" | "mud";
  heightDelta?: number;
  color: string;
  damageByPlayer: Record<string, number>;
}

export interface PocketMudZone {
  id: string;
  ownerId: string;
  x: number;
  radius: number;
}

export interface PocketMine {
  id: string;
  ownerId: string;
  x: number;
  y: number;
}

export interface PocketMineBlast {
  seq: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  ownerId: string;
  victimId: string;
}

export interface PocketShotReplay {
  seq: number;
  shooterId: string;
  weaponId: PocketWeaponId;
  angle: number; // 0..180 deg
  power: number; // 10..100
  wind: number; // -20..20
  wallMode: PocketWallMode;
  gravityMultiplier?: number;
  multiplier: number; // 1 or 2 (Final Volley 2x)
  startX: number;
  startY: number;
  tankXsBefore: Record<string, number>;
  tankXsAfter?: Record<string, number>;
  terrainBefore?: number[]; // Optional snapshot for "Replay Best Shot"
  flightSteps?: number;
  lastHitTotalDamage: number;
  buryBonus: number;
  selfDamage: number;
  bouncedOffWall: boolean;
  impacts: PocketShotImpact[];
}

export interface PocketTanksMasterState {
  phase: PocketTanksPhase;
  config: Required<PocketTanksConfig>;
  playerOrder: [string, string];
  currentTurnIndex: 0 | 1;
  draftStep: number;
  volleyNumber: number; // 1..totalVolleys
  totalVolleys: number;
  shotsTaken: Record<string, number>;
  hitsLanded: Record<string, number>;
  movesRemaining: Record<string, number>;
  buriedPlayers: Record<string, boolean>;
  muddiedPlayers?: Record<string, boolean>;
  mudZones?: PocketMudZone[];
  mines: PocketMine[];
  terrain: number[]; // length POCKET_TERRAIN_WIDTH (800), values y from top
  tankX: Record<string, number>;
  wind: number;
  draftPool: PocketWeaponId[];
  arsenals: Record<string, PocketWeaponId[]>;
  scores: Record<string, number>;
  lastAngle: Record<string, number>;
  lastPower: Record<string, number>;
  shotSeq: number;
  lastShotReplay: PocketShotReplay | null;
  bestShotReplay: PocketShotReplay | null;
  lastMineBlast?: PocketMineBlast | null;
  featsByPlayer: Record<string, string[]>;
  winnerIds: string[];
  lastEvent: string;
}

export interface PocketTanksPublicState {
  game: "pocket-tanks";
  phase: PocketTanksPhase;
  config: Required<PocketTanksConfig>;
  playerOrder: [string, string];
  currentTurnId: string | null;
  volleyNumber: number;
  totalVolleys: number;
  movesRemaining: Record<string, number>;
  buriedPlayers: Record<string, boolean>;
  muddiedPlayers?: Record<string, boolean>;
  mudZones?: PocketMudZone[];
  mines: PocketMine[];
  terrain: number[];
  tankX: Record<string, number>;
  tankY: Record<string, number>;
  wind: number | null; // null in blind wind mode (UI draws swaying flag from windDirection)
  windDirection: -1 | 0 | 1;
  draftPool: PocketWeaponId[];
  myArsenal: PocketWeaponId[];
  arsenalCounts: Record<string, number>;
  scores: Record<string, number>;
  hitsLanded: Record<string, number>;
  shotsTaken: Record<string, number>;
  liveAngles: Record<string, number>;
  livePowers: Record<string, number>;
  myLastAngle: number;
  myLastPower: number;
  lastShotReplay: PocketShotReplay | null;
  bestShotReplay: PocketShotReplay | null;
  lastMineBlast?: PocketMineBlast | null;
  featsByPlayer: Record<string, string[]>;
  winnerIds: string[];
  lastEvent: string;
}

export type PocketTanksAction =
  | { type: "pick_weapon"; weaponId: PocketWeaponId }
  | { type: "MOVE"; direction: -1 | 1 }
  | { type: "AIM"; angle: number; power: number }
  | {
      type: "FIRE";
      weaponId: PocketWeaponId;
      angle: number;
      power: number;
    };
