export const DIVYA_TERRAIN_WIDTH = 1050;
export const DIVYA_TERRAIN_HEIGHT = 450;
export const DIVYA_MAX_ROUNDS = 5;
export const DIVYA_MAX_HP = 100;
export const DIVYA_MAX_TAPASYA = 100;
export const DIVYA_MAX_STEPS = 3;

export type DivyaAstraTier = "basic" | "elemental" | "terrain" | "supreme";
export type DivyaAstraElement =
  | "cosmic"
  | "fire"
  | "water"
  | "lightning"
  | "wind"
  | "earth"
  | "mountain"
  | "lotus"
  | "shield";

export type DivyaAstraId =
  | "basic_arrow"
  | "agneyastra"
  | "varunastra"
  | "indrastra"
  | "vayavyastra"
  | "parvatastra"
  | "bhaumastra"
  | "brahmastra"
  | "brahmadanda";

export type DivyaRealmId =
  | "devaloka_sky"
  | "kurukshetra_twilight"
  | "patala_magma"
  | "kshira_cosmos";

export type DivyaStance = "normal" | "brace";

export type DivyaTerrainSurface = "normal" | "fire" | "flood" | "rock" | "scorched";

export type DivyaComboEvent =
  | "steam_storm"
  | "conductive_surge"
  | "inferno_vortex"
  | "seismic_shatter"
  | "cosmic_countered";

export interface DivyaAstraDef {
  id: DivyaAstraId;
  name: string;
  tier: DivyaAstraTier;
  element: DivyaAstraElement;
  tapasyaCost: number;
  tapasyaGain: number;
  damage: number;
  radius: number;
  speedMultiplier: number;
  color: string;
  glowColor: string;
  badge: string;
  shortDesc: string;
  counterHint: string;
}

export interface DivyaChariotState {
  playerId: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  tapasya: number;
  angle: number;
  power: number;
  stance: DivyaStance;
  brahmadandaTurns: number;
  burnTurns: number;
  isAI: boolean;
}

export interface DivyaProjectilePoint {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  t?: number;
  underground?: boolean;
}

export interface DivyaImpactEvent {
  x: number;
  y: number;
  radius: number;
  damageByPlayer: Record<string, number>;
  blockedByBrahmadanda?: boolean;
  comboTriggered?: DivyaComboEvent;
  raisedMountain?: boolean;
  terrainSurface?: DivyaTerrainSurface;
}

export interface DivyaShotReplay {
  seq: number;
  shooterId: string;
  astra: DivyaAstraId;
  startX: number;
  startY: number;
  angle: number;
  power: number;
  windAtShot: number;
  trajectories: DivyaProjectilePoint[][];
  impacts: DivyaImpactEvent[];
  flightSteps: number;
  totalDamageDealt: number;
  comboEvent?: DivyaComboEvent;
  counteredBy?: DivyaAstraId;
  windAfterShot: number;
  statusBanner?: string;
}

export interface DivyastraConfig {
  realm?: DivyaRealmId;
  rounds?: number;
  startingTapasya?: number;
}

export type DivyastraAction =
  | { type: "move"; dir: -1 | 1 }
  | { type: "set_stance"; stance: DivyaStance }
  | { type: "aim"; angle: number; power: number; astra?: DivyaAstraId }
  | { type: "fire"; angle: number; power: number; astra: DivyaAstraId };

export interface DivyastraMasterState {
  game: "divyastra";
  phase: "aiming" | "match_over";
  config: Required<DivyastraConfig>;
  terrain: number[];
  terrainSurface: DivyaTerrainSurface[];
  terrainTimers: number[];
  chariots: Record<string, DivyaChariotState>;
  turnOrder: [string, string];
  turnIndex: number;
  currentRound: number;
  wind: number;
  steamTurns: number;
  stepsRemaining: number;
  selectedAstraByPlayer: Record<string, DivyaAstraId>;
  lastShotReplay: DivyaShotReplay | null;
  shotSeq: number;
  scores: Record<string, number>;
  hitsLanded: Record<string, number>;
  shotsTaken: Record<string, number>;
  featsByPlayer: Record<string, string[]>;
  winnerIds: string[];
  matchEndReason?: string;
}

export type DivyastraPublicState = Omit<DivyastraMasterState, "game">;
