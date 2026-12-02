/**
 * Security Rules Specification Test Harness for Nitro Fury: Highway Battle.
 * Verifies that all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED
 * against firestore.rules when run with the Firebase Rules Unit Testing emulator suite.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actorUid: string;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Player Create',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'players/userB',
    payload: { uid: 'userB', username: 'Spoofer', coins: 250 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow / Ghost Field Injection',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'players/userA',
    payload: { selectedCar: 'civic_pulse', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Account Creation',
    actorUid: 'userUnverified',
    emailVerified: false,
    operation: 'create',
    path: 'players/userUnverified',
    payload: { uid: 'userUnverified', username: 'UnverifiedRacer', coins: 250 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Infinite Coin Cheat on Create',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'players/userA',
    payload: { uid: 'userA', username: 'RichCheat', coins: 99999999, currentLevel: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Excessive Coin Jump on Run Update',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'players/userA',
    payload: { coins: 500250, currentLevel: 2, highestLevel: 2 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Level Skipping Cheat (+49 levels in one run)',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'players/userA',
    payload: { currentLevel: 50, highestLevel: 50, coins: 400 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Free Car Purchase Exploit (No Coin Deduction)',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'players/userA',
    payload: {
      coins: 250,
      ownedCars: ['civic_pulse', 'quantum_valkyrie'],
      selectedCar: 'quantum_valkyrie',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid Car Catalog Poisoning',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'players/userA',
    payload: {
      coins: 100,
      ownedCars: ['civic_pulse', 'hacked_tank_999'],
      selectedCar: 'hacked_tank_999',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Spoofed Backdated Timestamp',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'players/userA',
    payload: { selectedCar: 'civic_pulse', updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Desynchronized Leaderboard Score Fabrication',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'leaderboard/userA',
    payload: { highestScore: 99999999, highestLevel: 99 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized Leaderboard Query Scraping (limit > 15)',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'list',
    path: 'leaderboard',
    payload: { queryLimit: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-User Private Player Read',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'get',
    path: 'players/userB',
    expected: 'PERMISSION_DENIED',
  },
];
