import React, { useEffect, useRef, useState } from 'react';
import { ChaosPlanetEngine } from './game/engine';
import {
  loadProgress,
  recordCompletedRun,
  resetProgress,
  updateCharacterProgress,
  updateSettingsProgress,
} from './game/storage';
import {
  CharacterConfig,
  GameSettings,
  HUDState,
  PlayerProgress,
  RunResult,
  VirtualInputState,
  WeatherMode,
} from './game/types';
import { StartScreen } from './components/StartScreen';
import { GameHUD } from './components/GameHUD';
import { CustomizeModal } from './components/CustomizeModal';
import { SettingsModal } from './components/SettingsModal';
import { ResultsScreen } from './components/ResultsScreen';
import { PauseMenu } from './components/PauseMenu';
import { RoadmapModal } from './components/RoadmapModal';
import { OfflineIndicator } from './components/PWAInstallButton';

type OverlayModal = 'none' | 'customize' | 'settings' | 'modes';

const INITIAL_HUD: HUDState = {
  phase: 'lobby',
  countdownValue: 3,
  elapsedMs: 0,
  checkpointIndex: 0,
  totalCheckpoints: 2,
  starsCollected: 0,
  totalStars: 5,
  falls: 0,
  dashCooldownRatio: 1,
  speedNormalized: 0,
  onIce: false,
  zoneLabel: 'Start Plaza',
  bannerMessage: null,
  progressRatio: 0,
  result: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ChaosPlanetEngine | null>(null);
  const progressRef = useRef<PlayerProgress>(loadProgress());

  const [progress, setProgress] = useState<PlayerProgress>(progressRef.current);
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [lastResult, setLastResult] = useState<RunResult | null>(null);
  const [modal, setModal] = useState<OverlayModal>('none');
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new ChaosPlanetEngine(
        container,
        progressRef.current.character,
        progressRef.current.settings,
        {
          onHudUpdate: (nextHud) => {
            setHud(nextHud);
          },
          onFinishRun: (stats) => {
            const { nextProgress, result } = recordCompletedRun(
              progressRef.current,
              stats
            );
            progressRef.current = nextProgress;
            setProgress(nextProgress);
            setLastResult(result);
          },
          onWebglError: (msg) => {
            setWebglError(msg);
          },
        }
      );
      engineRef.current = engine;
    } catch {
      setWebglError('WebGL 3D rendering is unavailable on this browser.');
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handlePlay = () => {
    engineRef.current?.sound.playClick();
    setLastResult(null);
    setModal('none');
    engineRef.current?.startRun();
  };

  const handleOpenCustomize = () => {
    engineRef.current?.sound.playClick();
    setModal('customize');
    engineRef.current?.setCustomizePreview(true);
  };

  const handleCloseCustomize = () => {
    engineRef.current?.sound.playClick();
    setModal('none');
    engineRef.current?.setCustomizePreview(false);
  };

  const handleCharacterChange = (nextChar: CharacterConfig) => {
    const next = updateCharacterProgress(progressRef.current, nextChar);
    progressRef.current = next;
    setProgress(next);
    engineRef.current?.updateCharacter(nextChar);
  };

  const handleSettingsChange = (nextSettings: GameSettings) => {
    const next = updateSettingsProgress(progressRef.current, nextSettings);
    progressRef.current = next;
    setProgress(next);
    engineRef.current?.updateSettings(nextSettings);
  };

  const handleWeatherChange = (weather: WeatherMode) => {
    engineRef.current?.sound.playClick();
    handleSettingsChange({ ...progressRef.current.settings, weather });
  };

  const handleToggleMute = () => {
    const current = progressRef.current.settings;
    const nextMaster = current.masterVolume > 0.01 ? 0 : 0.75;
    handleSettingsChange({ ...current, masterVolume: nextMaster });
  };

  const handleResetProgress = () => {
    const fresh = resetProgress();
    progressRef.current = fresh;
    setProgress(fresh);
    engineRef.current?.updateCharacter(fresh.character);
    engineRef.current?.updateSettings(fresh.settings);
  };

  const handleVirtualInput = (next: Partial<VirtualInputState>) => {
    engineRef.current?.setVirtualInput(next);
  };

  const handlePause = () => {
    engineRef.current?.sound.playClick();
    engineRef.current?.setPaused(true);
  };

  const handleResume = () => {
    engineRef.current?.sound.playClick();
    setModal('none');
    engineRef.current?.setPaused(false);
  };

  const handleLobby = () => {
    engineRef.current?.sound.playClick();
    setModal('none');
    setLastResult(null);
    engineRef.current?.returnToLobby();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#56CCF2]">
      {/* Dedicated Isolated Full-Viewport WebGL Mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="CHAOS PLANET 3D Game World"
      />

      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/90 p-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-800 p-6">
            <h2 className="font-display text-2xl font-bold">3D View Unavailable</h2>
            <p className="mt-2 text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Lobby Start Screen */}
      {hud.phase === 'lobby' && modal === 'none' && (
        <StartScreen
          progress={progress}
          onPlay={handlePlay}
          onOpenCustomize={handleOpenCustomize}
          onOpenSettings={() => {
            engineRef.current?.sound.playClick();
            setModal('settings');
          }}
          onOpenModes={() => {
            engineRef.current?.sound.playClick();
            setModal('modes');
          }}
          onChangeWeather={handleWeatherChange}
        />
      )}

      {/* Active Gameplay HUD & Mobile Controls */}
      {(hud.phase === 'countdown' || hud.phase === 'playing') && (
        <GameHUD
          hud={hud}
          muted={progress.settings.masterVolume <= 0.01}
          touchMode={progress.settings.touchControls}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handlePlay}
          onRecenterCamera={() => engineRef.current?.recenterCamera()}
          onVirtualInput={handleVirtualInput}
        />
      )}

      {/* Pause Menu */}
      {hud.phase === 'paused' && modal === 'none' && (
        <PauseMenu
          onResume={handleResume}
          onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
          onRestart={handlePlay}
          onSettings={() => setModal('settings')}
          onLobby={handleLobby}
        />
      )}

      {/* Finish Line Results Screen */}
      {hud.phase === 'finished' && lastResult && modal === 'none' && (
        <ResultsScreen
          result={lastResult}
          progress={progress}
          onPlayAgain={handlePlay}
          onLobby={handleLobby}
        />
      )}

      {/* Live 3D Character Customization Modal */}
      {modal === 'customize' && (
        <CustomizeModal
          character={progress.character}
          onChange={handleCharacterChange}
          onClose={handleCloseCustomize}
        />
      )}

      {/* Settings Modal */}
      {modal === 'settings' && (
        <SettingsModal
          settings={progress.settings}
          onChange={handleSettingsChange}
          onResetProgress={handleResetProgress}
          onClose={() => {
            engineRef.current?.sound.playClick();
            setModal('none');
          }}
        />
      )}

      {/* Modes & Honest Roadmap Modal */}
      {modal === 'modes' && (
        <RoadmapModal
          progress={progress}
          onPlayCrazyRace={handlePlay}
          onClose={() => {
            engineRef.current?.sound.playClick();
            setModal('none');
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
