import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Loader2, LogOut, ShieldCheck, Zap } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { generatePlayerCode } from '../game/cars';
import {
  checkUsernameAvailable,
  registerPlayerProfile,
  USERNAME_REGEX,
} from '../services/playerService';
import { PlayerProfile } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  mode: 'signin' | 'onboarding';
  firebaseUser: User | null;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onProfileCreated: (profile: PlayerProfile) => void;
  authError: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  mode,
  firebaseUser,
  onGoogleSignIn,
  onSignOut,
  onProfileCreated,
  authError,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [username, setUsername] = useState(() => {
    const raw = firebaseUser?.displayName ?? '';
    return raw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
  });
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<'idle' | 'available' | 'taken'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const handleSignInClick = async () => {
    soundEngine.playClick();
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const handleUsernameChange = (value: string) => {
    const sanitized = value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);
    setUsername(sanitized);
    setAvailability('idle');
    setFormError(null);
  };

  const handleCheckAvailability = async () => {
    if (!USERNAME_REGEX.test(username)) {
      setFormError('Use 3–20 characters (letters, numbers, underscores).');
      return;
    }
    setChecking(true);
    setFormError(null);
    try {
      const ok = await checkUsernameAvailable(username);
      setAvailability(ok ? 'available' : 'taken');
      if (!ok) {
        setFormError('That username is already claimed by another racer.');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to verify username.');
    } finally {
      setChecking(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    soundEngine.playClick();
    if (!USERNAME_REGEX.test(username)) {
      setFormError('Use 3–20 characters (letters, numbers, underscores).');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const created = await registerPlayerProfile(
        firebaseUser.uid,
        username,
        firebaseUser.photoURL
      );
      onProfileCreated(created);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create racer profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewCode = firebaseUser ? generatePlayerCode(firebaseUser.uid) : '';

  return (
    <div className="min-h-screen w-full bg-[#090D16] text-slate-100 relative overflow-hidden flex items-center justify-center p-4 sm:p-8">
      {/* Full-bleed atmospheric highway artwork with measured dark scrim */}
      <img
        src="/src/assets/images/menu_hero_banner_1796196379728.jpg"
        alt="Night highway battle scene"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090D16] via-[#090D16]/80 to-[#090D16]/55 pointer-events-none" />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero Identity */}
        <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-cyan-400">
            <Zap className="w-4 h-4" />
            <span>Vertical Highway Car Battle Racing</span>
          </div>
          <h1
            className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-white leading-[0.95]"
            style={{ textWrap: 'balance' }}
          >
            NITRO FURY
          </h1>
          <p className="text-slate-300 text-base leading-relaxed max-w-md mx-auto lg:mx-0">
            Tear through endless night expressways, collect Nitro and Rocket Pods, obliterate rival traffic, and climb the Global Top 15 leaderboard.
          </p>
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 text-xs text-slate-400">
            <span>Unlimited Levels</span>
            <span aria-hidden="true">·</span>
            <span>Homing Rockets</span>
            <span aria-hidden="true">·</span>
            <span>6 Battle Cars</span>
            <span aria-hidden="true">·</span>
            <span>Global Top 15</span>
          </div>
        </div>

        {/* Right Action Card */}
        <div className="lg:col-span-6">
          <div className="bg-[#111827]/95 backdrop-blur-md border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
            {mode === 'signin' ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <h2 className="font-display text-3xl font-bold text-white">
                    Driver Sign-In
                  </h2>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Sign in with Google to sync your coins, unlocked vehicles, garage upgrades, and Top 15 leaderboard rank across sessions.
                  </p>
                </div>

                {authError && (
                  <div className="rounded-xl bg-red-950/60 border border-red-800/70 px-4 py-3 text-sm text-red-200">
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSignInClick}
                  disabled={signingIn}
                  className="w-full h-13 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 active:scale-[0.99] disabled:opacity-60 text-slate-950 font-bold text-base flex items-center justify-center gap-3 transition-all cursor-pointer whitespace-nowrap"
                >
                  {signingIn ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#090D16"
                        d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.38-1.58 4.05-5.27 4.05-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 3.85 14.69 3 12.17 3 7.1 3 3 7.1 3 12.22s4.1 9.22 9.17 9.22c5.29 0 8.81-3.72 8.81-8.97 0-.6-.06-1.06-.15-1.37z"
                      />
                    </svg>
                  )}
                  <span>{signingIn ? 'Connecting Google...' : 'Sign in with Google'}</span>
                </button>

                <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-slate-400">
                    <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span>
                      Google sync keeps your coins, cars, and Top 15 records protected.
                    </span>
                  </div>
                  <PWAInstallButton variant="compact" />
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateAccount} className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-3xl font-bold text-white">
                      Choose Driver Handle
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Player ID <span className="font-mono-num text-cyan-300">{previewCode}</span>
                    </p>
                  </div>
                  {firebaseUser?.photoURL && !avatarBroken ? (
                    <img
                      src={firebaseUser.photoURL}
                      alt="Google profile avatar"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarBroken(true)}
                      className="w-12 h-12 rounded-full object-cover border border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-display text-xl font-bold text-cyan-300 shrink-0">
                      {(username[0] || firebaseUser?.displayName?.[0] || 'R').toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="racer-username" className="block text-sm font-medium text-slate-300">
                    Unique Username
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="racer-username"
                      type="text"
                      value={username}
                      onChange={(e) => handleUsernameChange(e.target.value)}
                      placeholder="e.g. ApexDrifter99"
                      minLength={3}
                      maxLength={20}
                      required
                      className="flex-1 h-12 px-4 rounded-xl bg-[#090D16] border border-slate-700 focus:border-cyan-400 focus:outline-none text-white text-sm font-medium placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleCheckAvailability}
                      disabled={checking || username.length < 3}
                      className="h-12 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {checking ? 'Checking...' : 'Check'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      3–20 characters · letters, numbers, underscores
                    </span>
                    {availability === 'available' && (
                      <span className="text-emerald-400 inline-flex items-center gap-1 font-medium">
                        <Check className="w-3.5 h-3.5" /> Available
                      </span>
                    )}
                  </div>
                </div>

                {formError && (
                  <div className="rounded-xl bg-red-950/60 border border-red-800/70 px-4 py-3 text-sm text-red-200">
                    {formError}
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={submitting || !USERNAME_REGEX.test(username)}
                    className="w-full h-12 rounded-xl bg-cyan-500 hover:bg-cyan-400 active:scale-[0.99] disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Driver Profile...</span>
                      </>
                    ) : (
                      <span>Create Profile & Start Racing</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      void onSignOut();
                    }}
                    className="w-full h-11 rounded-xl bg-transparent hover:bg-slate-800/80 text-slate-400 hover:text-slate-200 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Switch Google Account</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
