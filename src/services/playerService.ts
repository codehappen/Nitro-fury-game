import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_UPGRADES,
  generatePlayerCode,
  getCarById,
  getCarUpgrades,
  getDailyRewardCoins,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  VALID_CAR_IDS,
} from '../game/cars';
import {
  CarId,
  CarUpgrades,
  LeaderboardEntry,
  PlayerProfile,
  RunSummary,
  UpgradeKey,
} from '../game/types';

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
const LOCAL_CACHE_PREFIX = 'nitro_fury_profile_cache_v1_';

export function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function canClaimDailyReward(profile: PlayerProfile): boolean {
  return profile.lastDailyClaim !== getTodayUtcDate();
}

export function cacheProfileLocally(profile: PlayerProfile): void {
  try {
    localStorage.setItem(`${LOCAL_CACHE_PREFIX}${profile.uid}`, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedProfile(uid: string): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as PlayerProfile;
  } catch {
    return null;
  }
}

function sanitizePhotoUrl(url: string | null | undefined): string {
  if (!url) return '';
  return url.slice(0, 500);
}

export async function fetchPlayerProfile(uid: string): Promise<PlayerProfile | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const profile: PlayerProfile = {
      uid: String(data.uid ?? uid),
      playerCode: String(data.playerCode ?? generatePlayerCode(uid)),
      username: String(data.username ?? 'Racer'),
      photoURL: sanitizePhotoUrl(data.photoURL),
      coins: Number(data.coins ?? 0),
      currentLevel: Math.max(1, Number(data.currentLevel ?? 1)),
      highestLevel: Math.max(1, Number(data.highestLevel ?? 1)),
      highestScore: Math.max(0, Number(data.highestScore ?? 0)),
      bestDistance: Math.max(0, Number(data.bestDistance ?? 0)),
      ownedCars: Array.isArray(data.ownedCars)
        ? (data.ownedCars.filter((c: unknown) =>
            VALID_CAR_IDS.includes(c as CarId)
          ) as CarId[])
        : ['civic_pulse'],
      selectedCar: VALID_CAR_IDS.includes(data.selectedCar as CarId)
        ? (data.selectedCar as CarId)
        : 'civic_pulse',
      upgrades: (data.upgrades as Record<string, CarUpgrades>) ?? {
        civic_pulse: { ...DEFAULT_UPGRADES },
      },
      savedRockets: Math.max(0, Math.min(20, Number(data.savedRockets ?? 0))),
      dailyStreak: Math.max(0, Number(data.dailyStreak ?? 0)),
      lastDailyClaim: String(data.lastDailyClaim ?? ''),
      stats: {
        totalRuns: Number(data.stats?.totalRuns ?? 0),
        totalDistance: Number(data.stats?.totalDistance ?? 0),
        totalDestroyed: Number(data.stats?.totalDestroyed ?? 0),
        totalCoinsEarned: Number(data.stats?.totalCoinsEarned ?? 0),
        rocketsFired: Number(data.stats?.rocketsFired ?? 0),
      },
    };
    cacheProfileLocally(profile);
    return profile;
  } catch (error) {
    // Allow offline resume if cached profile exists
    const cached = loadCachedProfile(uid);
    if (cached && error instanceof Error && error.message.toLowerCase().includes('offline')) {
      return cached;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const clean = username.trim();
  if (!USERNAME_REGEX.test(clean)) return false;
  const lower = clean.toLowerCase();
  const path = `usernames/${lower}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', lower));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function registerPlayerProfile(
  uid: string,
  username: string,
  photoURL: string | null
): Promise<PlayerProfile> {
  const cleanUsername = username.trim();
  if (!USERNAME_REGEX.test(cleanUsername)) {
    throw new Error('Username must be 3–20 characters using only letters, numbers, or underscores.');
  }

  const lower = cleanUsername.toLowerCase();
  const available = await checkUsernameAvailable(cleanUsername);
  if (!available) {
    throw new Error('That username is already taken. Choose another handle.');
  }

  const playerCode = generatePlayerCode(uid);
  const safePhoto = sanitizePhotoUrl(photoURL);

  const initialProfile: PlayerProfile = {
    uid,
    playerCode,
    username: cleanUsername,
    photoURL: safePhoto,
    coins: 250, // Welcome racing bonus
    currentLevel: 1,
    highestLevel: 1,
    highestScore: 0,
    bestDistance: 0,
    ownedCars: ['civic_pulse'],
    selectedCar: 'civic_pulse',
    upgrades: {
      civic_pulse: { ...DEFAULT_UPGRADES },
    },
    savedRockets: 1,
    dailyStreak: 0,
    lastDailyClaim: '',
    stats: {
      totalRuns: 0,
      totalDistance: 0,
      totalDestroyed: 0,
      totalCoinsEarned: 250,
      rocketsFired: 0,
    },
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', lower), {
    uid,
    username: cleanUsername,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'players', uid), {
    ...initialProfile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'leaderboard', uid), {
    uid,
    username: cleanUsername,
    photoURL: safePhoto,
    highestLevel: 1,
    highestScore: 0,
    bestDistance: 0,
    selectedCar: 'civic_pulse',
    isPublic: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    cacheProfileLocally(initialProfile);
    return initialProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `players/${uid}`);
  }
}

export async function recordRunOutcome(
  profile: PlayerProfile,
  summary: RunSummary
): Promise<PlayerProfile> {
  // CRITICAL: Only increment currentLevel if completed; crashing keeps the player on the EXACT same level!
  const nextCurrentLevel =
    summary.outcome === 'completed' ? profile.currentLevel + 1 : profile.currentLevel;
  const nextHighestLevel = Math.max(profile.highestLevel, nextCurrentLevel);
  const nextHighestScore = Math.max(profile.highestScore, Math.floor(summary.score));
  const nextBestDistance = Math.max(profile.bestDistance, Math.floor(summary.distance));
  const earnedCoins = Math.max(0, Math.min(20000, Math.floor(summary.totalCoinsEarned)));
  const nextCoins = profile.coins + earnedCoins;
  const nextRockets = Math.max(0, Math.min(20, Math.floor(summary.remainingRockets)));

  const nextStats = {
    totalRuns: profile.stats.totalRuns + 1,
    totalDistance: profile.stats.totalDistance + Math.max(0, Math.floor(summary.distance)),
    totalDestroyed: profile.stats.totalDestroyed + Math.max(0, Math.floor(summary.destroyedCount)),
    totalCoinsEarned: profile.stats.totalCoinsEarned + earnedCoins,
    rocketsFired: profile.stats.rocketsFired + Math.max(0, Math.floor(summary.rocketsFired)),
  };

  const updatedProfile: PlayerProfile = {
    ...profile,
    coins: nextCoins,
    currentLevel: nextCurrentLevel,
    highestLevel: nextHighestLevel,
    highestScore: nextHighestScore,
    bestDistance: nextBestDistance,
    savedRockets: nextRockets,
    stats: nextStats,
  };

  cacheProfileLocally(updatedProfile);

  const batch = writeBatch(db);
  batch.update(doc(db, 'players', profile.uid), {
    coins: nextCoins,
    currentLevel: nextCurrentLevel,
    highestLevel: nextHighestLevel,
    highestScore: nextHighestScore,
    bestDistance: nextBestDistance,
    savedRockets: nextRockets,
    stats: nextStats,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'leaderboard', profile.uid), {
    highestLevel: nextHighestLevel,
    highestScore: nextHighestScore,
    bestDistance: nextBestDistance,
    selectedCar: profile.selectedCar,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return updatedProfile;
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('offline')) {
      return updatedProfile;
    }
    handleFirestoreError(error, OperationType.UPDATE, `players/${profile.uid}`);
  }
}

export async function purchaseCar(
  profile: PlayerProfile,
  carId: CarId
): Promise<PlayerProfile> {
  const car = getCarById(carId);
  if (profile.ownedCars.includes(carId)) {
    throw new Error('You already own this vehicle.');
  }
  if (profile.coins < car.price) {
    throw new Error(`Not enough coins. You need ${car.price.toLocaleString()} coins.`);
  }

  const nextCoins = profile.coins - car.price;
  const nextOwnedCars: CarId[] = [...profile.ownedCars, carId];
  const nextUpgrades: Record<string, CarUpgrades> = {
    ...profile.upgrades,
    [carId]: { ...DEFAULT_UPGRADES },
  };

  const updatedProfile: PlayerProfile = {
    ...profile,
    coins: nextCoins,
    ownedCars: nextOwnedCars,
    selectedCar: carId,
    upgrades: nextUpgrades,
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'players', profile.uid), {
    coins: nextCoins,
    ownedCars: nextOwnedCars,
    selectedCar: carId,
    upgrades: nextUpgrades,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'leaderboard', profile.uid), {
    selectedCar: carId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    cacheProfileLocally(updatedProfile);
    return updatedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${profile.uid}`);
  }
}

export async function selectCar(
  profile: PlayerProfile,
  carId: CarId
): Promise<PlayerProfile> {
  if (!profile.ownedCars.includes(carId)) {
    throw new Error('Purchase this car before equipping it.');
  }

  const updatedProfile: PlayerProfile = {
    ...profile,
    selectedCar: carId,
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'players', profile.uid), {
    selectedCar: carId,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'leaderboard', profile.uid), {
    selectedCar: carId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    cacheProfileLocally(updatedProfile);
    return updatedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${profile.uid}`);
  }
}

export async function upgradeCarStat(
  profile: PlayerProfile,
  carId: CarId,
  statKey: UpgradeKey
): Promise<PlayerProfile> {
  if (!profile.ownedCars.includes(carId)) {
    throw new Error('You must own this car to upgrade it.');
  }
  const car = getCarById(carId);
  const current = getCarUpgrades(profile.upgrades, carId);
  const currentLvl = current[statKey];
  if (currentLvl >= MAX_UPGRADE_LEVEL) {
    throw new Error('This upgrade is already at maximum level.');
  }
  const cost = getUpgradeCost(car, statKey, currentLvl);
  if (profile.coins < cost) {
    throw new Error(`Not enough coins. Required: ${cost.toLocaleString()} coins.`);
  }

  const nextCoins = profile.coins - cost;
  const nextCarUpgrades: CarUpgrades = {
    ...current,
    [statKey]: currentLvl + 1,
  };
  const nextUpgrades: Record<string, CarUpgrades> = {
    ...profile.upgrades,
    [carId]: nextCarUpgrades,
  };

  const updatedProfile: PlayerProfile = {
    ...profile,
    coins: nextCoins,
    upgrades: nextUpgrades,
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'players', profile.uid), {
    coins: nextCoins,
    upgrades: nextUpgrades,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    cacheProfileLocally(updatedProfile);
    return updatedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${profile.uid}`);
  }
}

export async function claimDailyReward(
  profile: PlayerProfile
): Promise<{ profile: PlayerProfile; rewardCoins: number }> {
  const today = getTodayUtcDate();
  if (profile.lastDailyClaim === today) {
    throw new Error('Daily reward already claimed today.');
  }

  // Compute consecutive streak
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextStreak = profile.lastDailyClaim === yesterday ? profile.dailyStreak + 1 : 1;
  const rewardCoins = getDailyRewardCoins(nextStreak - 1);
  const nextCoins = profile.coins + rewardCoins;
  const nextStats = {
    ...profile.stats,
    totalCoinsEarned: profile.stats.totalCoinsEarned + rewardCoins,
  };

  const updatedProfile: PlayerProfile = {
    ...profile,
    coins: nextCoins,
    dailyStreak: nextStreak,
    lastDailyClaim: today,
    stats: nextStats,
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'players', profile.uid), {
    coins: nextCoins,
    dailyStreak: nextStreak,
    lastDailyClaim: today,
    stats: nextStats,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    cacheProfileLocally(updatedProfile);
    return { profile: updatedProfile, rewardCoins };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${profile.uid}`);
  }
}

export function subscribeTop15Leaderboard(
  category: 'highestLevel' | 'highestScore',
  onUpdate: (entries: LeaderboardEntry[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'leaderboard';
  const minThreshold = category === 'highestLevel' ? 1 : 0;
  const q = query(
    collection(db, path),
    where(category, '>=', minThreshold),
    orderBy(category, 'desc'),
    limit(15)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: LeaderboardEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          username: String(data.username ?? 'Racer'),
          photoURL: sanitizePhotoUrl(data.photoURL),
          highestLevel: Number(data.highestLevel ?? 1),
          highestScore: Number(data.highestScore ?? 0),
          bestDistance: Number(data.bestDistance ?? 0),
          selectedCar: VALID_CAR_IDS.includes(data.selectedCar as CarId)
            ? (data.selectedCar as CarId)
            : 'civic_pulse',
          isPublic: true,
        };
      });
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
