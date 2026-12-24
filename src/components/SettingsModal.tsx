import React from 'react';
import { X } from 'lucide-react';
import { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/72"
      data-ui-control="true"
      role="dialog"
      aria-label="Game Settings"
    >
      <div className="w-full max-w-md bg-[#141916] border border-white/18 p-6 rounded-sm shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/12 pb-3 mb-5">
          <h2 className="font-display text-3xl font-bold tracking-wider text-[#f4f7f5]">
            SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded-sm cursor-pointer text-[#c9d4ce]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 text-sm">
          <label className="block">
            <div className="flex justify-between text-xs text-[#b8c4bc] mb-1">
              <span>Field of View (FOV)</span>
              <span className="font-mono-num text-[#f0b429]">{settings.fov}°</span>
            </div>
            <input
              type="range"
              min={60}
              max={95}
              step={1}
              value={settings.fov}
              onChange={(e) => onChange({ ...settings, fov: Number(e.target.value) })}
              className="w-full accent-[#f0b429]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs text-[#b8c4bc] mb-1">
              <span>Mouse Sensitivity (Player 2)</span>
              <span className="font-mono-num text-[#f0b429]">
                {settings.mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.4}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) =>
                onChange({ ...settings, mouseSensitivity: Number(e.target.value) })
              }
              className="w-full accent-[#f0b429]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs text-[#b8c4bc] mb-1">
              <span>Gamepad Sensitivity (Player 1)</span>
              <span className="font-mono-num text-[#f0b429]">
                {settings.gamepadSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.1}
              value={settings.gamepadSensitivity}
              onChange={(e) =>
                onChange({ ...settings, gamepadSensitivity: Number(e.target.value) })
              }
              className="w-full accent-[#f0b429]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs text-[#b8c4bc] mb-1">
              <span>Master Audio Volume</span>
              <span className="font-mono-num text-[#f0b429]">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) =>
                onChange({ ...settings, volume: Number(e.target.value), muted: false })
              }
              className="w-full accent-[#f0b429]"
            />
          </label>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[#c7d2cc]">Default Camera Perspective</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onChange({ ...settings, perspective: 'first' })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm cursor-pointer ${
                  settings.perspective === 'first'
                    ? 'bg-[#f0b429] text-[#111513]'
                    : 'bg-[#212924] text-[#c4cfc9]'
                }`}
              >
                1st Person
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...settings, perspective: 'third' })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm cursor-pointer ${
                  settings.perspective === 'third'
                    ? 'bg-[#f0b429] text-[#111513]'
                    : 'bg-[#212924] text-[#c4cfc9]'
                }`}
              >
                3rd Person
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between text-xs text-[#c7d2cc] cursor-pointer pt-1">
            <span>Invert Vertical Look Axis</span>
            <input
              type="checkbox"
              checked={settings.invertY}
              onChange={(e) => onChange({ ...settings, invertY: e.target.checked })}
              className="accent-[#f0b429] w-4 h-4"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full mt-6 py-2.5 bg-[#f0b429] hover:bg-[#f6c44d] text-[#111513] font-display text-xl font-bold tracking-wider rounded-sm cursor-pointer"
        >
          DONE
        </button>
      </div>
    </div>
  );
};
