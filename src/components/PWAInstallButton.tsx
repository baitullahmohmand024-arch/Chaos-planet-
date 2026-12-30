import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className={`game-btn flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-[#1677FF] font-bold text-white shadow-[0_3px_0_#1D4ED8] ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="h-4 w-4" />
        Install Offline App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="game-btn flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/25 bg-[#1677FF] px-3 py-1.5 text-xs font-bold text-white"
        >
          <Download className="h-3.5 w-3.5" />
          Install Offline
        </button>
        {showIOSGuide && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-slate-900 shadow-2xl">
              <h3 className="font-display text-xl font-bold">Install on iPhone / iPad</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Choose <strong>Add to Home Screen</strong> to play offline anytime.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full cursor-pointer rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-300 bg-slate-900/90 px-3.5 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5" />
      Offline Mode · Playing from local device cache
    </div>
  );
};
