export type CarCategory =
  | 'Normal'
  | 'Sports'
  | 'Muscle'
  | 'Racing'
  | 'Supercar'
  | 'Futuristic';

export type CarId =
  | 'civic_pulse'
  | 'viper_gt'
  | 'iron_fang'
  | 'apex_formula'
  | 'obsidian_x'
  | 'quantum_valkyrie';

export type UpgradeKey = 'speed' | 'health' | 'armor' | 'nitro' | 'rocket';

export interface CarUpgrades {
  speed: number;
  health: number;
  armor: number;
  nitro: number;
  rocket: number;
}

export interface CarDefinition {
  id: CarId;
  name: string;
  category: CarCategory;
  price: number;
  tagline: string;
  showcaseImage?: string;
  bodyStyle: 'sedan' | 'sports' | 'muscle' | 'formula' | 'supercar' | 'futuristic';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  // Base stats
  maxSpeed: number; // km/h equivalent (210 - 340)
  acceleration: number; // 1 - 100
  health: number; // Base HP (100 - 180)
  handling: number; // Steering responsiveness (1 - 100)
  nitroCapacity: number; // Max nitro units (100 - 160)
  armor: number; // Damage reduction % (0 - 38)
  baseRocketCap: number; // Starting max rocket capacity (5 - 10)
}

export interface ComputedCarStats {
  maxSpeed: number;
  acceleration: number;
  maxHealth: number;
  handling: number;
  nitroCapacity: number;
  armor: number; // percentage damage reduction (capped at 60%)
  rocketCapacity: number;
}

export interface PlayerStats {
  totalRuns: number;
  totalDistance: number;
  totalDestroyed: number;
  totalCoinsEarned: number;
  rocketsFired: number;
}

export interface PlayerProfile {
  uid: string;
  playerCode: string;
  username: string;
  photoURL: string;
  coins: number;
  currentLevel: number;
  highestLevel: number;
  highestScore: number;
  bestDistance: number;
  ownedCars: CarId[];
  selectedCar: CarId;
  upgrades: Record<string, CarUpgrades>;
  savedRockets: number;
  dailyStreak: number;
  lastDailyClaim: string;
  stats: PlayerStats;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  photoURL: string;
  highestLevel: number;
  highestScore: number;
  bestDistance: number;
  selectedCar: CarId;
  isPublic: boolean;
}

export type MissionType =
  | 'collect_coins'
  | 'destroy_vehicles'
  | 'near_misses'
  | 'use_nitro'
  | 'survive_hp';

export interface LevelMission {
  type: MissionType;
  label: string;
  target: number;
  bonusCoins: number;
}

export interface LevelConfig {
  level: number;
  zoneName: string;
  targetDistance: number; // meters
  targetScore: number;
  baseTrafficSpeed: number; // px/sec
  spawnInterval: number; // seconds
  laneChangeChance: number; // 0..1
  completionReward: number; // coins
  mission: LevelMission;
  roadTint: string;
  accentHue: string;
}

export type EnemyVehicleType =
  | 'sedan'
  | 'sports'
  | 'van'
  | 'racing'
  | 'truck'
  | 'bus'
  | 'heavy';

export interface EnemyVehicle {
  id: number;
  type: EnemyVehicleType;
  lane: number;
  targetLane: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number; // road-relative speed
  color: string;
  accent: string;
  baseDamage: number;
  scoreValue: number;
  coinReward: number;
  laneChangeTimer: number;
  nearMissed: boolean;
  hitCooldown: number;
}

export type PickupType = 'coin' | 'nitro' | 'rocket';

export interface RoadPickup {
  id: number;
  type: PickupType;
  x: number;
  y: number;
  radius: number;
  value: number;
  phase: number;
  collected: boolean;
}

export interface HomingRocket {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  targetId: number | null;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'smoke' | 'fire' | 'nitro' | 'shockwave' | 'debris';
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface GameHudSnapshot {
  health: number;
  maxHealth: number;
  healthPercent: number;
  nitro: number;
  nitroCapacity: number;
  nitroPercent: number;
  nitroActive: boolean;
  nitroReady: boolean;
  rockets: number;
  rocketCapacity: number;
  rocketReady: boolean;
  minRocketsRequired: number;
  score: number;
  distance: number;
  targetDistance: number;
  coins: number;
  speedKmh: number;
  level: number;
  zoneName: string;
  missionLabel: string;
  missionProgress: number;
  missionTarget: number;
  missionCompleted: boolean;
  destroyedCount: number;
  nearMissCount: number;
}

export interface RunSummary {
  outcome: 'completed' | 'crashed';
  level: number;
  score: number;
  distance: number;
  targetDistance: number;
  coinsCollected: number;
  levelRewardCoins: number;
  missionBonusCoins: number;
  totalCoinsEarned: number;
  missionCompleted: boolean;
  missionLabel: string;
  destroyedCount: number;
  rocketsFired: number;
  remainingRockets: number;
  isNewBestScore: boolean;
  isNewBestDistance: boolean;
}

export interface AudioSettings {
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  muted: boolean;
  steeringMode: 'buttons' | 'touch_drag';
  vibrationEnabled: boolean;
}

export type AppScreen =
  | 'menu'
  | 'playing'
  | 'shop'
  | 'garage'
  | 'leaderboard'
  | 'profile'
  | 'settings';
