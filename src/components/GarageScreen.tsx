import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Coins,
  Crosshair,
  Flame,
  Gauge,
  Heart,
  Play,
  Shield,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  computeCarStats,
  getCarById,
  getCarUpgrades,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
} from '../game/cars';
import { CarId, PlayerProfile, UpgradeKey } from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';

interface GarageScreenProps {
  profile: PlayerProfile;
  onSelectCar: (carId: CarId) => Promise<void>;
  onUpgradeStat: (carId: CarId, key: UpgradeKey) => Promise<void>;
  onPlayNow: () => void;
}

const UPGRADE_ROWS: {
  key: UpgradeKey;
  label: string;
  boostText: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
}[] = [
  {
    key: 'speed',
    label: 'Engine & Top Speed',
    boostText: '+14 km/h speed · +3 accel · +2 handling',
    icon: Gauge,
    accent: 'text-cyan-400',
  },
  {
    key: 'health',
    label: 'Reinforced Chassis',
    boostText: '+20 maximum hull HP per level',
    icon: Heart,
    accent: 'text-emerald-400',
  },
  {
    key: 'armor',
    label: 'Ballistic Armor Plating',
    boostText: '+6% collision damage reduction per level',
    icon: Shield,
    accent: 'text-orange-400',
  },
  {
    key: 'nitro',
    label: 'Nitro Fuel Cells',
    boostText: '+16% longer Nitro Boost burn capacity',
    icon: Flame,
    accent: 'text-sky-400',
  },
  {
    key: 'rocket',
    label: 'Rocket Pod Capacity',
    boostText: '+2 maximum homing rocket storage slots',
    icon: Crosshair,
    accent: 'text-amber-400',
  },
];

export const GarageScreen: React.FC<GarageScreenProps> = ({
  profile,
  onSelectCar,
  onUpgradeStat,
  onPlayNow,
}) => {
  const [inspectCarId, setInspectCarId] = useState<CarId>(profile.selectedCar);
  const [previewNitro, setPreviewNitro] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeCarId = profile.ownedCars.includes(inspectCarId)
    ? inspectCarId
    : profile.selectedCar;
  const car = getCarById(activeCarId);
  const upgrades = getCarUpgrades(profile.upgrades, activeCarId);
  const stats = computeCarStats(car, upgrades);
  const isEquipped = profile.selectedCar === activeCarId;

  const handleEquip = async (carId: CarId) => {
    soundEngine.playClick();
    setBusyKey('equip');
    setFeedback(null);
    try {
      await onSelectCar(carId);
      setFeedback({ type: 'ok', text: `${getCarById(carId).name} is now your active highway vehicle.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to equip car.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpgrade = async (key: UpgradeKey) => {
    soundEngine.playClick();
    setBusyKey(key);
    setFeedback(null);
    try {
      await onUpgradeStat(activeCarId, key);
      soundEngine.playPickup();
      setFeedback({ type: 'ok', text: `${car.name} upgraded successfully.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Upgrade failed.' });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
            Tactical Garage
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Switch between your owned vehicles and upgrade speed, hull health, armor, nitro, and rocket pods.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-amber-300 font-mono-num text-sm font-bold">
          <Coins className="w-4 h-4 text-amber-400" />
          <span>{profile.coins.toLocaleString()} coins</span>
        </div>
      </div>

      {/* Owned Cars Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {profile.ownedCars.map((ownedId) => {
          const item = getCarById(ownedId);
          const active = ownedId === activeCarId;
          const equipped = ownedId === profile.selectedCar;
          return (
            <button
              key={ownedId}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setInspectCarId(ownedId);
                setFeedback(null);
              }}
              className={`px-4 h-11 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-[#111827] border border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span>{item.name}</span>
              {equipped && <Check className="w-3.5 h-3.5" />}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/50 border-emerald-800 text-emerald-200'
              : 'bg-red-950/50 border-red-800 text-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Showroom Bay */}
        <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden">
          <div className="relative h-72 flex items-center justify-center overflow-hidden border-b border-slate-800">
            <img
              src="/src/assets/images/garage_showroom_bg_1796196379412.jpg"
              alt="Underground tactical racing garage bay"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-[#090D16]/45 to-transparent" />
            <div className="relative z-10">
              <CarPreviewCanvas car={car} width={180} height={220} showNitro={previewNitro} />
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setPreviewNitro((v) => !v);
              }}
              className={`absolute bottom-3 right-3 z-20 px-3 h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                previewNitro
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-[#090D16]/85 text-cyan-300 border-slate-700 hover:border-cyan-500'
              }`}
            >
              {previewNitro ? 'Nitro Flame On' : 'Test Nitro'}
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-3xl font-extrabold text-white leading-none">
                  {car.name}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {car.category} Class · {car.tagline}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-800 text-center">
              <div>
                <p className="text-[11px] text-slate-400">Top Speed</p>
                <p className="font-mono-num text-sm font-bold text-white">{stats.maxSpeed} km/h</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Hull HP</p>
                <p className="font-mono-num text-sm font-bold text-emerald-300">{stats.maxHealth}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Armor</p>
                <p className="font-mono-num text-sm font-bold text-orange-300">{stats.armor}%</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Handling</p>
                <p className="font-mono-num text-sm font-bold text-amber-300">{stats.handling}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Nitro Cap</p>
                <p className="font-mono-num text-sm font-bold text-cyan-300">{stats.nitroCapacity}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Max Rockets</p>
                <p className="font-mono-num text-sm font-bold text-orange-300">{stats.rocketCapacity}</p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              {!isEquipped ? (
                <button
                  type="button"
                  disabled={busyKey === 'equip'}
                  onClick={() => void handleEquip(activeCarId)}
                  className="flex-1 h-12 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  {busyKey === 'equip' ? 'Equipping...' : 'Equip Vehicle'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onPlayNow();
                  }}
                  className="flex-1 h-12 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Race Level {profile.currentLevel}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Upgrade Workbench */}
        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-2xl divide-y divide-slate-800">
          {UPGRADE_ROWS.map((row) => {
            const Icon = row.icon;
            const lvl = upgrades[row.key];
            const isMax = lvl >= MAX_UPGRADE_LEVEL;
            const cost = getUpgradeCost(car, row.key, lvl);
            const canAfford = profile.coins >= cost;
            const isBusy = busyKey === row.key;

            return (
              <div
                key={row.key}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-[#090D16] border border-slate-800 flex items-center justify-center shrink-0">
                    <Icon className={`w-5 h-5 ${row.accent}`} />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center justify-between sm:justify-start gap-3">
                      <h3 className="text-sm font-bold text-white">{row.label}</h3>
                      <span className="font-mono-num text-xs text-slate-400">
                        Lv {lvl}/{MAX_UPGRADE_LEVEL}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{row.boostText}</p>
                    <div className="flex items-center gap-1.5 pt-0.5 max-w-[220px]">
                      {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 flex-1 rounded-full ${
                            idx < lvl ? 'bg-cyan-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isMax || !canAfford || isBusy}
                  onClick={() => void handleUpgrade(row.key)}
                  className={`h-11 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    isMax
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                      : canAfford
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isMax ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Maxed</span>
                    </>
                  ) : (
                    <>
                      <ArrowUpRight className="w-4 h-4" />
                      <span className="font-mono-num">
                        {isBusy ? 'Upgrading...' : `${cost.toLocaleString()} coins`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
