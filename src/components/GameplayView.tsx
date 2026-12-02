import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Flame,
  Gauge,
  Heart,
  Home,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Target,
  Trophy,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  computeCarStats,
  getCarById,
  getCarUpgrades,
  getLevelConfig,
  MIN_ROCKETS_TO_FIRE,
} from '../game/cars';
import { CANVAS_HEIGHT, CANVAS_WIDTH, RacingEngine } from '../game/RacingEngine';
import {
  AudioSettings,
  GameHudSnapshot,
  PlayerProfile,
  RunSummary,
} from '../game/types';

interface GameplayViewProps {
  profile: PlayerProfile;
  audioSettings: AudioSettings;
  onRunFinished: (summary: RunSummary) => Promise<void>;
  onGoHome: () => void;
  onGoGarage: () => void;
}

export const GameplayView: React.FC<GameplayViewProps> = ({
  profile,
  audioSettings,
  onRunFinished,
  onGoHome,
  onGoGarage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const [runSeed, setRunSeed] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [savingResult, setSavingResult] = useState(false);

  const car = getCarById(profile.selectedCar);
  const upgrades = getCarUpgrades(profile.upgrades, car.id);
  const computedStats = computeCarStats(car, upgrades);
  const activeLevel = profile.currentLevel;
  const levelConfig = getLevelConfig(activeLevel);

  const [hud, setHud] = useState<GameHudSnapshot>(() => ({
    health: computedStats.maxHealth,
    maxHealth: computedStats.maxHealth,
    healthPercent: 100,
    nitro: 35,
    nitroCapacity: computedStats.nitroCapacity,
    nitroPercent: Math.round((35 / computedStats.nitroCapacity) * 100),
    nitroActive: false,
    nitroReady: true,
    rockets: Math.min(computedStats.rocketCapacity, profile.savedRockets),
    rocketCapacity: computedStats.rocketCapacity,
    rocketReady: profile.savedRockets >= MIN_ROCKETS_TO_FIRE,
    minRocketsRequired: MIN_ROCKETS_TO_FIRE,
    score: 0,
    distance: 0,
    targetDistance: levelConfig.targetDistance,
    coins: 0,
    speedKmh: Math.round(computedStats.maxSpeed * 0.58),
    level: activeLevel,
    zoneName: levelConfig.zoneName,
    missionLabel: levelConfig.mission.label,
    missionProgress: 0,
    missionTarget: levelConfig.mission.target,
    missionCompleted: false,
    destroyedCount: 0,
    nearMissCount: 0,
  }));

  const handleRunComplete = useCallback(
    async (summary: RunSummary) => {
      setRunSummary(summary);
      setSavingResult(true);
      try {
        await onRunFinished(summary);
      } finally {
        setSavingResult(false);
      }
    },
    [onRunFinished]
  );

  // Initialize and start RacingEngine whenever runSeed changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsPaused(false);
    setRunSummary(null);

    const engine = new RacingEngine(
      canvas,
      car,
      upgrades,
      profile.currentLevel,
      profile.savedRockets,
      profile.highestScore,
      profile.bestDistance,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onRunComplete: (summary) => {
          void handleRunComplete(summary);
        },
      }
    );

    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally depend on runSeed so restarting or advancing starts a fresh run cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSeed]);

  // Keyboard controls for desktop play & testing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.repeat && (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'KeyP' || e.code === 'Escape')) {
        return;
      }

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engine.input.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engine.input.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        engine.input.accelerate = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engine.input.brake = true;
      } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        engine.triggerNitro();
      } else if (e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Enter') {
        engine.fireRocket();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!runSummary) {
          setIsPaused((prev) => {
            const next = !prev;
            if (next) engine.pause();
            else engine.resume();
            return next;
          });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.input.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.input.right = false;
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') engine.input.accelerate = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') engine.input.brake = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [runSummary]);

  const togglePause = () => {
    const engine = engineRef.current;
    if (!engine || runSummary) return;
    soundEngine.playClick();
    setIsPaused((prev) => {
      const next = !prev;
      if (next) engine.pause();
      else engine.resume();
      return next;
    });
  };

  const handleRestartOrNext = () => {
    soundEngine.playClick();
    setRunSeed((s) => s + 1);
  };

  const setInputFlag = (key: 'left' | 'right' | 'accelerate' | 'brake', val: boolean) => {
    if (engineRef.current) {
      engineRef.current.input[key] = val;
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (audioSettings.steeringMode !== 'touch_drag') return;
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    const rect = canvas.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    engine.input.dragTargetX = relX;
  };

  const handleCanvasPointerUp = () => {
    if (engineRef.current) {
      engineRef.current.input.dragTargetX = null;
    }
  };

  const distancePct = Math.min(100, Math.round((hud.distance / Math.max(1, hud.targetDistance)) * 100));
  const healthStatusText =
    hud.healthPercent > 60 ? 'INTACT' : hud.healthPercent > 28 ? 'DAMAGED' : 'CRITICAL';
  const healthBarColor =
    hud.healthPercent > 60
      ? 'bg-emerald-400'
      : hud.healthPercent > 28
      ? 'bg-amber-400'
      : 'bg-red-500';

  return (
    <div className="h-[100dvh] w-full bg-[#060911] text-slate-100 flex items-stretch justify-center overflow-hidden select-none">
      {/* Desktop Left Tactical Telemetry Column (Hidden on narrow mobile) */}
      <aside className="hidden lg:flex flex-col justify-between w-72 p-6 border-r border-slate-800/80 bg-[#090D16]">
        <div className="space-y-6">
          <div>
            <p className="text-xs font-medium text-cyan-400">Active Sector</p>
            <h2 className="font-display text-3xl font-extrabold text-white mt-0.5">
              Level {hud.level}
            </h2>
            <p className="text-sm text-slate-400">{hud.zoneName}</p>
          </div>

          <div className="space-y-2 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Sector Mission</span>
              <span className={hud.missionCompleted ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-mono-num'}>
                {hud.missionCompleted ? 'COMPLETE' : `${hud.missionProgress}/${hud.missionTarget}`}
              </span>
            </div>
            <p className="text-sm text-slate-200 leading-snug">{hud.missionLabel}</p>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800">
            <p className="text-xs font-medium text-slate-400">Equipped Vehicle</p>
            <div>
              <p className="font-display text-xl font-bold text-white">{car.name}</p>
              <p className="text-xs text-slate-400">
                {car.category} · Armor {computedStats.armor}% · Max {computedStats.maxSpeed} km/h
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800">
            <div>
              <p className="text-xs text-slate-400">Destroyed</p>
              <p className="font-mono-num text-xl font-bold text-orange-400">{hud.destroyedCount}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Near Misses</p>
              <p className="font-mono-num text-xl font-bold text-amber-300">{hud.nearMissCount}</p>
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-slate-800 text-xs text-slate-400">
          <p className="font-semibold text-slate-300">Keyboard Controls</p>
          <p>Steer: A / D or Left / Right</p>
          <p>Throttle / Brake: W / S or Up / Down</p>
          <p>Nitro Boost: Space or Shift</p>
          <p>Fire Rocket: F or E (Min 3 ammo)</p>
          <p>Pause: P or Esc</p>
        </div>
      </aside>

      {/* Center Portrait 2D Highway Canvas + Touch HUD */}
      <main className="relative flex-1 max-w-[480px] h-full flex flex-col bg-[#070B14] shadow-2xl overflow-hidden">
        {/* Top Compact Unobtrusive HUD */}
        <div className="absolute top-0 left-0 right-0 z-20 px-3 pt-2.5 pb-2 bg-gradient-to-b from-[#060911]/95 via-[#060911]/75 to-transparent pointer-events-none">
          <div className="flex items-center justify-between gap-2">
            {/* Health Bar + Explicit Label */}
            <div className="flex-1 max-w-[168px]">
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                <span className="inline-flex items-center gap-1 text-slate-200">
                  <Heart className="w-3.5 h-3.5 text-red-400 fill-red-400" />
                  <span className="font-mono-num">{hud.healthPercent}%</span>
                </span>
                <span className="text-[10px] tracking-wide text-slate-400">
                  {healthStatusText}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-900/90 border border-slate-700/80 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${healthBarColor}`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.healthPercent))}%` }}
                />
              </div>
            </div>

            {/* Level & Distance */}
            <div className="text-center">
              <div className="font-display text-base font-extrabold text-white leading-none tracking-wide">
                LVL {hud.level}
              </div>
              <div className="font-mono-num text-[11px] text-cyan-300 mt-0.5">
                {hud.distance.toLocaleString()} / {hud.targetDistance.toLocaleString()}m
              </div>
            </div>

            {/* Coins + Pause */}
            <div className="flex items-center gap-2 pointer-events-auto">
              <div className="text-right">
                <div className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-amber-300">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  <span>{hud.coins}</span>
                </div>
                <div className="font-mono-num text-[11px] text-slate-300 leading-none mt-0.5">
                  {hud.score.toLocaleString()} pts
                </div>
              </div>
              <button
                type="button"
                onClick={togglePause}
                aria-label="Pause game"
                className="w-11 h-11 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-100 active:scale-95 transition-transform cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Thin Distance Progress Track + Mobile Mission Strip */}
          <div className="mt-2 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-slate-900/80 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-150"
                style={{ width: `${distancePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300/90">
              <span className="truncate max-w-[230px] inline-flex items-center gap-1">
                <Target className="w-3 h-3 text-cyan-400 shrink-0" />
                <span className="truncate">{hud.missionLabel}</span>
              </span>
              <span className="font-mono-num text-slate-200 shrink-0">
                {hud.speedKmh} km/h
              </span>
            </div>
          </div>
        </div>

        {/* Playable 60 FPS Canvas */}
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onPointerDown={handleCanvasPointerMove}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className="w-full h-full object-contain touch-none"
        />

        {/* Right-Side Nitro & Rocket Action Controls (Ergonomic Thumb Zone) */}
        <div className="absolute right-3 bottom-24 z-20 flex flex-col items-end gap-2.5">
          {/* Rocket Fire Button */}
          <button
            type="button"
            onClick={() => engineRef.current?.fireRocket()}
            disabled={!hud.rocketReady || isPaused || Boolean(runSummary)}
            className={`w-[74px] h-[74px] rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
              hud.rocketReady
                ? 'bg-gradient-to-b from-orange-500 to-red-600 border-orange-300 text-white shadow-lg shadow-orange-600/35'
                : 'bg-slate-950/85 border-slate-700/80 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Crosshair className="w-5 h-5" />
            <span className="font-display text-sm font-extrabold leading-none tracking-wide">
              ROCKET
            </span>
            <span className="font-mono-num text-[11px] font-bold leading-none">
              {hud.rockets}/{hud.minRocketsRequired}
              {hud.rocketReady ? ' RDY' : ''}
            </span>
          </button>

          {/* Nitro Boost Button with live fuel fill */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerNitro()}
            disabled={(!hud.nitroReady && !hud.nitroActive) || isPaused || Boolean(runSummary)}
            className={`relative overflow-hidden w-[74px] h-[74px] rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
              hud.nitroActive
                ? 'bg-cyan-400 border-white text-slate-950 shadow-lg shadow-cyan-400/50'
                : hud.nitroReady
                ? 'bg-slate-950/90 border-cyan-400 text-cyan-200 shadow-lg shadow-cyan-500/25'
                : 'bg-slate-950/85 border-slate-700/80 text-slate-500 cursor-not-allowed'
            }`}
          >
            {/* Dynamic vertical nitro liquid fill */}
            {!hud.nitroActive && (
              <div
                className="absolute bottom-0 left-0 right-0 bg-cyan-500/30 transition-all duration-150 pointer-events-none"
                style={{ height: `${hud.nitroPercent}%` }}
              />
            )}
            <Flame className="w-5 h-5 relative z-10" />
            <span className="font-display text-sm font-extrabold leading-none tracking-wide relative z-10">
              NITRO
            </span>
            <span className="font-mono-num text-[11px] font-bold leading-none relative z-10">
              {hud.nitroPercent}%
            </span>
          </button>
        </div>

        {/* Bottom Ergonomic Steering & Pedal Controls */}
        <div className="absolute bottom-0 left-0 right-0 z-20 px-3 pb-3 pt-2 bg-gradient-to-t from-[#060911]/95 via-[#060911]/70 to-transparent flex items-end justify-between gap-2">
          {/* Left / Right Steering Pads */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Steer Left"
              onPointerDown={() => setInputFlag('left', true)}
              onPointerUp={() => setInputFlag('left', false)}
              onPointerLeave={() => setInputFlag('left', false)}
              onPointerCancel={() => setInputFlag('left', false)}
              className="w-16 h-14 rounded-2xl bg-slate-900/90 active:bg-cyan-500/30 border border-slate-700 active:border-cyan-400 flex items-center justify-center text-white active:scale-95 transition-transform touch-none cursor-pointer"
            >
              <ChevronLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              aria-label="Steer Right"
              onPointerDown={() => setInputFlag('right', true)}
              onPointerUp={() => setInputFlag('right', false)}
              onPointerLeave={() => setInputFlag('right', false)}
              onPointerCancel={() => setInputFlag('right', false)}
              className="w-16 h-14 rounded-2xl bg-slate-900/90 active:bg-cyan-500/30 border border-slate-700 active:border-cyan-400 flex items-center justify-center text-white active:scale-95 transition-transform touch-none cursor-pointer"
            >
              <ChevronRight className="w-7 h-7" />
            </button>
          </div>

          {/* Brake & Gas Pedals */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Brake"
              onPointerDown={() => setInputFlag('brake', true)}
              onPointerUp={() => setInputFlag('brake', false)}
              onPointerLeave={() => setInputFlag('brake', false)}
              onPointerCancel={() => setInputFlag('brake', false)}
              className="px-4 h-14 rounded-2xl bg-slate-900/90 active:bg-red-500/30 border border-slate-700 active:border-red-400 text-red-300 font-display text-sm font-bold tracking-wider active:scale-95 transition-transform touch-none cursor-pointer whitespace-nowrap"
            >
              BRAKE
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              onPointerDown={() => setInputFlag('accelerate', true)}
              onPointerUp={() => setInputFlag('accelerate', false)}
              onPointerLeave={() => setInputFlag('accelerate', false)}
              onPointerCancel={() => setInputFlag('accelerate', false)}
              className="px-5 h-14 rounded-2xl bg-slate-900/90 active:bg-emerald-500/30 border border-slate-700 active:border-emerald-400 text-emerald-300 font-display text-sm font-bold tracking-wider active:scale-95 transition-transform touch-none cursor-pointer whitespace-nowrap"
            >
              GAS
            </button>
          </div>
        </div>

        {/* PAUSE MODAL */}
        {isPaused && !runSummary && (
          <div className="absolute inset-0 z-30 bg-[#060911]/85 backdrop-blur-sm flex items-center justify-center p-5">
            <div className="w-full max-w-xs bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="text-center">
                <h3 className="font-display text-3xl font-extrabold text-white">
                  Race Paused
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Level {hud.level} · {hud.distance.toLocaleString()}m / {hud.targetDistance.toLocaleString()}m
                </p>
              </div>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={togglePause}
                  className="w-full h-12 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume Race</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestartOrNext}
                  className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Level {hud.level}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onGoHome();
                  }}
                  className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Return Home</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER / LEVEL COMPLETE MODAL */}
        {runSummary && (
          <div className="absolute inset-0 z-30 bg-[#060911]/90 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
              <div className="text-center space-y-1">
                {runSummary.outcome === 'completed' ? (
                  <>
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 mb-1">
                      <Trophy className="w-6 h-6" />
                    </div>
                    <h3 className="font-display text-4xl font-extrabold text-emerald-400 leading-none">
                      LEVEL {runSummary.level} CLEARED
                    </h3>
                    <p className="text-xs text-slate-400">
                      Unlocked Level {runSummary.level + 1} · Progress saved
                    </p>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-red-500/15 text-red-400 mb-1">
                      <Flame className="w-6 h-6" />
                    </div>
                    <h3 className="font-display text-4xl font-extrabold text-red-400 leading-none">
                      VEHICLE DESTROYED
                    </h3>
                    <p className="text-xs text-slate-400">
                      Restart resumes directly on Level {runSummary.level}
                    </p>
                  </>
                )}
              </div>

              {/* Run Telemetry Grid */}
              <div className="grid grid-cols-2 gap-3 bg-[#090D16] border border-slate-800/80 rounded-xl p-4">
                <div>
                  <p className="text-[11px] text-slate-400">Final Score</p>
                  <p className="font-mono-num text-lg font-bold text-white">
                    {runSummary.score.toLocaleString()}
                  </p>
                  {runSummary.isNewBestScore && (
                    <span className="text-[10px] font-semibold text-cyan-400">New Best!</span>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Distance</p>
                  <p className="font-mono-num text-lg font-bold text-cyan-300">
                    {runSummary.distance.toLocaleString()}m
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Total Coins</p>
                  <p className="font-mono-num text-lg font-bold text-amber-300">
                    +{runSummary.totalCoinsEarned.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Destroyed</p>
                  <p className="font-mono-num text-lg font-bold text-orange-400">
                    {runSummary.destroyedCount} cars
                  </p>
                </div>
              </div>

              {/* Reward Breakdown */}
              <div className="space-y-1.5 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Road & Takedown Coins</span>
                  <span className="font-mono-num">+{runSummary.coinsCollected}</span>
                </div>
                {runSummary.levelRewardCoins > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Level {runSummary.level} Completion Bonus</span>
                    <span className="font-mono-num text-emerald-400">+{runSummary.levelRewardCoins}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400 truncate max-w-[210px]">
                    Mission: {runSummary.missionLabel}
                  </span>
                  <span className={runSummary.missionCompleted ? 'font-mono-num text-emerald-400' : 'text-slate-500'}>
                    {runSummary.missionCompleted ? `+${runSummary.missionBonusCoins}` : 'Missed'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={savingResult}
                  onClick={handleRestartOrNext}
                  className="w-full h-12 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {runSummary.outcome === 'completed' ? (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {savingResult
                          ? 'Saving Progress...'
                          : `Play Level ${runSummary.level + 1}`}
                      </span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4" />
                      <span>
                        {savingResult
                          ? 'Saving Progress...'
                          : `Restart Level ${runSummary.level}`}
                      </span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onGoGarage();
                    }}
                    className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Upgrade Car</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onGoHome();
                    }}
                    className="h-11 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>Home</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Desktop Right Live Telemetry Column */}
      <aside className="hidden lg:flex flex-col justify-between w-72 p-6 border-l border-slate-800/80 bg-[#090D16]">
        <div className="space-y-6">
          <div>
            <p className="text-xs font-medium text-slate-400">Live Speedometer</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-mono-num text-5xl font-bold text-white">
                {hud.speedKmh}
              </span>
              <span className="text-sm text-slate-400">km/h</span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <Flame className="w-4 h-4" /> Nitro Tank
              </span>
              <span className="font-mono-num text-slate-200">{hud.nitroPercent}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-150"
                style={{ width: `${hud.nitroPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {hud.nitroActive
                ? 'Active: 2x score multiplier & boost'
                : hud.nitroReady
                ? 'Ready — press Space or tap Nitro'
                : 'Collect blue N2O cells (25% min)'}
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-orange-400">
                <Crosshair className="w-4 h-4" /> Rocket Pod
              </span>
              <span className="font-mono-num text-slate-200">
                {hud.rockets} / {hud.rocketCapacity}
              </span>
            </div>
            <div className="flex gap-1.5">
              {Array.from({ length: hud.rocketCapacity }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-2 flex-1 rounded-sm ${
                    idx < hud.rockets
                      ? hud.rocketReady
                        ? 'bg-orange-400'
                        : 'bg-amber-600'
                      : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              {hud.rocketReady
                ? 'Armed — locks onto nearest vehicle ahead'
                : `Collect ${hud.minRocketsRequired - hud.rockets} more rocket ammo to arm`}
            </p>
          </div>

          <div className="space-y-2 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Shield className="w-4 h-4 text-emerald-400" /> Armor Plating
              </span>
              <span className="font-mono-num text-emerald-300">{computedStats.armor}% DR</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Gauge className="w-4 h-4 text-cyan-400" /> Hull Health
              </span>
              <span className="font-mono-num text-slate-200">
                {hud.health} / {hud.maxHealth}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800">
          <p className="text-xs text-slate-400">Driver</p>
          <p className="text-sm font-semibold text-white truncate">{profile.username}</p>
          <p className="text-xs text-slate-400 font-mono-num">
            Wallet: {(profile.coins + hud.coins).toLocaleString()} coins
          </p>
        </div>
      </aside>
    </div>
  );
};
