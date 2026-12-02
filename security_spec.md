# Nitro Fury: Highway Battle — Firestore Security Specification

## 1. Data Invariants

1. **Private Progression Ownership**: Documents in `/players/{userId}` are readable and writable strictly by the verified authenticated user whose `request.auth.uid == userId`. No user can read, list, or modify another player's wallet, car catalog, or stats.
2. **Global Unique Username Atomicity**: A document in `/usernames/{usernameLower}` can only be created atomically alongside `/players/{userId}` (`existsAfter`), cannot be listed (preventing scraping), and is immutable after creation (`allow update, delete: if false`).
3. **PII-Free Top 15 Leaderboard**: Documents in `/leaderboard/{userId}` contain zero PII (no email, phone, or private wallet data). `allow list` explicitly evaluates `resource.data.isPublic == true && request.query.limit <= 15` so clients cannot scrape more than 15 records or query private rows.
4. **Anti-Cheat Economic & Progression Bounds**:
   - Initial player coins on creation are fixed to `250`, `currentLevel == 1`, `highestLevel == 1`, `ownedCars == ['civic_pulse']`.
   - Run outcomes may only advance `currentLevel` by at most `+1` (or stay equal on crash), never decrease `highestLevel`, `highestScore`, or `bestDistance`, and cap single-run coin gain to `<= 20,000`.
   - Car purchases and stat upgrades MUST strictly decrease `coins` (`incoming().coins < existing().coins`), and purchased cars must be in the static catalog allowlist.
   - Daily login rewards require `incoming().lastDailyClaim != existing().lastDailyClaim` and cap coin gain to `<= 1,000`.
5. **Cross-Collection Atomicity (`getAfter`)**: Every leaderboard creation or update verifies via `getAfter(/databases/$(database)/documents/players/$(userId))` that `highestLevel`, `highestScore`, `bestDistance`, `username`, and `selectedCar` match the player's authoritative document in the same batch.
6. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on write, `createdAt` and `uid` and `playerCode` are immutable, every string enforces a `.size()` bound, and every schema rejects shadow fields via strict `hasOnly`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with `PERMISSION_DENIED`)

1. **Identity Spoofing on Player Create**: Authenticated as `userA`, attempt to create `/players/userB` with `uid: "userB"`.
2. **Ghost / Shadow Field Injection**: Authenticated as `userA`, update `/players/userA` adding `"isAdmin": true` or `"vipOverride": true`.
3. **Unverified Email Write**: Authenticated with `email_verified: false`, attempt to create `/players/userA`.
4. **Infinite Coin Cheat on Create**: Create `/players/userA` with `coins: 99999999`.
5. **Infinite Coin Cheat on Run Update**: Update `/players/userA` jumping `coins` by `+500000` in a single run.
6. **Level Skipping Cheat**: Update `/players/userA` jumping `currentLevel` from `1` to `50` in a single run.
7. **Free Car Exploit**: Update `/players/userA` appending `'quantum_valkyrie'` to `ownedCars` without reducing `coins`.
8. **Invalid Car Catalog Poisoning**: Update `/players/userA` adding `'hacked_tank_999'` to `ownedCars`.
9. **Spoofed Client Timestamp**: Update `/players/userA` with a backdated `updatedAt` instead of `serverTimestamp()`.
10. **Desynchronized Leaderboard Fabrication**: Update `/leaderboard/userA` setting `highestScore: 9999999` without updating `/players/userA` in the same atomic batch.
11. **Oversized Leaderboard Scraping (`limit > 15`)**: Query `/leaderboard` with `limit(100)` or without `where('isPublic', '==', true)`.
12. **PII / Cross-User Read**: Authenticated as `userA`, attempt `get` on `/players/userB` or `list` on `/players` or `/usernames`.
