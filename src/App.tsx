import { useCallback, useEffect, useRef, useState } from 'react';
import { MatchSetup } from './components/MatchSetup';
import { ResultModal } from './components/ResultModal';
import { SettingsModal } from './components/SettingsModal';
import { SplitScreenHud } from './components/SplitScreenHud';
import { TitleScreen } from './components/TitleScreen';
import { PaintballEngine } from './game/engine';
import {
  DEFAULT_MATCH_CONFIG,
  DEFAULT_SETTINGS,
  GameScreen,
  GameSettings,
  HudSnapshot,
  MatchConfig,
} from './game/types';

const SETTINGS_KEY = 'paintball_wars_settings_v1';
const CONFIG_KEY = 'paintball_wars_config_v1';

function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PaintballEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() =>
    loadSaved(SETTINGS_KEY, DEFAULT_SETTINGS),
  );
  const [config, setConfig] = useState<MatchConfig>(() =>
    loadSaved(CONFIG_KEY, DEFAULT_MATCH_CONFIG),
  );
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Mount Three.js split-screen engine once inside isolated sibling container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSettings = loadSaved(SETTINGS_KEY, DEFAULT_SETTINGS);
    const initialConfig = loadSaved(CONFIG_KEY, DEFAULT_MATCH_CONFIG);
    const engine = new PaintballEngine(mount, initialConfig, initialSettings, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startMatch('local1v1');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Persist & forward settings
  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    engineRef.current?.updateSettings(next);
  }, []);

  // Persist & forward match configuration
  const handleConfigChange = useCallback((next: MatchConfig) => {
    setConfig(next);
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    engineRef.current?.updateConfig(next);
  }, []);

  const navigateScreen = useCallback((next: GameScreen) => {
    setSettingsOpen(false);
    engineRef.current?.setScreen(next);
  }, []);

  const handlePlay = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.startMatch('local1v1');
  }, []);

  const handleTraining = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.startMatch('training');
  }, []);

  const handleToggleMute = useCallback(() => {
    handleSettingsChange({ ...settings, muted: !settings.muted });
  }, [settings, handleSettingsChange]);

  const handleTogglePerspective = useCallback(() => {
    const next = settings.perspective === 'first' ? 'third' : 'first';
    handleSettingsChange({ ...settings, perspective: next });
  }, [settings, handleSettingsChange]);

  // Global keyboard shortcuts (Enter/Space on title, Escape/P pause)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const screen = hud?.screen ?? 'title';
      if (settingsOpen && e.code === 'Escape') {
        setSettingsOpen(false);
        return;
      }
      if (screen === 'title' && !settingsOpen && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handlePlay();
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screen === 'playing') {
          engineRef.current?.setScreen('paused');
        } else if (screen === 'paused') {
          engineRef.current?.setScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud?.screen, settingsOpen, handlePlay]);

  const screen = hud?.screen ?? 'title';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#111513]">
      {/* Isolated WebGL Canvas Container (never unmounted by React HUD updates) */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full z-0"
        data-testid="canvas-mount"
      />

      {/* TITLE SCREEN */}
      {screen === 'title' && !settingsOpen && (
        <TitleScreen
          gamepadsDetected={hud?.gamepadsDetected ?? 0}
          onPlay={handlePlay}
          onLocal1v1={() => navigateScreen('setup')}
          onTraining={handleTraining}
          onSettings={() => setSettingsOpen(true)}
          onExit={() => navigateScreen('exited')}
        />
      )}

      {/* MATCH SETUP */}
      {screen === 'setup' && !settingsOpen && (
        <MatchSetup
          config={config}
          settings={settings}
          gamepadsDetected={hud?.gamepadsDetected ?? 0}
          onChangeConfig={handleConfigChange}
          onChangeSettings={handleSettingsChange}
          onStart={handlePlay}
          onBack={() => navigateScreen('title')}
        />
      )}

      {/* ACTIVE GAMEPLAY HUD (VERTICAL SPLIT-SCREEN OR TRAINING) */}
      {(screen === 'playing' || screen === 'paused') && hud && (
        <SplitScreenHud
          hud={hud}
          muted={settings.muted}
          onToggleMute={handleToggleMute}
          onTogglePerspective={handleTogglePerspective}
          onPause={() => navigateScreen(screen === 'paused' ? 'playing' : 'paused')}
          onResetTargets={() => engineRef.current?.resetTrainingTargets()}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'paused' && !settingsOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/68"
          data-ui-control="true"
          role="dialog"
          aria-label="Game Paused"
        >
          <div className="w-full max-w-sm bg-[#141916] border border-white/18 p-6 rounded-sm shadow-2xl text-center">
            <h2 className="font-display text-4xl font-extrabold tracking-wider text-[#f4f7f5] mb-5">
              PAUSED
            </h2>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => navigateScreen('playing')}
                className="py-2.5 bg-[#f0b429] hover:bg-[#f6c44d] text-[#111513] font-display text-xl font-bold tracking-wider rounded-sm cursor-pointer"
              >
                RESUME
              </button>
              <button
                type="button"
                onClick={() =>
                  engineRef.current?.startMatch(hud?.mode === 'training' ? 'training' : 'local1v1')
                }
                className="py-2.5 bg-[#222b26] hover:bg-[#2c3831] border border-white/15 text-[#eef2ef] font-display text-xl font-bold tracking-wider rounded-sm cursor-pointer"
              >
                RESTART MATCH
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="py-2.5 bg-[#1b221e] hover:bg-[#26302a] border border-white/12 text-[#d4ded8] font-display text-lg font-bold tracking-wider rounded-sm cursor-pointer"
              >
                SETTINGS
              </button>
              <button
                type="button"
                onClick={() => navigateScreen('title')}
                className="py-2.5 bg-[#181e1a] hover:bg-[#2c1a19] border border-white/10 text-[#c3cec7] font-display text-lg font-bold tracking-wider rounded-sm cursor-pointer"
              >
                MAIN MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESULT SCREEN */}
      {screen === 'result' && hud && (
        <ResultModal
          hud={hud}
          onRematch={handlePlay}
          onSetup={() => navigateScreen('setup')}
          onMenu={() => navigateScreen('title')}
        />
      )}

      {/* EXIT SCREEN */}
      {screen === 'exited' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/78"
          data-ui-control="true"
        >
          <div className="max-w-sm w-full bg-[#141916] border border-white/15 p-7 rounded-sm text-center">
            <h2 className="font-display text-4xl font-bold text-[#f4f7f5] mb-2">
              THANKS FOR PLAYING
            </h2>
            <p className="text-xs text-[#9eaba3] mb-6">
              Close this tab to exit, or jump back into the Woodland Combat Field.
            </p>
            <button
              type="button"
              onClick={() => navigateScreen('title')}
              className="px-6 py-2.5 bg-[#f0b429] hover:bg-[#f6c44d] text-[#111513] font-display text-xl font-bold tracking-wider rounded-sm cursor-pointer"
            >
              RETURN TO MENU
            </button>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  );
}
