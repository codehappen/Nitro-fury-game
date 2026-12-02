import React, { useState } from 'react';
import { Check, Coins, Lock, ShoppingBag } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { CAR_CATALOG, computeCarStats, getCarUpgrades } from '../game/cars';
import { CarCategory, CarId, PlayerProfile } from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';

interface CarShopScreenProps {
  profile: PlayerProfile;
  onBuyCar: (carId: CarId) => Promise<void>;
  onSelectCar: (carId: CarId) => Promise<void>;
  onOpenGarage: () => void;
}

const CATEGORIES: ('All' | CarCategory)[] = [
  'All',
  'Normal',
  'Sports',
  'Muscle',
  'Racing',
  'Supercar',
  'Futuristic',
];

export const CarShopScreen: React.FC<CarShopScreenProps> = ({
  profile,
  onBuyCar,
  onSelectCar,
  onOpenGarage,
}) => {
  const [filter, setFilter] = useState<'All' | CarCategory>('All');
  const [busyCarId, setBusyCarId] = useState<CarId | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const visibleCars =
    filter === 'All'
      ? CAR_CATALOG
      : CAR_CATALOG.filter((c) => c.category === filter);

  const handleBuy = async (carId: CarId) => {
    soundEngine.playClick();
    setBusyCarId(carId);
    setFeedback(null);
    try {
      await onBuyCar(carId);
      soundEngine.playLevelComplete();
      setFeedback({ type: 'ok', text: 'Vehicle purchased and equipped in your garage.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to complete purchase.',
      });
    } finally {
      setBusyCarId(null);
    }
  };

  const handleEquip = async (carId: CarId) => {
    soundEngine.playClick();
    setBusyCarId(carId);
    setFeedback(null);
    try {
      await onSelectCar(carId);
      setFeedback({ type: 'ok', text: 'Active vehicle updated.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to select vehicle.',
      });
    } finally {
      setBusyCarId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
            Car Shop
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Unlock high-tier battle vehicles with stronger armor, higher top speed, and larger nitro tanks.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="inline-flex items-center gap-2 text-amber-300 font-mono-num font-bold">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>{profile.coins.toLocaleString()} coins</span>
          </div>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-400 font-mono-num">
            {profile.ownedCars.length}/{CAR_CATALOG.length} owned
          </span>
        </div>
      </div>

      {/* Category Filter Tabs (Interactive Functional Buttons) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setFilter(cat);
            }}
            className={`px-3.5 h-10 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === cat
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-[#111827] text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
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

      {/* Vehicle Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleCars.map((car) => {
          const isOwned = profile.ownedCars.includes(car.id);
          const isSelected = profile.selectedCar === car.id;
          const canAfford = profile.coins >= car.price;
          const stats = computeCarStats(car, getCarUpgrades(profile.upgrades, car.id));
          const isBusy = busyCarId === car.id;

          return (
            <div
              key={car.id}
              className={`bg-[#111827] rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors ${
                isSelected ? 'border-cyan-400/80' : 'border-slate-800'
              }`}
            >
              {/* Visual Showcase Header */}
              <div className="relative h-44 bg-[#090D16] flex items-center justify-center overflow-hidden border-b border-slate-800/80">
                {car.showcaseImage && (
                  <img
                    src={car.showcaseImage}
                    alt={`${car.name} concept showcase`}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-transparent to-transparent" />
                <div className="relative z-10">
                  <CarPreviewCanvas car={car} width={140} height={156} showNitro={isSelected} />
                </div>
              </div>

              {/* Specs & Actions */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-2xl font-bold text-white leading-none">
                        {car.name}
                      </h2>
                      <span className="text-xs font-medium text-slate-400">
                        {car.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {car.tagline}
                    </p>
                  </div>

                  {/* 6 Stat Bars */}
                  <div className="space-y-2 pt-2 border-t border-slate-800/80">
                    {[
                      { label: 'Max Speed', val: `${stats.maxSpeed} km/h`, pct: (stats.maxSpeed / 420) * 100, color: 'bg-cyan-400' },
                      { label: 'Acceleration', val: `${stats.acceleration}`, pct: stats.acceleration, color: 'bg-sky-400' },
                      { label: 'Health', val: `${stats.maxHealth} HP`, pct: (stats.maxHealth / 285) * 100, color: 'bg-emerald-400' },
                      { label: 'Handling', val: `${stats.handling}`, pct: stats.handling, color: 'bg-amber-400' },
                      { label: 'Nitro Cap', val: `${stats.nitroCapacity}`, pct: (stats.nitroCapacity / 240) * 100, color: 'bg-blue-400' },
                      { label: 'Armor', val: `${stats.armor}%`, pct: (stats.armor / 62) * 100, color: 'bg-orange-400' },
                    ].map((s) => (
                      <div key={s.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">{s.label}</span>
                          <span className="font-mono-num text-slate-200 font-medium">{s.val}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className={`h-full ${s.color}`}
                            style={{ width: `${Math.min(100, Math.round(s.pct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Purchase / Select Footer */}
                <div className="pt-2 space-y-2">
                  {isOwned ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isSelected || isBusy}
                        onClick={() => void handleEquip(car.id)}
                        className={`flex-1 h-11 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 cursor-default'
                            : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        <span>{isSelected ? 'Equipped' : isBusy ? 'Equipping...' : 'Select Car'}</span>
                      </button>
                      {isSelected && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onOpenGarage();
                          }}
                          className="px-4 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Upgrade
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford || isBusy}
                      onClick={() => void handleBuy(car.id)}
                      className={`w-full h-11 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                        canAfford
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? (
                        <ShoppingBag className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                      <span className="font-mono-num">
                        {isBusy
                          ? 'Purchasing...'
                          : canAfford
                          ? `Buy · ${car.price.toLocaleString()} coins`
                          : `Need ${(car.price - profile.coins).toLocaleString()} more coins`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
