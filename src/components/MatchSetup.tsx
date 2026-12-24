import React from 'react';
import { ArrowLeft, Gamepad2, Keyboard, Play } from 'lucide-react';
import {
  CameraPerspective,
  ControlScheme,
  GameSettings,
  MARKER_SPECS,
  MarkerId,
  MatchConfig,
  MatchFormat,
  MatchRuleMode,
  OUTFIT_PRESETS,
  OutfitVariant,
  PlayerLoadout,
} from '../game/types';

interface MatchSetupProps {
  config: MatchConfig;
  settings: GameSettings;
  gamepadsDetected: number;
  onChangeConfig: (next: MatchConfig) => void;
  onChangeSettings: (next: GameSettings) => void;
  onStart: () => void;
  onBack: () => void;
}

const MARKER_LIST: MarkerId[] = ['standard', 'speedball', 'precision'];
const OUTFIT_LIST: OutfitVariant[] = ['ranger', 'ghost', 'striker', 'vanguard'];

function PlayerCard({
  playerNum,
  colorHex,
  loadout,
  onChange,
  controlHint,
}: {
  playerNum: 1 | 2;
  colorHex: string;
  loadout: PlayerLoadout;
  onChange: (next: PlayerLoadout) => void;
  controlHint: string;
}) {
  const spec = MARKER_SPECS[loadout.marker];

  return (
    <section
      className="bg-[#161c18]/95 border border-white/12 p-5 flex flex-col gap-4 rounded-sm"
      aria-label={`Player ${playerNum} Loadout`}
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div>
          <h2
            className="font-display text-2xl font-bold tracking-wider"
            style={{ color: colorHex }}
          >
            PLAYER {playerNum}
          </h2>
          <p className="text-xs text-[#aab6af]">{controlHint}</p>
        </div>
        <span
          className="text-xs font-mono-num font-bold tracking-wider whitespace-nowrap shrink-0"
          style={{ color: colorHex }}
        >
          {playerNum === 1 ? 'BLUE PAINT · LEFT' : 'RED PAINT · RIGHT'}
        </span>
      </div>

      {/* Character outfit */}
      <div>
        <div className="text-xs font-semibold text-[#b9c4be] mb-2">Character Appearance</div>
        <div className="grid grid-cols-2 gap-1.5">
          {OUTFIT_LIST.map((oId) => {
            const o = OUTFIT_PRESETS[oId];
            const active = loadout.outfit === oId;
            return (
              <button
                key={oId}
                type="button"
                onClick={() => onChange({ ...loadout, outfit: oId })}
                className={`text-left px-3 py-2 text-xs rounded-sm border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#28322c] border-white/45 text-[#f4f7f5]'
                    : 'bg-[#111513] border-white/10 text-[#9ba8a0] hover:border-white/25'
                }`}
              >
                <div className="font-semibold truncate">{o.name}</div>
                <div className="text-[11px] text-[#8d9a92] truncate">
                  {o.helmetStyle === 'tactical' ? 'Helmet' : 'Headwrap'} ·{' '}
                  {o.harnessType === 'plate' ? 'Vest' : 'Harness'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Marker selector */}
      <div>
        <div className="text-xs font-semibold text-[#b9c4be] mb-2">Paintball Marker</div>
        <div className="grid grid-cols-3 gap-1.5 mb-3">
          {MARKER_LIST.map((mId) => {
            const m = MARKER_SPECS[mId];
            const active = loadout.marker === mId;
            return (
              <button
                key={mId}
                type="button"
                onClick={() => onChange({ ...loadout, marker: mId })}
                className={`px-2 py-2 text-xs font-semibold rounded-sm border transition-colors cursor-pointer whitespace-nowrap truncate ${
                  active
                    ? 'text-[#111513] border-transparent'
                    : 'bg-[#111513] border-white/10 text-[#c5d0c9] hover:border-white/25'
                }`}
                style={active ? { backgroundColor: colorHex } : undefined}
              >
                {mId === 'standard' ? 'Standard' : mId === 'speedball' ? 'Speedball' : 'Precision'}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-[#dce4df] font-semibold">{spec.name}</div>
        <div className="text-[11px] text-[#98a59d] mb-2.5">{spec.role}</div>

        <div className="grid grid-cols-3 gap-3 text-[11px]">
          {[
            ['Fire Rate', spec.rateRating],
            ['Accuracy', spec.accuracyRating],
            ['Range', spec.rangeRating],
          ].map(([label, val]) => (
            <div key={label as string}>
              <div className="flex justify-between text-[#a9b6ae] mb-1">
                <span>{label}</span>
                <span className="font-mono-num">{val}/10</span>
              </div>
              <div className="h-1.5 bg-[#0e1210] rounded-sm overflow-hidden">
                <div
                  className="h-full"
                  style={{ width: `${(val as number) * 10}%`, backgroundColor: colorHex }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2.5 text-[11px] text-[#98a59d] font-mono-num">
          Hopper {spec.magSize} · Reserve {spec.reserveAmmo} · {spec.muzzleVelocity} m/s ·{' '}
          {spec.supportedFireModes.join('/').toUpperCase()}
        </div>
      </div>
    </section>
  );
}

export const MatchSetup: React.FC<MatchSetupProps> = ({
  config,
  settings,
  gamepadsDetected,
  onChangeConfig,
  onChangeSettings,
  onStart,
  onBack,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-6 bg-[#0d120f]/82 overflow-y-auto"
      data-ui-control="true"
    >
      <div className="w-full max-w-5xl bg-[#131815] border border-white/15 p-6 md:p-7 rounded-sm shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/12 pb-4 mb-5">
          <div>
            <h1 className="font-display text-4xl font-extrabold tracking-wider text-[#f4f7f5]">
              LOCAL 1V1 MATCH SETUP
            </h1>
            <p className="text-xs text-[#a5b2aa]">
              Woodland Combat Field · Vertical Split-Screen ·{' '}
              {gamepadsDetected > 0
                ? `${gamepadsDetected} Gamepad${gamepadsDetected > 1 ? 's' : ''} connected`
                : 'No gamepad detected (Arrow keys active as P1 fallback)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#1c241f] hover:bg-[#27312b] border border-white/12 text-[#dce4df] rounded-sm cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>MENU</span>
          </button>
        </div>

        {/* Dual Player Loadout Panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          <PlayerCard
            playerNum={1}
            colorHex="#3b94ff"
            loadout={config.p1}
            onChange={(p1) => onChangeConfig({ ...config, p1 })}
            controlHint={
              gamepadsDetected >= 1
                ? 'Gamepad 1 (Sticks Move/Aim · RT Shoot · LT Aim · A Jump · B Reload)'
                : 'Gamepad 1 (Fallback: Arrows Move · J/L/I/K Look · Enter Shoot · M Reload)'
            }
          />
          <PlayerCard
            playerNum={2}
            colorHex="#f04a40"
            loadout={config.p2}
            onChange={(p2) => onChangeConfig({ ...config, p2 })}
            controlHint={
              settings.controlScheme === 'dual_gamepad'
                ? 'Gamepad 2 (Sticks Move/Aim · RT Shoot · LT Aim · A Jump · B Reload)'
                : 'Keyboard + Mouse (WASD · Mouse Aim · LMB Shoot · RMB Aim · R Reload)'
            }
          />
        </div>

        {/* Match Options Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          <div>
            <div className="text-[11px] font-semibold text-[#9aa8a0] mb-1.5">Match Format</div>
            <div className="flex gap-1">
              {([3, 5, 7] as MatchFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, format: f })}
                  className={`flex-1 py-2 text-xs font-mono-num font-bold rounded-sm border cursor-pointer whitespace-nowrap ${
                    config.format === f
                      ? 'bg-[#f0b429] text-[#111513] border-transparent'
                      : 'bg-[#1a211d] text-[#c7d2cc] border-white/10'
                  }`}
                >
                  BO{f}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#9aa8a0] mb-1.5">Game Rules</div>
            <div className="flex gap-1">
              {(
                [
                  ['elimination', '1-Hit Elim'],
                  ['casual', '3-Hit Casual'],
                ] as Array<[MatchRuleMode, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, ruleMode: m })}
                  className={`flex-1 py-2 text-xs font-semibold rounded-sm border cursor-pointer whitespace-nowrap ${
                    config.ruleMode === m
                      ? 'bg-[#f0b429] text-[#111513] border-transparent'
                      : 'bg-[#1a211d] text-[#c7d2cc] border-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#9aa8a0] mb-1.5">Camera Perspective</div>
            <div className="flex gap-1">
              {(
                [
                  ['first', '1st Person'],
                  ['third', '3rd Person'],
                ] as Array<[CameraPerspective, string]>
              ).map(([p, label]) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, perspective: p })}
                  className={`flex-1 py-2 text-xs font-semibold rounded-sm border cursor-pointer whitespace-nowrap ${
                    settings.perspective === p
                      ? 'bg-[#f0b429] text-[#111513] border-transparent'
                      : 'bg-[#1a211d] text-[#c7d2cc] border-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#9aa8a0] mb-1.5">Input Assignment</div>
            <div className="flex gap-1">
              {(
                [
                  ['gamepad_kbm', 'Pad + KB/M'],
                  ['dual_gamepad', '2 Gamepads'],
                ] as Array<[ControlScheme, string]>
              ).map(([cs, label]) => (
                <button
                  key={cs}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, controlScheme: cs })}
                  className={`flex-1 py-2 text-xs font-semibold rounded-sm border cursor-pointer whitespace-nowrap ${
                    settings.controlScheme === cs
                      ? 'bg-[#f0b429] text-[#111513] border-transparent'
                      : 'bg-[#1a211d] text-[#c7d2cc] border-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Controls Reference + Start CTA */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-t border-white/12 pt-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-[#aebbb3]">
            <span className="flex items-center gap-1.5">
              <Gamepad2 className="w-3.5 h-3.5 text-[#3b94ff]" />
              <span>P1: Sticks · RT Fire · LT Aim · A Jump · B Reload · Y Mode · RB Crouch</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-[#f04a40]" />
              <span>P2: WASD · Mouse · LMB Fire · RMB Aim · Space Jump · Shift Sprint · C Crouch · R Reload</span>
            </span>
          </div>

          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="flex items-center justify-center gap-2.5 px-8 py-3 bg-[#f0b429] hover:bg-[#f7c54f] text-[#111513] font-display text-2xl font-extrabold tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>START MATCH</span>
          </button>
        </div>
      </div>
    </div>
  );
};
