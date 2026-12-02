import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Coins,
  Gift,
  Home,
  Loader2,
  Play,
  Settings,
  ShoppingBag,
  Trophy,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { soundEngine } from './game/audio';
import { computeCarStats, getCarById, getCarUpgrades, getLevelConfig } from './game/cars';
import {
  AppScreen,
  AudioSettings,
  CarId,
  PlayerProfile,
  RunSummary,
  UpgradeKey,
} from './game/types';
import { AuthGate } from './components/AuthGate';
import { CarPreviewCanvas } from './components/CarPreviewCanvas';
import { CarShopScreen } from './components/CarShopScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameplayView } from './components/GameplayView';
import { GarageScreen } from './components/GarageScreen';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileScreen, SettingsScreen } from './components/ProfileSettingsScreens';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  canClaimDailyReward,
  claimDailyReward,
  fetchPlayerProfile,
  purchaseCar,
  recordRunOutcome,
  selectCar,
  upgradeCarStat,
} from './services/playerService';

function NitroFuryApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    soundEngine.getSettings()
  );
  const [dailyNotice, setDailyNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      setLoadingProfile(true);
      try {
        const fetched = await fetchPlayerProfile(user.uid);
        setProfile(fetched);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load player profile.');
      } finally {
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    soundEngine.stopDrivingAudio();
    await signOut(auth);
    setProfile(null);
    setScreen('menu');
  }, []);

  const handleAudioSettingsChange = useCallback((next: AudioSettings) => {
    setAudioSettings(next);
    soundEngine.updateSettings(next);
  }, []);

  const handleRunFinished = useCallback(
    async (summary: RunSummary) => {
      if (!profile) return;
      const updated = await recordRunOutcome(profile, summary);
      setProfile(updated);
    },
    [profile]
  );

  const handleBuyCar = useCallback(
    async (carId: CarId) => {
      if (!profile) return;
      const updated = await purchaseCar(profile, carId);
      setProfile(updated);
    },
    [profile]
  );

  const handleSelectCar = useCallback(
    async (carId: CarId) => {
      if (!profile) return;
      const updated = await selectCar(profile, carId);
      setProfile(updated);
    },
    [profile]
  );

  const handleUpgradeStat = useCallback(
    async (carId: CarId, key: UpgradeKey) => {
      if (!profile) return;
      const updated = await upgradeCarStat(profile, carId, key);
      setProfile(updated);
    },
    [profile]
  );

  const handleClaimDaily = useCallback(async () => {
    if (!profile) return 0;
    const result = await claimDailyReward(profile);
    setProfile(result.profile);
    setDailyNotice(`Claimed +${result.rewardCoins.toLocaleString()} daily bonus coins!`);
    return result.rewardCoins;
  }, [profile]);

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
        <p className="text-sm text-slate-400">Syncing racing profile...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthGate
        mode="signin"
        firebaseUser={null}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onProfileCreated={(created) => setProfile(created)}
        authError={authError}
      />
    );
  }

  if (!profile) {
    return (
      <AuthGate
        mode="onboarding"
        firebaseUser={firebaseUser}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onProfileCreated={(created) => setProfile(created)}
        authError={authError}
      />
    );
  }

  // Full-screen Gameplay View
  if (screen === 'playing') {
    return (
      <GameplayView
        profile={profile}
        audioSettings={audioSettings}
        onRunFinished={handleRunFinished}
        onGoHome={() => setScreen('menu')}
        onGoGarage={() => setScreen('garage')}
      />
    );
  }

  const activeCar = getCarById(profile.selectedCar);
  const activeStats = computeCarStats(
    activeCar,
    getCarUpgrades(profile.upgrades, activeCar.id)
  );
  const currentLevelCfg = getLevelConfig(profile.currentLevel);
  const dailyAvailable = canClaimDailyReward(profile);

  const navItems: { id: AppScreen; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'menu', label: 'Home', icon: Home },
    { id: 'shop', label: 'Car Shop', icon: ShoppingBag },
    { id: 'garage', label: 'Garage', icon: Wrench },
    { id: 'leaderboard', label: 'Top 15', icon: Trophy },
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-[#090D16]/90 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setScreen('menu');
          }}
          className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          NITRO FURY
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.slice(1).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setScreen(item.id);
              }}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === item.id
                  ? 'text-cyan-400 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setScreen('playing');
          }}
          className="px-5 h-10 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Play Level {profile.currentLevel}</span>
        </button>
      </header>

      {/* Active Screen Body */}
      <main className="flex-1">
        {screen === 'menu' && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
            {/* Hero Highway Launch Deck */}
            <section className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#111827]">
              <img
                src="/src/assets/images/menu_hero_banner_1796196379728.jpg"
                alt="Night highway battle expressway"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#090D16] via-[#090D16]/85 to-[#090D16]/45" />

              <div className="relative z-10 p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-300">
                    <span className="text-cyan-400 font-semibold">
                      Driver {profile.username}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-amber-300">
                      {profile.coins.toLocaleString()} coins
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Level {profile.currentLevel} ({currentLevelCfg.zoneName})
                    </span>
                  </div>

                  <h1
                    className="font-display text-5xl sm:text-6xl font-extrabold text-white leading-[0.95] tracking-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    Rule the Midnight Highway
                  </h1>

                  <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                    Next objective: reach{' '}
                    <span className="font-mono-num font-bold text-white">
                      {currentLevelCfg.targetDistance.toLocaleString()}m
                    </span>{' '}
                    on Level {profile.currentLevel}. Mission: {currentLevelCfg.mission.label}.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setScreen('playing');
                      }}
                      className="px-7 h-13 rounded-xl bg-cyan-500 hover:bg-cyan-400 active:scale-[0.99] text-slate-950 font-extrabold text-base flex items-center gap-2.5 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-cyan-500/20"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      <span>Play Level {profile.currentLevel}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setScreen('garage');
                      }}
                      className="px-5 h-13 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Wrench className="w-4 h-4 text-cyan-400" />
                      <span>Garage</span>
                    </button>
                  </div>
                </div>

                {/* Live Active Vehicle Turntable */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#090D16]/75 backdrop-blur-sm border border-slate-800/90 rounded-2xl p-5">
                  <CarPreviewCanvas car={activeCar} width={150} height={175} showNitro />
                  <div className="text-center mt-2">
                    <p className="font-display text-2xl font-bold text-white leading-none">
                      {activeCar.name}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 font-mono-num">
                      {activeStats.maxSpeed} km/h · {activeStats.maxHealth} HP · {activeStats.armor}% Armor
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Daily Login Bonus Strip (if available) */}
            {(dailyAvailable || dailyNotice) && (
              <section className="bg-[#111827] border border-amber-500/35 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      {dailyNotice ?? 'Daily Login Bonus Ready'}
                    </p>
                    <p className="text-xs text-slate-400">
                      Log in every day to grow your streak and fund supercars and armor upgrades.
                    </p>
                  </div>
                </div>
                {dailyAvailable && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      void handleClaimDaily();
                    }}
                    className="px-5 h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Coins className="w-4 h-4" />
                    <span>Claim Bonus</span>
                  </button>
                )}
              </section>
            )}

            {/* Install on Phone PWA Banner */}
            <PWAInstallButton variant="card" />

            {/* 4-Column Quick Metrics Row */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-400">Coin Wallet</p>
                <p className="font-mono-num text-2xl font-bold text-amber-300 mt-1">
                  {profile.coins.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 mt-1">Synced online</p>
              </div>
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-400">Active Level</p>
                <p className="font-mono-num text-2xl font-bold text-cyan-300 mt-1">
                  Level {profile.currentLevel}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Target {currentLevelCfg.targetDistance.toLocaleString()}m
                </p>
              </div>
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-400">High Score</p>
                <p className="font-mono-num text-2xl font-bold text-white mt-1">
                  {profile.highestScore.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Best run {profile.bestDistance.toLocaleString()}m
                </p>
              </div>
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-400">Rocket Stockpile</p>
                <p className="font-mono-num text-2xl font-bold text-orange-400 mt-1">
                  {profile.savedRockets} / {activeStats.rocketCapacity}
                </p>
                <p className="text-xs text-slate-500 mt-1">Min 3 ammo to fire</p>
              </div>
            </section>

            {/* Primary Menu Destinations Grid */}
            <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                {
                  id: 'shop' as AppScreen,
                  title: 'Car Shop',
                  sub: `${profile.ownedCars.length}/6 vehicles`,
                  icon: ShoppingBag,
                  tone: 'text-amber-400',
                },
                {
                  id: 'garage' as AppScreen,
                  title: 'Garage',
                  sub: '5 stat upgrades',
                  icon: Wrench,
                  tone: 'text-cyan-400',
                },
                {
                  id: 'leaderboard' as AppScreen,
                  title: 'Leaderboard',
                  sub: 'Global Top 15',
                  icon: Trophy,
                  tone: 'text-emerald-400',
                },
                {
                  id: 'profile' as AppScreen,
                  title: 'Profile',
                  sub: profile.playerCode,
                  icon: UserIcon,
                  tone: 'text-sky-400',
                },
                {
                  id: 'settings' as AppScreen,
                  title: 'Settings',
                  sub: 'Audio & steering',
                  icon: Settings,
                  tone: 'text-slate-300',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setScreen(card.id);
                    }}
                    className="text-left bg-[#111827] hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 sm:p-5 transition-colors cursor-pointer space-y-2.5"
                  >
                    <Icon className={`w-5 h-5 ${card.tone}`} />
                    <div>
                      <p className="font-display text-xl font-bold text-white leading-none">
                        {card.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-1 truncate">{card.sub}</p>
                    </div>
                  </button>
                );
              })}
            </section>
          </div>
        )}

        {screen === 'shop' && (
          <CarShopScreen
            profile={profile}
            onBuyCar={handleBuyCar}
            onSelectCar={handleSelectCar}
            onOpenGarage={() => setScreen('garage')}
          />
        )}

        {screen === 'garage' && (
          <GarageScreen
            profile={profile}
            onSelectCar={handleSelectCar}
            onUpgradeStat={handleUpgradeStat}
            onPlayNow={() => setScreen('playing')}
          />
        )}

        {screen === 'leaderboard' && <LeaderboardScreen profile={profile} />}

        {screen === 'profile' && (
          <ProfileScreen
            profile={profile}
            email={firebaseUser.email}
            onClaimDaily={handleClaimDaily}
            onSignOut={handleSignOut}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={audioSettings}
            onChangeSettings={handleAudioSettingsChange}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Thumb Zone, Compact <= 15% Viewport Cap) */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#090D16]/95 backdrop-blur-md border-t border-slate-800 grid grid-cols-5 items-center px-1"
      >
        {[
          { id: 'menu' as AppScreen, label: 'Home', icon: Home },
          { id: 'shop' as AppScreen, label: 'Shop', icon: ShoppingBag },
          { id: 'garage' as AppScreen, label: 'Garage', icon: Wrench },
          { id: 'leaderboard' as AppScreen, label: 'Top 15', icon: Trophy },
          { id: 'profile' as AppScreen, label: 'Profile', icon: UserIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setScreen(tab.id);
              }}
              className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-cyan-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NitroFuryApp />
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
