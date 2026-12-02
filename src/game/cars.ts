import {
  CarDefinition,
  CarId,
  CarUpgrades,
  ComputedCarStats,
  LevelConfig,
  LevelMission,
  UpgradeKey,
} from './types';

export const MIN_ROCKETS_TO_FIRE = 3;
export const MIN_NITRO_PERCENT_TO_ACTIVATE = 25;
export const MAX_UPGRADE_LEVEL = 5;

export const VALID_CAR_IDS: CarId[] = [
  'civic_pulse',
  'viper_gt',
  'iron_fang',
  'apex_formula',
  'obsidian_x',
  'quantum_valkyrie',
];

export const DEFAULT_UPGRADES: CarUpgrades = {
  speed: 0,
  health: 0,
  armor: 0,
  nitro: 0,
  rocket: 0,
};

export const CAR_CATALOG: CarDefinition[] = [
  {
    id: 'civic_pulse',
    name: 'Vortex S1',
    category: 'Normal',
    price: 0,
    tagline: 'Balanced urban interceptor built for tight highway lanes.',
    bodyStyle: 'sedan',
    primaryColor: '#38BDF8',
    secondaryColor: '#0F172A',
    accentColor: '#7DD3FC',
    glowColor: '#0EA5E9',
    maxSpeed: 225,
    acceleration: 62,
    health: 100,
    handling: 74,
    nitroCapacity: 100,
    armor: 6,
    baseRocketCap: 6,
  },
  {
    id: 'viper_gt',
    name: 'Viper GT-R',
    category: 'Sports',
    price: 600,
    tagline: 'Twin-turbo coupe with razor-sharp steering and rapid throttle.',
    bodyStyle: 'sports',
    primaryColor: '#F97316',
    secondaryColor: '#1E1B18',
    accentColor: '#FDBA74',
    glowColor: '#FB923C',
    maxSpeed: 255,
    acceleration: 74,
    health: 115,
    handling: 84,
    nitroCapacity: 112,
    armor: 12,
    baseRocketCap: 7,
  },
  {
    id: 'iron_fang',
    name: 'Iron Fang V8',
    category: 'Muscle',
    price: 1400,
    tagline: 'Reinforced V8 road warrior plated to shrug off heavy impacts.',
    showcaseImage: '/src/assets/images/car_class_muscle_1796196381102.jpg',
    bodyStyle: 'muscle',
    primaryColor: '#DC2626',
    secondaryColor: '#27272A',
    accentColor: '#F87171',
    glowColor: '#EF4444',
    maxSpeed: 265,
    acceleration: 78,
    health: 145,
    handling: 72,
    nitroCapacity: 120,
    armor: 24,
    baseRocketCap: 8,
  },
  {
    id: 'apex_formula',
    name: 'Apex Formula X',
    category: 'Racing',
    price: 2800,
    tagline: 'Track-bred open-wheel missile with unmatched lane snap.',
    bodyStyle: 'formula',
    primaryColor: '#EAB308',
    secondaryColor: '#111827',
    accentColor: '#FDE047',
    glowColor: '#FACC15',
    maxSpeed: 295,
    acceleration: 88,
    health: 130,
    handling: 95,
    nitroCapacity: 130,
    armor: 18,
    baseRocketCap: 8,
  },
  {
    id: 'obsidian_x',
    name: 'Obsidian Hyper',
    category: 'Supercar',
    price: 5000,
    tagline: 'Carbon-monocoque hypercar armed with extended nitro cells.',
    showcaseImage: '/src/assets/images/car_class_super_1796196380387.jpg',
    bodyStyle: 'supercar',
    primaryColor: '#1E293B',
    secondaryColor: '#020617',
    accentColor: '#22D3EE',
    glowColor: '#06B6D4',
    maxSpeed: 320,
    acceleration: 94,
    health: 160,
    handling: 92,
    nitroCapacity: 145,
    armor: 30,
    baseRocketCap: 9,
  },
  {
    id: 'quantum_valkyrie',
    name: 'Quantum Valkyrie',
    category: 'Futuristic',
    price: 9500,
    tagline: 'Experimental plasma-drive interceptor with kinetic hull shielding.',
    bodyStyle: 'futuristic',
    primaryColor: '#10B981',
    secondaryColor: '#06151C',
    accentColor: '#6EE7B7',
    glowColor: '#34D399',
    maxSpeed: 350,
    acceleration: 98,
    health: 185,
    handling: 98,
    nitroCapacity: 160,
    armor: 38,
    baseRocketCap: 10,
  },
];

export function getCarById(id: string): CarDefinition {
  return CAR_CATALOG.find((c) => c.id === id) ?? CAR_CATALOG[0];
}

export function getCarUpgrades(
  upgradesMap: Record<string, CarUpgrades> | undefined,
  carId: CarId
): CarUpgrades {
  const existing = upgradesMap?.[carId];
  if (!existing) return { ...DEFAULT_UPGRADES };
  return {
    speed: Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(existing.speed || 0))),
    health: Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(existing.health || 0))),
    armor: Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(existing.armor || 0))),
    nitro: Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(existing.nitro || 0))),
    rocket: Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(existing.rocket || 0))),
  };
}

export function computeCarStats(
  car: CarDefinition,
  upgrades: CarUpgrades
): ComputedCarStats {
  return {
    maxSpeed: car.maxSpeed + upgrades.speed * 14,
    acceleration: Math.min(100, car.acceleration + upgrades.speed * 3),
    maxHealth: car.health + upgrades.health * 20,
    handling: Math.min(100, car.handling + upgrades.speed * 2),
    nitroCapacity: car.nitroCapacity + upgrades.nitro * 16,
    armor: Math.min(62, car.armor + upgrades.armor * 6),
    rocketCapacity: car.baseRocketCap + upgrades.rocket * 2,
  };
}

export function getUpgradeCost(car: CarDefinition, key: UpgradeKey, currentLevel: number): number {
  const tierFactor = 1 + CAR_CATALOG.findIndex((c) => c.id === car.id) * 0.25;
  const baseByKey: Record<UpgradeKey, number> = {
    speed: 140,
    health: 120,
    armor: 150,
    nitro: 130,
    rocket: 160,
  };
  return Math.round(baseByKey[key] * tierFactor * (currentLevel + 1));
}

export const DAILY_REWARD_SCHEDULE = [150, 225, 320, 450, 600, 750, 1000];

export function getDailyRewardCoins(streakIndex: number): number {
  const idx = Math.max(0, streakIndex) % DAILY_REWARD_SCHEDULE.length;
  return DAILY_REWARD_SCHEDULE[idx];
}

const ZONE_THEMES = [
  { name: 'Midnight Expressway', roadTint: '#111827', accentHue: '#38BDF8' },
  { name: 'Amber Skyway', roadTint: '#18141E', accentHue: '#F59E0B' },
  { name: 'Cobalt Underpass', roadTint: '#0D1726', accentHue: '#22D3EE' },
  { name: 'Crimson Foundry', roadTint: '#1C1117', accentHue: '#EF4444' },
  { name: 'Emerald Coastline', roadTint: '#0C1A1B', accentHue: '#10B981' },
];

export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const targetDistance = safeLevel * 1000;
  const targetScore = safeLevel * 1500 + (safeLevel - 1) * 450;
  const theme = ZONE_THEMES[(safeLevel - 1) % ZONE_THEMES.length];

  // Smoothly escalating traffic speed and density for unlimited levels
  const baseTrafficSpeed = Math.min(480, 165 + (safeLevel - 1) * 14);
  const spawnInterval = Math.max(0.42, 1.18 - (safeLevel - 1) * 0.045);
  const laneChangeChance = Math.min(0.42, 0.06 + (safeLevel - 1) * 0.025);
  const completionReward = 150 + safeLevel * 75;

  const missionCycle = (safeLevel - 1) % 5;
  let mission: LevelMission;
  if (missionCycle === 0) {
    const target = 8 + Math.min(24, safeLevel * 2);
    mission = {
      type: 'collect_coins',
      label: `Collect ${target} coins on the highway`,
      target,
      bonusCoins: 100 + safeLevel * 20,
    };
  } else if (missionCycle === 1) {
    const target = Math.min(8, 1 + Math.floor(safeLevel / 2));
    mission = {
      type: 'destroy_vehicles',
      label: `Destroy ${target} enemy ${target === 1 ? 'vehicle' : 'vehicles'} with rockets`,
      target,
      bonusCoins: 140 + safeLevel * 25,
    };
  } else if (missionCycle === 2) {
    const target = Math.min(14, 3 + safeLevel);
    mission = {
      type: 'near_misses',
      label: `Score ${target} close near-misses`,
      target,
      bonusCoins: 120 + safeLevel * 25,
    };
  } else if (missionCycle === 3) {
    const target = Math.min(4, 1 + Math.floor(safeLevel / 3));
    mission = {
      type: 'use_nitro',
      label: `Engage Nitro Boost ${target} ${target === 1 ? 'time' : 'times'}`,
      target,
      bonusCoins: 110 + safeLevel * 20,
    };
  } else {
    mission = {
      type: 'survive_hp',
      label: 'Finish the run with 60%+ hull integrity',
      target: 60,
      bonusCoins: 160 + safeLevel * 25,
    };
  }

  return {
    level: safeLevel,
    zoneName: theme.name,
    targetDistance,
    targetScore,
    baseTrafficSpeed,
    spawnInterval,
    laneChangeChance,
    completionReward,
    mission,
    roadTint: theme.roadTint,
    accentHue: theme.accentHue,
  };
}

export function generatePlayerCode(uid: string): string {
  const cleaned = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const prefix = cleaned.slice(0, 4).padEnd(4, 'X');
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  const suffix = hash.toString(36).toUpperCase().slice(0, 4).padStart(4, '0');
  return `NF-${prefix}${suffix}`;
}
