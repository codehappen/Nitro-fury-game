import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    soundEngine.playClick();
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="bg-[#111827] border border-cyan-500/35 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Install on Your Phone</p>
              <p className="text-xs text-slate-400">
                Add Nitro Fury to your home screen for full-screen gameplay and offline access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClick()}
            className="px-5 h-11 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isInstallable ? 'Install App' : 'How to Install'}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="h-11 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{isInstallable ? 'Install App' : 'Install on Phone'}</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-white leading-none">
                  Install Nitro Fury on Phone
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Launches full-screen from your home screen with offline support.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowGuide(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-slate-300">
              {!isIOS && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-cyan-400">
                    Android (Chrome){isAndroid ? ' — Recommended' : ''}
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-slate-300 leading-relaxed">
                    <li>Open the game link directly in Google Chrome on your Android phone.</li>
                    <li>Tap the three-dot menu (⋮) in the top-right corner.</li>
                    <li>
                      Tap <strong className="text-white">Add to Home screen</strong> or{' '}
                      <strong className="text-white">Install app</strong>, then confirm{' '}
                      <strong className="text-white">Install</strong>.
                    </li>
                  </ol>
                </div>
              )}

              <div className="space-y-1.5 pt-3 border-t border-slate-800">
                <p className="text-xs font-bold text-amber-300">
                  iPhone / iPad (Safari){isIOS ? ' — Your Device' : ''}
                </p>
                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-300 leading-relaxed">
                  <li>Open the game link directly in Safari on your iPhone.</li>
                  <li>
                    Tap the <strong className="text-white">Share</strong> button at the bottom toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-white">Add to Home Screen</strong>, then tap{' '}
                    <strong className="text-white">Add</strong>.
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-11 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
