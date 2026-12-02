import { soundEngine } from './audio';
import { drawEnemyVehicle, drawPlayerCar } from './carRenderer';
import {
  computeCarStats,
  getLevelConfig,
  MIN_NITRO_PERCENT_TO_ACTIVATE,
  MIN_ROCKETS_TO_FIRE,
} from './cars';
import {
  CarDefinition,
  CarUpgrades,
  ComputedCarStats,
  EnemyVehicle,
  EnemyVehicleType,
  FloatingPopup,
  GameHudSnapshot,
  HomingRocket,
  LevelConfig,
  Particle,
  RoadPickup,
  RunSummary,
} from './types';

export const CANVAS_WIDTH = 420;
export const CANVAS_HEIGHT = 740;
const ROAD_LEFT = 42;
const ROAD_RIGHT = 378;
const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT;
const LANE_COUNT = 4;
const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT;

function laneCenter(lane: number): number {
  return ROAD_LEFT + LANE_WIDTH * (lane + 0.5);
}

interface EnemySpec {
  type: EnemyVehicleType;
  width: number;
  height: number;
  speedMult: number;
  baseDamage: number;
  scoreValue: number;
  coinReward: number;
  colors: [string, string][];
}

const ENEMY_SPECS: EnemySpec[] = [
  {
    type: 'sedan',
    width: 44,
    height: 78,
    speedMult: 0.95,
    baseDamage: 10,
    scoreValue: 160,
    coinReward: 20,
    colors: [
      ['#64748B', '#94A3B8'],
      ['#3B82F6', '#60A5FA'],
      ['#14B8A6', '#5EEAD4'],
    ],
  },
  {
    type: 'sports',
    width: 44,
    height: 82,
    speedMult: 1.32,
    baseDamage: 25,
    scoreValue: 260,
    coinReward: 30,
    colors: [
      ['#F97316', '#FDBA74'],
      ['#EC4899', '#F472B6'],
      ['#EAB308', '#FDE047'],
    ],
  },
  {
    type: 'van',
    width: 48,
    height: 92,
    speedMult: 0.85,
    baseDamage: 25,
    scoreValue: 220,
    coinReward: 25,
    colors: [
      ['#CBD5E1', '#F8FAFC'],
      ['#475569', '#94A3B8'],
    ],
  },
  {
    type: 'racing',
    width: 44,
    height: 84,
    speedMult: 1.48,
    baseDamage: 25,
    scoreValue: 320,
    coinReward: 35,
    colors: [
      ['#EF4444', '#FCA5A5'],
      ['#06B6D4', '#67E8F9'],
    ],
  },
  {
    type: 'truck',
    width: 54,
    height: 122,
    speedMult: 0.72,
    baseDamage: 40,
    scoreValue: 340,
    coinReward: 40,
    colors: [
      ['#92400E', '#D97706'],
      ['#334155', '#64748B'],
    ],
  },
  {
    type: 'bus',
    width: 56,
    height: 144,
    speedMult: 0.66,
    baseDamage: 40,
    scoreValue: 380,
    coinReward: 45,
    colors: [
      ['#B45309', '#F59E0B'],
      ['#1D4ED8', '#60A5FA'],
    ],
  },
  {
    type: 'heavy',
    width: 58,
    height: 136,
    speedMult: 0.62,
    baseDamage: 40,
    scoreValue: 450,
    coinReward: 55,
    colors: [
      ['#3F3F46', '#71717A'],
      ['#450A0A', '#991B1B'],
    ],
  },
];

export interface InputState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  dragTargetX: number | null;
}

export interface RacingEngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onRunComplete: (summary: RunSummary) => void;
}

export class RacingEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private car: CarDefinition;
  private stats: ComputedCarStats;
  private levelConfig: LevelConfig;
  private callbacks: RacingEngineCallbacks;
  private prevBestScore: number;
  private prevBestDistance: number;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private paused = false;
  private destroyed = false;
  private runPhase: 'active' | 'exploding' | 'finishing' | 'ended' = 'active';
  private phaseTimer = 0;
  private elapsedTime = 0;
  private hudEmitTimer = 0;

  // Player state
  private playerX = CANVAS_WIDTH / 2;
  private playerY = CANVAS_HEIGHT - 135;
  private playerVx = 0;
  private playerTilt = 0;
  private readonly playerW = 46;
  private readonly playerH = 84;
  private health = 100;
  private invulnTimer = 0;

  // Speed & distance
  private currentSpeedKmh = 140;
  private roadScrollY = 0;
  private distance = 0;
  private score = 0;
  private coinsCollected = 0;
  private destroyedCount = 0;
  private nearMissCount = 0;
  private nitroUses = 0;
  private rocketsFired = 0;

  // Nitro & Rockets
  private nitro = 35;
  private nitroActive = false;
  private rockets = 0;

  // Entities
  private nextEntityId = 1;
  private enemies: EnemyVehicle[] = [];
  private pickups: RoadPickup[] = [];
  private homingRockets: HomingRocket[] = [];
  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];

  // Spawners & FX
  private enemySpawnTimer = 0.5;
  private pickupSpawnTimer = 0.7;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private flashAlpha = 0;
  private flashColor = '#FFFFFF';

  public input: InputState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    dragTargetX: null,
  };

  constructor(
    canvas: HTMLCanvasElement,
    car: CarDefinition,
    upgrades: CarUpgrades,
    level: number,
    startingRockets: number,
    prevBestScore: number,
    prevBestDistance: number,
    callbacks: RacingEngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D rendering context');
    }
    this.ctx = context;
    this.car = car;
    this.stats = computeCarStats(car, upgrades);
    this.levelConfig = getLevelConfig(level);
    this.callbacks = callbacks;
    this.prevBestScore = prevBestScore;
    this.prevBestDistance = prevBestDistance;

    this.health = this.stats.maxHealth;
    this.nitro = Math.min(this.stats.nitroCapacity, 35);
    this.rockets = Math.min(this.stats.rocketCapacity, Math.max(0, startingRockets));
    this.currentSpeedKmh = Math.round(this.stats.maxSpeed * 0.58);

    this.setupHighDpi();
  }

  private setupHighDpi(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CANVAS_WIDTH * dpr;
    this.canvas.height = CANVAS_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public start(): void {
    this.paused = false;
    this.lastTimestamp = performance.now();
    soundEngine.startDrivingAudio();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public pause(): void {
    this.paused = true;
    soundEngine.stopDrivingAudio();
  }

  public resume(): void {
    if (this.destroyed || this.runPhase === 'ended') return;
    this.paused = false;
    this.lastTimestamp = performance.now();
    soundEngine.startDrivingAudio();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    soundEngine.stopDrivingAudio();
  }

  public triggerNitro(): boolean {
    if (this.paused || this.runPhase !== 'active') return false;
    if (this.nitroActive) {
      this.nitroActive = false;
      return true;
    }
    const nitroPct = (this.nitro / this.stats.nitroCapacity) * 100;
    if (nitroPct < MIN_NITRO_PERCENT_TO_ACTIVATE) {
      return false;
    }
    this.nitroActive = true;
    this.nitroUses += 1;
    soundEngine.playNitro();
    this.addPopup(this.playerX, this.playerY - 56, 'NITRO BOOST!', '#38BDF8');
    this.emitHud();
    return true;
  }

  public fireRocket(): boolean {
    if (this.paused || this.runPhase !== 'active') return false;
    if (this.rockets < MIN_ROCKETS_TO_FIRE) return false;

    this.rockets -= 1;
    this.rocketsFired += 1;

    // Acquire nearest enemy vehicle ahead of player
    let nearest: EnemyVehicle | null = null;
    let bestDist = Infinity;
    for (const enemy of this.enemies) {
      if (enemy.y < this.playerY - 10) {
        const dx = enemy.x - this.playerX;
        const dy = enemy.y - this.playerY;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = enemy;
        }
      }
    }

    this.homingRockets.push({
      id: this.nextEntityId++,
      x: this.playerX,
      y: this.playerY - this.playerH * 0.45,
      vx: 0,
      vy: -620,
      angle: -Math.PI / 2,
      targetId: nearest ? nearest.id : null,
      life: 2.8,
    });

    // Launch muzzle smoke
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: this.playerX + (Math.random() - 0.5) * 12,
        y: this.playerY - this.playerH * 0.4,
        vx: (Math.random() - 0.5) * 70,
        vy: 30 + Math.random() * 60,
        size: 4 + Math.random() * 6,
        color: i % 2 === 0 ? '#FB923C' : '#94A3B8',
        alpha: 0.9,
        life: 0.35,
        maxLife: 0.35,
        kind: i % 2 === 0 ? 'fire' : 'smoke',
      });
    }

    soundEngine.playRocketLaunch();
    this.shake(0.14, 4);
    this.emitHud();
    return true;
  }

  private loop = (timestamp: number): void => {
    if (this.destroyed) return;
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(rawDt, 0.05);

    if (!this.paused) {
      this.update(dt);
    }
    this.render();

    if (this.runPhase !== 'ended') {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number): void {
    this.elapsedTime += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    // Handle post-crash explosion sequence
    if (this.runPhase === 'exploding') {
      this.phaseTimer -= dt;
      this.currentSpeedKmh = Math.max(0, this.currentSpeedKmh - 260 * dt);
      this.roadScrollY += this.currentSpeedKmh * 2.4 * dt;
      this.updateParticles(dt);
      this.updatePopups(dt);
      if (this.phaseTimer <= 0) {
        this.finishRun('crashed');
      }
      return;
    }

    // Handle finish-line celebration sequence
    if (this.runPhase === 'finishing') {
      this.phaseTimer -= dt;
      this.roadScrollY += this.currentSpeedKmh * 2.5 * dt;
      this.playerY = Math.max(120, this.playerY - 220 * dt);
      this.updateParticles(dt);
      this.updatePopups(dt);
      if (this.phaseTimer <= 0) {
        this.finishRun('completed');
      }
      return;
    }

    // --- ACTIVE GAMEPLAY ---
    // 1. Nitro consumption & target speed
    if (this.nitroActive) {
      const drainRate = 26; // units per second
      this.nitro = Math.max(0, this.nitro - drainRate * dt);
      if (this.nitro <= 0.1) {
        this.nitro = 0;
        this.nitroActive = false;
      }
    }

    const cruiseSpeed = this.stats.maxSpeed * 0.64;
    const minSpeed = 95;
    let targetSpeed = cruiseSpeed;
    if (this.nitroActive) {
      targetSpeed = this.stats.maxSpeed * 1.48;
    } else if (this.input.accelerate) {
      targetSpeed = this.stats.maxSpeed;
    } else if (this.input.brake) {
      targetSpeed = minSpeed;
    }

    const accelRate = (120 + this.stats.acceleration * 2.6) * (this.nitroActive ? 1.8 : 1);
    const decelRate = this.input.brake ? 360 : 180;
    if (this.currentSpeedKmh < targetSpeed) {
      this.currentSpeedKmh = Math.min(targetSpeed, this.currentSpeedKmh + accelRate * dt);
    } else {
      this.currentSpeedKmh = Math.max(targetSpeed, this.currentSpeedKmh - decelRate * dt);
    }

    const speedRatio = Math.max(0, Math.min(1, this.currentSpeedKmh / this.stats.maxSpeed));
    soundEngine.updateEnginePitch(speedRatio, this.nitroActive);

    // Subtle vertical lunge with speed
    const desiredY =
      CANVAS_HEIGHT - 132 - (this.nitroActive ? 28 : this.input.accelerate ? 12 : this.input.brake ? -14 : 0);
    this.playerY += (desiredY - this.playerY) * Math.min(1, dt * 6);

    // 2. Smooth horizontal steering
    const maxSteerSpeed = 250 + this.stats.handling * 2.8;
    let steerDir = 0;
    if (this.input.left) steerDir -= 1;
    if (this.input.right) steerDir += 1;

    if (steerDir !== 0) {
      const targetVx = steerDir * maxSteerSpeed;
      this.playerVx += (targetVx - this.playerVx) * Math.min(1, dt * 14);
    } else if (this.input.dragTargetX !== null) {
      const diff = this.input.dragTargetX - this.playerX;
      const targetVx = Math.max(-maxSteerSpeed, Math.min(maxSteerSpeed, diff * 10));
      this.playerVx += (targetVx - this.playerVx) * Math.min(1, dt * 16);
    } else {
      this.playerVx *= Math.pow(0.001, dt);
    }

    this.playerX += this.playerVx * dt;
    const minX = ROAD_LEFT + this.playerW * 0.56;
    const maxX = ROAD_RIGHT - this.playerW * 0.56;
    if (this.playerX < minX) {
      this.playerX = minX;
      this.playerVx = Math.max(0, this.playerVx);
    } else if (this.playerX > maxX) {
      this.playerX = maxX;
      this.playerVx = Math.min(0, this.playerVx);
    }
    this.playerTilt = (this.playerVx / maxSteerSpeed) * 0.16;

    // 3. Distance, Road Scroll & Score
    const roadSpeedPx = this.currentSpeedKmh * 3.15;
    this.roadScrollY = (this.roadScrollY + roadSpeedPx * dt) % 120;

    const metersDelta = this.currentSpeedKmh * 0.19 * dt;
    this.distance += metersDelta;
    const scoreMult = this.nitroActive ? 2.0 : 1.0;
    this.score += metersDelta * 2.2 * scoreMult;

    // Nitro exhaust particles
    if (this.nitroActive && Math.random() < 0.85) {
      this.particles.push({
        x: this.playerX + (Math.random() > 0.5 ? -10 : 10),
        y: this.playerY + this.playerH * 0.48,
        vx: (Math.random() - 0.5) * 35,
        vy: 180 + Math.random() * 140,
        size: 3 + Math.random() * 4,
        color: Math.random() > 0.35 ? '#38BDF8' : '#E0F2FE',
        alpha: 0.85,
        life: 0.22,
        maxLife: 0.22,
        kind: 'nitro',
      });
    }

    // Damage smoke/fire particles when hull is low
    const healthPct = (this.health / this.stats.maxHealth) * 100;
    if (healthPct < 48 && Math.random() < 0.35) {
      this.particles.push({
        x: this.playerX + (Math.random() - 0.5) * 16,
        y: this.playerY - this.playerH * 0.2,
        vx: (Math.random() - 0.5) * 28,
        vy: 90 + Math.random() * 60,
        size: 5 + Math.random() * 6,
        color: healthPct < 24 && Math.random() < 0.45 ? '#F97316' : '#64748B',
        alpha: 0.65,
        life: 0.45,
        maxLife: 0.45,
        kind: healthPct < 24 ? 'fire' : 'smoke',
      });
    }

    // 4. Spawn enemies & pickups
    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer <= 0) {
      this.spawnEnemy();
      const variance = 0.78 + Math.random() * 0.44;
      this.enemySpawnTimer = this.levelConfig.spawnInterval * variance;
    }

    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0) {
      this.spawnPickup();
      this.pickupSpawnTimer = 0.72 + Math.random() * 0.58;
    }

    // 5. Update Enemies & Collisions
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitCooldown > 0) e.hitCooldown -= dt;

      // Enemy moves downward relative to the player's rushing speed
      const relativeDy = (roadSpeedPx * 0.62 + e.speed) * dt;
      e.y += relativeDy;

      // Occasional lane changing for sports/racing/sedan
      if (e.targetLane !== e.lane) {
        const targetX = laneCenter(e.targetLane);
        const dx = targetX - e.x;
        const move = Math.sign(dx) * Math.min(Math.abs(dx), 140 * dt);
        e.x += move;
        if (Math.abs(targetX - e.x) < 1.5) {
          e.x = targetX;
          e.lane = e.targetLane;
        }
      } else if (e.laneChangeTimer > 0) {
        e.laneChangeTimer -= dt;
        if (e.laneChangeTimer <= 0 && e.y > 40 && e.y < this.playerY - 190) {
          const candidateLanes = [e.lane - 1, e.lane + 1].filter(
            (l) => l >= 0 && l < LANE_COUNT
          );
          const safeLane = candidateLanes.find(
            (lane) =>
              !this.enemies.some(
                (other) =>
                  other.id !== e.id &&
                  (other.lane === lane || other.targetLane === lane) &&
                  Math.abs(other.y - e.y) < 170
              )
          );
          if (safeLane !== undefined) {
            e.targetLane = safeLane;
          }
        }
      }

      // Near-miss bonus check
      if (!e.nearMissed && e.y > this.playerY + 18 && e.y < this.playerY + 95) {
        const horizGap = Math.abs(e.x - this.playerX) - (e.width + this.playerW) * 0.5;
        if (horizGap > 0 && horizGap < 26 && this.currentSpeedKmh > 140) {
          e.nearMissed = true;
          this.nearMissCount += 1;
          this.score += 75;
          this.coinsCollected += 5;
          soundEngine.playNearMiss();
          this.addPopup(this.playerX, this.playerY - 48, 'NEAR MISS +5', '#FACC15');
        }
      }

      // AABB collision with player
      const hitW = (this.playerW + e.width) * 0.42;
      const hitH = (this.playerH + e.height) * 0.43;
      if (
        Math.abs(this.playerX - e.x) < hitW &&
        Math.abs(this.playerY - e.y) < hitH &&
        e.hitCooldown <= 0
      ) {
        e.hitCooldown = 0.65;
        this.handlePlayerCollision(e);
      }

      if (e.y > CANVAS_HEIGHT + 160) {
        this.enemies.splice(i, 1);
      }
    }

    // 6. Update Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.phase += dt * 5;
      p.y += roadSpeedPx * 0.85 * dt;

      const dx = this.playerX - p.x;
      const dy = this.playerY - p.y;
      if (Math.hypot(dx, dy) < p.radius + 28) {
        this.collectPickup(p);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.y > CANVAS_HEIGHT + 50) {
        this.pickups.splice(i, 1);
      }
    }

    // 7. Update Homing Rockets
    for (let i = this.homingRockets.length - 1; i >= 0; i--) {
      const r = this.homingRockets[i];
      r.life -= dt;

      // Track target or re-acquire nearest enemy ahead
      let target = this.enemies.find((e) => e.id === r.targetId) ?? null;
      if (!target || target.y > r.y + 30) {
        let bestDist = Infinity;
        for (const e of this.enemies) {
          if (e.y < r.y + 20) {
            const d = Math.hypot(e.x - r.x, e.y - r.y);
            if (d < bestDist) {
              bestDist = d;
              target = e;
            }
          }
        }
        r.targetId = target ? target.id : null;
      }

      const rocketSpeed = 720;
      if (target) {
        const dx = target.x - r.x;
        const dy = target.y - r.y;
        const desiredAngle = Math.atan2(dy, dx);
        const speedVecX = Math.cos(desiredAngle) * rocketSpeed;
        const speedVecY = Math.sin(desiredAngle) * rocketSpeed;
        r.vx += (speedVecX - r.vx) * Math.min(1, dt * 11);
        r.vy += (speedVecY - r.vy) * Math.min(1, dt * 11);
        r.angle = Math.atan2(r.vy, r.vx);
      }

      r.x += r.vx * dt;
      r.y += r.vy * dt;

      // Rocket smoke & exhaust trail
      this.particles.push({
        x: r.x - Math.cos(r.angle) * 12,
        y: r.y - Math.sin(r.angle) * 12,
        vx: (Math.random() - 0.5) * 28,
        vy: 60 + Math.random() * 40,
        size: 3 + Math.random() * 4,
        color: Math.random() > 0.4 ? '#F97316' : '#CBD5E1',
        alpha: 0.85,
        life: 0.25,
        maxLife: 0.25,
        kind: Math.random() > 0.4 ? 'fire' : 'smoke',
      });

      // Check rocket collision against ALL enemies
      let hitIndex = -1;
      for (let j = 0; j < this.enemies.length; j++) {
        const e = this.enemies[j];
        if (Math.abs(r.x - e.x) < e.width * 0.62 && Math.abs(r.y - e.y) < e.height * 0.58) {
          hitIndex = j;
          break;
        }
      }

      if (hitIndex !== -1) {
        const victim = this.enemies[hitIndex];
        this.enemies.splice(hitIndex, 1);
        this.homingRockets.splice(i, 1);

        this.destroyedCount += 1;
        this.score += victim.scoreValue;
        this.coinsCollected += victim.coinReward;
        this.spawnExplosion(victim.x, victim.y, false);
        soundEngine.playExplosion(false);
        this.shake(0.24, 8);
        this.addPopup(
          victim.x,
          victim.y - 12,
          `BOOM! +${victim.coinReward} COINS`,
          '#FB923C'
        );
        continue;
      }

      if (r.life <= 0 || r.y < -60) {
        this.homingRockets.splice(i, 1);
      }
    }

    // 8. Update particles & floating popups
    this.updateParticles(dt);
    this.updatePopups(dt);

    // 9. Check level distance completion
    if (this.distance >= this.levelConfig.targetDistance) {
      this.distance = this.levelConfig.targetDistance;
      this.runPhase = 'finishing';
      this.phaseTimer = 1.05;
      this.nitroActive = false;
      soundEngine.playLevelComplete();
      this.addPopup(
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT * 0.42,
        `LEVEL ${this.levelConfig.level} CLEARED!`,
        '#10B981'
      );
      this.emitHud();
      return;
    }

    // Emit HUD snapshot at ~18 Hz for ultra-low React overhead while staying silky responsive
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.055) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private handlePlayerCollision(enemy: EnemyVehicle): void {
    if (this.invulnTimer > 0) return;

    // Determine impact severity: glancing side-swipe vs direct collision + enemy vehicle class
    const overlapX = Math.abs(this.playerX - enemy.x);
    const isGlancing = overlapX > (this.playerW + enemy.width) * 0.34;
    let rawDamage = enemy.baseDamage;
    if (isGlancing && rawDamage > 10) {
      rawDamage = rawDamage === 40 ? 25 : 10;
    }

    // Apply car Armor mitigation (always at least 5 damage)
    const mitigatedDamage = Math.max(
      5,
      Math.round(rawDamage * (1 - this.stats.armor / 100))
    );

    this.health = Math.max(0, this.health - mitigatedDamage);
    this.invulnTimer = 0.85;
    this.currentSpeedKmh = Math.max(95, this.currentSpeedKmh * 0.68);
    this.nitroActive = false;

    // Push player sideways away from enemy
    const pushDir = this.playerX >= enemy.x ? 1 : -1;
    this.playerVx = pushDir * 240;

    // Metallic crash sparks
    const contactX = (this.playerX + enemy.x) / 2;
    const contactY = (this.playerY + enemy.y) / 2;
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 200;
      this.particles.push({
        x: contactX,
        y: contactY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 3.5,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#FACC15' : '#F97316',
        alpha: 1,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        kind: 'spark',
      });
    }

    this.flashColor = '#EF4444';
    this.flashAlpha = 0.32;
    this.shake(0.28, rawDamage >= 40 ? 11 : rawDamage >= 25 ? 8 : 5);
    this.addPopup(this.playerX, this.playerY - 46, `-${mitigatedDamage} HP`, '#F87171');
    soundEngine.playCollision(mitigatedDamage);

    if (this.health <= 0) {
      this.runPhase = 'exploding';
      this.phaseTimer = 1.15;
      this.spawnExplosion(this.playerX, this.playerY, true);
      soundEngine.playExplosion(true);
      this.shake(0.55, 15);
      this.flashColor = '#FB923C';
      this.flashAlpha = 0.55;
    }

    this.emitHud();
  }

  private collectPickup(pickup: RoadPickup): void {
    if (pickup.type === 'coin') {
      this.coinsCollected += pickup.value;
      this.score += 30;
      soundEngine.playCoin();
      this.addPopup(pickup.x, pickup.y - 14, `+${pickup.value}`, '#FACC15');
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.particles.push({
          x: pickup.x,
          y: pickup.y,
          vx: Math.cos(a) * 90,
          vy: Math.sin(a) * 90,
          size: 3,
          color: '#FDE047',
          alpha: 1,
          life: 0.28,
          maxLife: 0.28,
          kind: 'spark',
        });
      }
    } else if (pickup.type === 'nitro') {
      this.nitro = Math.min(this.stats.nitroCapacity, this.nitro + pickup.value);
      this.score += 45;
      soundEngine.playPickup();
      this.addPopup(pickup.x, pickup.y - 14, `+NITRO`, '#38BDF8');
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        this.particles.push({
          x: pickup.x,
          y: pickup.y,
          vx: Math.cos(a) * 110,
          vy: Math.sin(a) * 110,
          size: 3.5,
          color: '#38BDF8',
          alpha: 1,
          life: 0.3,
          maxLife: 0.3,
          kind: 'nitro',
        });
      }
    } else if (pickup.type === 'rocket') {
      const before = this.rockets;
      this.rockets = Math.min(this.stats.rocketCapacity, this.rockets + 1);
      this.score += 60;
      soundEngine.playPickup();
      const label =
        before < MIN_ROCKETS_TO_FIRE && this.rockets >= MIN_ROCKETS_TO_FIRE
          ? 'LAUNCHER ARMED!'
          : `+1 ROCKET (${this.rockets})`;
      this.addPopup(pickup.x, pickup.y - 16, label, '#FB923C');
    }
    this.emitHud();
  }

  private spawnEnemy(): void {
    // Check which lanes are blocked near the top so we NEVER create an impossible 4-lane wall
    const blockedLanes = new Set<number>();
    for (const e of this.enemies) {
      if (e.y < 195) {
        blockedLanes.add(e.lane);
        blockedLanes.add(e.targetLane);
      }
    }
    if (blockedLanes.size >= LANE_COUNT - 1) return;

    const freeLanes: number[] = [];
    for (let l = 0; l < LANE_COUNT; l++) {
      if (!blockedLanes.has(l)) freeLanes.push(l);
    }
    if (freeLanes.length === 0) return;

    const lane = freeLanes[Math.floor(Math.random() * freeLanes.length)];

    // Unlock heavier/faster vehicle weights smoothly with level
    const lvl = this.levelConfig.level;
    const weights = [
      28, // sedan
      16 + Math.min(12, lvl), // sports
      16, // van
      8 + Math.min(14, lvl * 1.4), // racing
      12 + Math.min(8, lvl * 0.6), // truck
      9 + Math.min(6, lvl * 0.5), // bus
      6 + Math.min(10, lvl * 0.8), // heavy
    ];
    const totalW = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * totalW;
    let spec = ENEMY_SPECS[0];
    for (let i = 0; i < ENEMY_SPECS.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        spec = ENEMY_SPECS[i];
        break;
      }
    }

    const palette = spec.colors[Math.floor(Math.random() * spec.colors.length)];
    const canChangeLane =
      (spec.type === 'sports' || spec.type === 'racing' || spec.type === 'sedan') &&
      Math.random() < this.levelConfig.laneChangeChance;

    this.enemies.push({
      id: this.nextEntityId++,
      type: spec.type,
      lane,
      targetLane: lane,
      x: laneCenter(lane),
      y: -spec.height * 0.7 - 20,
      width: spec.width,
      height: spec.height,
      speed: this.levelConfig.baseTrafficSpeed * spec.speedMult,
      color: palette[0],
      accent: palette[1],
      baseDamage: spec.baseDamage,
      scoreValue: spec.scoreValue,
      coinReward: spec.coinReward,
      laneChangeTimer: canChangeLane ? 0.65 + Math.random() * 0.8 : -1,
      nearMissed: false,
      hitCooldown: 0,
    });
  }

  private spawnPickup(): void {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const x = laneCenter(lane);

    // Avoid spawning directly inside an enemy at top
    const overlapping = this.enemies.some(
      (e) => Math.abs(e.x - x) < 38 && e.y < 110
    );
    if (overlapping) return;

    const roll = Math.random();
    if (roll < 0.58) {
      // Spawn a satisfying 3-coin line!
      const count = Math.random() < 0.55 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        this.pickups.push({
          id: this.nextEntityId++,
          type: 'coin',
          x,
          y: -30 - i * 44,
          radius: 13,
          value: 10,
          phase: i * 0.6,
          collected: false,
        });
      }
    } else if (roll < 0.79) {
      this.pickups.push({
        id: this.nextEntityId++,
        type: 'nitro',
        x,
        y: -36,
        radius: 15,
        value: 28,
        phase: 0,
        collected: false,
      });
    } else {
      this.pickups.push({
        id: this.nextEntityId++,
        type: 'rocket',
        x,
        y: -36,
        radius: 16,
        value: 1,
        phase: 0,
        collected: false,
      });
    }
  }

  private spawnExplosion(x: number, y: number, massive: boolean): void {
    // Expanding shockwave ring
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: massive ? 16 : 10,
      color: '#FDBA74',
      alpha: 0.95,
      life: massive ? 0.5 : 0.36,
      maxLife: massive ? 0.5 : 0.36,
      kind: 'shockwave',
    });

    const count = massive ? 48 : 28;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (massive ? 70 : 50) + Math.random() * (massive ? 260 : 180);
      const isSmoke = i % 3 === 0;
      const isDebris = i % 5 === 0;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: isSmoke ? 9 + Math.random() * 12 : isDebris ? 4 + Math.random() * 5 : 5 + Math.random() * 9,
        color: isSmoke
          ? '#475569'
          : isDebris
          ? '#E2E8F0'
          : Math.random() > 0.4
          ? '#F97316'
          : '#FACC15',
        alpha: 1,
        life: (massive ? 0.6 : 0.38) + Math.random() * 0.35,
        maxLife: massive ? 0.95 : 0.72,
        kind: isSmoke ? 'smoke' : isDebris ? 'debris' : 'fire',
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'shockwave') {
        pt.size += 210 * dt;
      } else if (pt.kind === 'smoke') {
        pt.size += 14 * dt;
        pt.vx *= 0.96;
        pt.vy *= 0.96;
      }
    }
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({
      id: this.nextEntityId++,
      x: Math.max(66, Math.min(CANVAS_WIDTH - 66, x)),
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= 44 * dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  private shake(duration: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private getMissionProgress(): { progress: number; completed: boolean } {
    const m = this.levelConfig.mission;
    let progress = 0;
    if (m.type === 'collect_coins') progress = this.coinsCollected;
    else if (m.type === 'destroy_vehicles') progress = this.destroyedCount;
    else if (m.type === 'near_misses') progress = this.nearMissCount;
    else if (m.type === 'use_nitro') progress = this.nitroUses;
    else if (m.type === 'survive_hp') {
      progress = Math.round((this.health / this.stats.maxHealth) * 100);
    }
    const completed = progress >= m.target;
    return { progress, completed };
  }

  private emitHud(): void {
    const healthPct = Math.round((this.health / this.stats.maxHealth) * 100);
    const nitroPct = Math.round((this.nitro / this.stats.nitroCapacity) * 100);
    const { progress, completed } = this.getMissionProgress();

    this.callbacks.onHudUpdate({
      health: Math.ceil(this.health),
      maxHealth: this.stats.maxHealth,
      healthPercent: healthPct,
      nitro: Math.round(this.nitro),
      nitroCapacity: this.stats.nitroCapacity,
      nitroPercent: nitroPct,
      nitroActive: this.nitroActive,
      nitroReady: nitroPct >= MIN_NITRO_PERCENT_TO_ACTIVATE,
      rockets: this.rockets,
      rocketCapacity: this.stats.rocketCapacity,
      rocketReady: this.rockets >= MIN_ROCKETS_TO_FIRE,
      minRocketsRequired: MIN_ROCKETS_TO_FIRE,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      targetDistance: this.levelConfig.targetDistance,
      coins: this.coinsCollected,
      speedKmh: Math.round(this.currentSpeedKmh),
      level: this.levelConfig.level,
      zoneName: this.levelConfig.zoneName,
      missionLabel: this.levelConfig.mission.label,
      missionProgress: progress,
      missionTarget: this.levelConfig.mission.target,
      missionCompleted: completed,
      destroyedCount: this.destroyedCount,
      nearMissCount: this.nearMissCount,
    });
  }

  private finishRun(outcome: 'completed' | 'crashed'): void {
    this.runPhase = 'ended';
    soundEngine.stopDrivingAudio();
    const { completed: missionCompleted } = this.getMissionProgress();
    const finalMissionSuccess = outcome === 'completed' && missionCompleted;
    const levelRewardCoins = outcome === 'completed' ? this.levelConfig.completionReward : 0;
    const missionBonusCoins = finalMissionSuccess ? this.levelConfig.mission.bonusCoins : 0;
    const finalScore = Math.floor(this.score) + (outcome === 'completed' ? this.levelConfig.level * 500 : 0);
    const finalDist = Math.floor(this.distance);

    this.callbacks.onRunComplete({
      outcome,
      level: this.levelConfig.level,
      score: finalScore,
      distance: finalDist,
      targetDistance: this.levelConfig.targetDistance,
      coinsCollected: this.coinsCollected,
      levelRewardCoins,
      missionBonusCoins,
      totalCoinsEarned: this.coinsCollected + levelRewardCoins + missionBonusCoins,
      missionCompleted: finalMissionSuccess,
      missionLabel: this.levelConfig.mission.label,
      destroyedCount: this.destroyedCount,
      rocketsFired: this.rocketsFired,
      remainingRockets: this.rockets,
      isNewBestScore: finalScore > this.prevBestScore,
      isNewBestDistance: finalDist > this.prevBestDistance,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    // Camera shake offset
    if (this.shakeTime > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.35);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // 1. Outer roadside shoulders & dark urban borders
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Passing roadside light pylons
    const pylonSpacing = 148;
    const pylonOffset = (this.roadScrollY * 1.2) % pylonSpacing;
    for (let py = pylonOffset - pylonSpacing; py < CANVAS_HEIGHT + pylonSpacing; py += pylonSpacing) {
      // Left glow
      const lGlow = ctx.createRadialGradient(22, py, 2, 22, py, 34);
      lGlow.addColorStop(0, `${this.levelConfig.accentHue}66`);
      lGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lGlow;
      ctx.fillRect(0, py - 34, 58, 68);

      // Right glow
      const rGlow = ctx.createRadialGradient(CANVAS_WIDTH - 22, py, 2, CANVAS_WIDTH - 22, py, 34);
      rGlow.addColorStop(0, `${this.levelConfig.accentHue}66`);
      rGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rGlow;
      ctx.fillRect(CANVAS_WIDTH - 58, py - 34, 58, 68);
    }

    // 2. Main asphalt highway surface
    const roadGrad = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_RIGHT, 0);
    roadGrad.addColorStop(0, '#0E1523');
    roadGrad.addColorStop(0.5, this.levelConfig.roadTint);
    roadGrad.addColorStop(1, '#0E1523');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, CANVAS_HEIGHT);

    // Asphalt curb strips (alternating rumble blocks)
    const blockH = 30;
    const curbOff = Math.floor(this.roadScrollY % (blockH * 2));
    for (let cy = curbOff - blockH * 2; cy < CANVAS_HEIGHT + blockH; cy += blockH) {
      const alt = Math.floor((cy - curbOff) / blockH) % 2 === 0;
      ctx.fillStyle = alt ? '#1E293B' : this.levelConfig.accentHue;
      ctx.fillRect(ROAD_LEFT - 6, cy, 6, blockH);
      ctx.fillRect(ROAD_RIGHT, cy, 6, blockH);
    }

    // Solid white shoulder lines
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.fillRect(ROAD_LEFT + 2, 0, 2, CANVAS_HEIGHT);
    ctx.fillRect(ROAD_RIGHT - 4, 0, 2, CANVAS_HEIGHT);

    // Moving dashed lane markings (3 interior dividers for 4 lanes)
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 32]);
    ctx.lineDashOffset = -this.roadScrollY;
    for (let l = 1; l < LANE_COUNT; l++) {
      const lx = ROAD_LEFT + l * LANE_WIDTH;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, CANVAS_HEIGHT);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Checkered finish line when approaching target distance (last 120m)
    const remainingMeters = this.levelConfig.targetDistance - this.distance;
    if (remainingMeters < 110) {
      const finishY = this.playerY - remainingMeters * 5.8;
      if (finishY > -40 && finishY < CANVAS_HEIGHT + 40) {
        const sq = 16;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < Math.ceil(ROAD_WIDTH / sq); c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#090D16';
            ctx.fillRect(ROAD_LEFT + c * sq, finishY + r * sq, sq, sq);
          }
        }
      }
    }

    // 3. Draw Pickups (Coins, Nitro, Rockets)
    for (const p of this.pickups) {
      this.drawPickup(ctx, p);
    }

    // 4. Draw Enemy Vehicles
    for (const enemy of this.enemies) {
      drawEnemyVehicle(ctx, enemy, this.elapsedTime);
    }

    // 5. Draw Homing Rockets
    for (const rocket of this.homingRockets) {
      this.drawRocket(ctx, rocket);
    }

    // 6. Draw Player Car (hidden after exploding)
    if (this.runPhase !== 'exploding' && this.runPhase !== 'ended') {
      drawPlayerCar(
        ctx,
        this.car,
        this.playerX,
        this.playerY,
        this.playerW,
        this.playerH,
        this.playerTilt,
        this.nitroActive,
        this.rockets >= MIN_ROCKETS_TO_FIRE,
        this.invulnTimer,
        this.elapsedTime
      );
    }

    // 7. Draw Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      if (pt.kind === 'shockwave') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Nitro radial speed-lines & subtle motion-blur vignette
    if (this.nitroActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const sx = i % 2 === 0 ? 12 + (i * 7) % 45 : CANVAS_WIDTH - 12 - ((i * 9) % 45);
        const sy = ((this.elapsedTime * 1100 + i * 97) % (CANVAS_HEIGHT + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 65);
        ctx.stroke();
      }
      const nVignette = ctx.createRadialGradient(
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT / 2,
        140,
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT / 2,
        420
      );
      nVignette.addColorStop(0, 'rgba(14, 165, 233, 0)');
      nVignette.addColorStop(1, 'rgba(14, 165, 233, 0.22)');
      ctx.fillStyle = nVignette;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
    }

    // 9. Floating Score/Coin Popups
    for (const pop of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.font = '700 15px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 10. Impact / Explosion screen flash
    if (this.flashAlpha > 0) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: RoadPickup): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    const bob = Math.sin(p.phase) * 2.5;
    ctx.translate(0, bob);

    if (p.type === 'coin') {
      const spinScale = 0.65 + Math.abs(Math.cos(p.phase * 0.9)) * 0.35;
      ctx.scale(spinScale, 1);
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400E';
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 1);
    } else if (p.type === 'nitro') {
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.roundRect(-11, -15, 22, 30, 6);
      ctx.fill();
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.font = '800 11px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N2O', 0, 1);
    } else if (p.type === 'rocket') {
      ctx.shadowColor = '#F97316';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#9A3412';
      ctx.beginPath();
      ctx.roundRect(-13, -15, 26, 30, 6);
      ctx.fill();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Stylized missile silhouette
      ctx.fillStyle = '#FED7AA';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(5, -2);
      ctx.lineTo(5, 8);
      ctx.lineTo(8, 11);
      ctx.lineTo(-8, 11);
      ctx.lineTo(-5, 8);
      ctx.lineTo(-5, -2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawRocket(ctx: CanvasRenderingContext2D, r: HomingRocket): void {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle + Math.PI / 2);

    ctx.shadowColor = '#F97316';
    ctx.shadowBlur = 16;

    // Warhead tip
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(5, -6);
    ctx.lineTo(-5, -6);
    ctx.closePath();
    ctx.fill();

    // Missile fuselage
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-4, -6, 8, 16);

    // Stabilizer fins
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.lineTo(-9, 12);
    ctx.lineTo(-4, 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(9, 12);
    ctx.lineTo(4, 10);
    ctx.closePath();
    ctx.fill();

    // Thruster flame
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-3, 10);
    ctx.lineTo(0, 20 + Math.random() * 6);
    ctx.lineTo(3, 10);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
