import React, { useEffect, useState } from 'react';
import { Award, Crown, Loader2, Medal, Trophy } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getCarById } from '../game/cars';
import { LeaderboardEntry, PlayerProfile } from '../game/types';
import { subscribeTop15Leaderboard } from '../services/playerService';

interface LeaderboardScreenProps {
  profile: PlayerProfile;
}

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({ profile }) => {
  const [category, setCategory] = useState<'highestLevel' | 'highestScore'>('highestLevel');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeTop15Leaderboard(
      category,
      (rows) => {
        setEntries(rows);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [category]);

  const myRank = entries.findIndex((e) => e.uid === profile.uid);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
            Global Top 15 Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live worldwide rankings updated automatically after every highway run.
          </p>
        </div>

        {/* Category Switcher (Segmented Control) */}
        <div className="inline-flex p-1 rounded-xl bg-[#111827] border border-slate-800 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setCategory('highestLevel');
            }}
            className={`px-4 h-10 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === 'highestLevel'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Level Leaderboard
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setCategory('highestScore');
            }}
            className={`px-4 h-10 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === 'highestScore'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            High Score Leaderboard
          </button>
        </div>
      </div>

      {/* Player's Personal Standing Strip */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center font-mono-num text-sm font-bold text-cyan-300">
            {myRank >= 0 ? `#${myRank + 1}` : '—'}
          </div>
          <div>
            <p className="text-sm font-bold text-white">{profile.username}</p>
            <p className="text-xs text-slate-400">
              {myRank >= 0 ? `Ranked #${myRank + 1} in Global Top 15` : 'Finish higher runs to enter Top 15'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6 text-right">
          <div>
            <p className="text-[11px] text-slate-400">Highest Level</p>
            <p className="font-mono-num text-sm font-bold text-cyan-300">Lv {profile.highestLevel}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">High Score</p>
            <p className="font-mono-num text-sm font-bold text-white">
              {profile.highestScore.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Best Distance</p>
            <p className="font-mono-num text-sm font-bold text-emerald-300">
              {profile.bestDistance.toLocaleString()}m
            </p>
          </div>
        </div>
      </div>

      {/* Leaderboard List */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
            <p className="text-sm">Loading global rankings...</p>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-red-300">{error}</div>
        ) : entries.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Trophy className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm text-slate-400">
              No racers recorded yet. Complete a run to claim Rank #1!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {entries.slice(0, 15).map((entry, idx) => {
              const rank = idx + 1;
              const isMe = entry.uid === profile.uid;
              const carName = getCarById(entry.selectedCar).name;

              return (
                <div
                  key={entry.uid}
                  className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                    isMe
                      ? 'bg-cyan-500/10'
                      : rank === 1
                      ? 'bg-amber-500/[0.06]'
                      : rank === 2
                      ? 'bg-slate-400/[0.04]'
                      : rank === 3
                      ? 'bg-orange-500/[0.05]'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Rank Indicator: Gold Crown, Silver Medal, Bronze Medal, Normal 4-15 */}
                    <div className="w-9 flex items-center justify-center shrink-0">
                      {rank === 1 ? (
                        <Crown className="w-6 h-6 text-amber-400 fill-amber-400/20" aria-label="Rank 1 Gold Crown" />
                      ) : rank === 2 ? (
                        <Medal className="w-6 h-6 text-slate-300" aria-label="Rank 2 Silver Medal" />
                      ) : rank === 3 ? (
                        <Award className="w-6 h-6 text-orange-400" aria-label="Rank 3 Bronze Medal" />
                      ) : (
                        <span className="font-mono-num text-sm font-bold text-slate-400">
                          {rank}
                        </span>
                      )}
                    </div>

                    {/* Google Avatar with Resilient Fallback */}
                    {entry.photoURL && !brokenAvatars[entry.uid] ? (
                      <img
                        src={entry.photoURL}
                        alt={`${entry.username} profile picture`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenAvatars((prev) => ({ ...prev, [entry.uid]: true }))
                        }
                        className={`w-10 h-10 rounded-full object-cover shrink-0 border ${
                          rank === 1
                            ? 'border-amber-400'
                            : rank === 2
                            ? 'border-slate-300'
                            : rank === 3
                            ? 'border-orange-400'
                            : 'border-slate-700'
                        }`}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-display text-lg font-bold text-cyan-300 shrink-0">
                        {entry.username.slice(0, 1).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-white truncate">
                          {entry.username}
                        </p>
                        {isMe && (
                          <span className="text-[11px] font-semibold text-cyan-400">
                            (You)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate">
                        {carName} · Best {entry.bestDistance.toLocaleString()}m
                      </p>
                    </div>
                  </div>

                  {/* Level + High Score Columns */}
                  <div className="flex items-center gap-5 shrink-0 text-right">
                    <div>
                      <p className="text-[10px] text-slate-400">Level</p>
                      <p
                        className={`font-mono-num text-sm font-bold ${
                          category === 'highestLevel' ? 'text-cyan-300' : 'text-slate-200'
                        }`}
                      >
                        Lv {entry.highestLevel}
                      </p>
                    </div>
                    <div className="min-w-[82px]">
                      <p className="text-[10px] text-slate-400">High Score</p>
                      <p
                        className={`font-mono-num text-sm font-bold ${
                          category === 'highestScore' ? 'text-amber-300' : 'text-slate-200'
                        }`}
                      >
                        {entry.highestScore.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
