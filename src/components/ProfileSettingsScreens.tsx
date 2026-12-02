import React, { useState } from 'react';
import {
  Check,
  Coins,
  Gift,
  LogOut,
  Music,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { DAILY_REWARD_SCHEDULE, getCarById } from '../game/cars';
import { AudioSettings, PlayerProfile } from '../game/types';
import { canClaimDailyReward } from '../services/playerService';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileScreenProps {
  profile: PlayerProfile;
  email: string | null;
  onClaimDaily: () => Promise<number>;
  onSignOut: () => Promise<void>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  email,
  onClaimDaily,
  onSignOut,
}) => {
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const dailyAvailable = canClaimDailyReward(profile);
  const equippedCar = getCarById(profile.selectedCar);

  const handleClaim = async () => {
    soundEngine.playClick();
    setClaiming(true);
    setClaimMessage(null);
    try {
      const coins = await onClaimDaily();
      soundEngine.playLevelComplete();
      setClaimMessage(`Claimed +${coins.toLocaleString()} daily bonus coins!`);
    } catch (err) {
      setClaimMessage(err instanceof Error ? err.message : 'Unable to claim daily reward.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
      <div>
        <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
          Driver Profile
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Your cloud-synced racing credentials, career stats, and daily login rewards.
        </p>
      </div>

      {/* Identity Card */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          {profile.photoURL && !avatarBroken ? (
            <img
              src={profile.photoURL}
              alt={`${profile.username} avatar`}
              referrerPolicy="no-referrer"
              onError={() => setAvatarBroken(true)}
              className="w-16 h-16 rounded-full object-cover border-2 border-cyan-400/70 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-slate-800 border-2 border-cyan-400/70 flex items-center justify-center font-display text-3xl font-bold text-cyan-300 shrink-0">
              {profile.username.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="space-y-1">
            <h2 className="font-display text-3xl font-bold text-white leading-none">
              {profile.username}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
              <span>
                ID <span className="font-mono-num text-cyan-300">{profile.playerCode}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{equippedCar.name}</span>
              {email && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{email}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            void onSignOut();
          }}
          className="h-11 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Career Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Coins', val: profile.coins.toLocaleString(), tone: 'text-amber-300' },
          { label: 'Current Level', val: `Lv ${profile.currentLevel}`, tone: 'text-cyan-300' },
          { label: 'High Score', val: profile.highestScore.toLocaleString(), tone: 'text-white' },
          { label: 'Best Distance', val: `${profile.bestDistance.toLocaleString()}m`, tone: 'text-emerald-300' },
          { label: 'Total Runs', val: profile.stats.totalRuns.toLocaleString(), tone: 'text-slate-100' },
          { label: 'Cars Wrecked', val: profile.stats.totalDestroyed.toLocaleString(), tone: 'text-orange-400' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[#111827] border border-slate-800 rounded-xl p-4"
          >
            <p className="text-[11px] text-slate-400">{stat.label}</p>
            <p className={`font-mono-num text-lg font-bold mt-1 ${stat.tone}`}>{stat.val}</p>
          </div>
        ))}
      </div>

      {/* Daily Login Rewards */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-white leading-none">
                Daily Login Rewards
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Current streak: <span className="font-mono-num text-amber-300">{profile.dailyStreak} days</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!dailyAvailable || claiming}
            onClick={() => void handleClaim()}
            className={`h-11 px-5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              dailyAvailable
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {dailyAvailable ? (
              <>
                <Coins className="w-4 h-4" />
                <span>{claiming ? 'Claiming...' : 'Claim Today’s Bonus'}</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Claimed Today</span>
              </>
            )}
          </button>
        </div>

        {claimMessage && (
          <p className="text-xs text-emerald-300 font-medium">{claimMessage}</p>
        )}

        <div className="grid grid-cols-7 gap-2">
          {DAILY_REWARD_SCHEDULE.map((coins, i) => {
            const currentDaySlot = profile.dailyStreak % 7;
            const claimed = i < currentDaySlot || (!dailyAvailable && i === (profile.dailyStreak - 1) % 7 && profile.dailyStreak > 0);
            const isNext = dailyAvailable && i === currentDaySlot;
            return (
              <div
                key={i}
                className={`rounded-xl p-2.5 text-center border ${
                  isNext
                    ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                    : claimed
                    ? 'bg-emerald-500/10 border-emerald-800/70 text-emerald-300'
                    : 'bg-[#090D16] border-slate-800 text-slate-400'
                }`}
              >
                <p className="text-[10px] font-medium">D{i + 1}</p>
                <p className="font-mono-num text-xs font-bold mt-1">{coins}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface SettingsScreenProps {
  settings: AudioSettings;
  onChangeSettings: (next: AudioSettings) => void;
  onSignOut: () => Promise<void>;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onChangeSettings,
  onSignOut,
}) => {
  const update = (patch: Partial<AudioSettings>) => {
    const next = { ...settings, ...patch };
    onChangeSettings(next);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
      <div>
        <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure soundtrack volume, racing SFX, and touch steering ergonomics.
        </p>
      </div>

      <div className="bg-[#111827] border border-slate-800 rounded-2xl divide-y divide-slate-800">
        {/* Master Mute */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {settings.muted ? (
              <VolumeX className="w-5 h-5 text-red-400" />
            ) : (
              <Volume2 className="w-5 h-5 text-cyan-400" />
            )}
            <div>
              <p className="text-sm font-bold text-white">Master Audio</p>
              <p className="text-xs text-slate-400">
                Toggle all game music and sound effects
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              update({ muted: !settings.muted });
            }}
            className={`px-4 h-10 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              settings.muted
                ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                : 'bg-cyan-500 text-slate-950'
            }`}
          >
            {settings.muted ? 'Muted' : 'Enabled'}
          </button>
        </div>

        {/* Music Volume */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="music-vol" className="text-sm font-bold text-white inline-flex items-center gap-2">
              <Music className="w-4 h-4 text-cyan-400" />
              <span>Background Music Volume</span>
            </label>
            <span className="font-mono-num text-xs text-cyan-300 font-bold">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
          <input
            id="music-vol"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.musicVolume * 100)}
            onChange={(e) => update({ musicVolume: Number(e.target.value) / 100, muted: false })}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>

        {/* SFX Volume */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="sfx-vol" className="text-sm font-bold text-white inline-flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" />
              <span>Engine, Nitro & Explosion SFX</span>
            </label>
            <span className="font-mono-num text-xs text-amber-300 font-bold">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>
          <input
            id="sfx-vol"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.sfxVolume * 100)}
            onChange={(e) => update({ sfxVolume: Number(e.target.value) / 100, muted: false })}
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => soundEngine.playCoin()}
              className="px-3 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
            >
              Test Coin SFX
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playNitro()}
              className="px-3 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
            >
              Test Nitro SFX
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playRocketLaunch()}
              className="px-3 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
            >
              Test Rocket SFX
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playExplosion(true)}
              className="px-3 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
            >
              Test Explosion SFX
            </button>
          </div>
        </div>

        {/* Android Haptic Vibration */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-orange-400" />
            <div>
              <p className="text-sm font-bold text-white">Haptic Vibration</p>
              <p className="text-xs text-slate-400">
                Vibrate on Android during collisions, Nitro boost, and rocket explosions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextVal = !settings.vibrationEnabled;
              update({ vibrationEnabled: nextVal });
              if (nextVal) soundEngine.vibrate(35);
            }}
            className={`px-4 h-10 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              settings.vibrationEnabled
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {settings.vibrationEnabled ? 'On' : 'Off'}
          </button>
        </div>

        {/* Steering Mode */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-white">Touch Steering Control</p>
              <p className="text-xs text-slate-400">
                Choose Left/Right pads or direct finger drag on the highway
              </p>
            </div>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#090D16] border border-slate-800">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                update({ steeringMode: 'buttons' });
              }}
              className={`px-3.5 h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                settings.steeringMode === 'buttons'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Buttons
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                update({ steeringMode: 'touch_drag' });
              }}
              className={`px-3.5 h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                settings.steeringMode === 'touch_drag'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Buttons + Drag
            </button>
          </div>
        </div>

        {/* Install App on Phone */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-white">Install on Phone</p>
            <p className="text-xs text-slate-400">
              Add Nitro Fury to your home screen for full-screen mobile gameplay and offline access.
            </p>
          </div>
          <PWAInstallButton variant="compact" />
        </div>

        {/* Account Sign Out */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-white">Google Account Session</p>
            <p className="text-xs text-slate-400">
              All coins, cars, upgrades, and levels are saved automatically online.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              void onSignOut();
            }}
            className="h-10 px-4 rounded-xl bg-slate-800 hover:bg-red-950/80 hover:text-red-200 text-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
