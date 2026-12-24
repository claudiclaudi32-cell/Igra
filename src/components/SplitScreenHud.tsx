import React from 'react';
import { Eye, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { formatClock } from '../game/rules';
import { HudSnapshot, PlayerHudState } from '../game/types';

interface SplitScreenHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePerspective: () => void;
  onPause: () => void;
  onResetTargets: () => void;
}

function PlayerCrosshair({ p, color }: { p: PlayerHudState; color: string }) {
  const gap = p.aiming ? 4 : p.sprinting ? 14 : 8;
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
      {/* Center tactical dot */}
      <div
        className="w-1 h-1 rounded-full mx-auto"
        style={{ backgroundColor: color, boxShadow: '0 0 2px rgba(0,0,0,0.9)' }}
      />
      {/* 4 clean crosshair ticks */}
      <div
        className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/90 shadow-sm"
        style={{ bottom: `${gap}px` }}
      />
      <div
        className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/90 shadow-sm"
        style={{ top: `${gap}px` }}
      />
      <div
        className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/90 shadow-sm"
        style={{ right: `${gap}px` }}
      />
      <div
        className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/90 shadow-sm"
        style={{ left: `${gap}px` }}
      />

      {/* Dynamic X Hitmarker */}
      {p.hitMarkerAlpha > 0.05 && (
        <svg
          viewBox="0 0 36 36"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9"
          style={{ opacity: p.hitMarkerAlpha }}
        >
          <path
            d="M7 7 L14 14 M29 7 L22 14 M7 29 L14 22 M29 29 L22 22"
            stroke="#f0b429"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Reload progress bar under crosshair */}
      {p.reloading && (
        <div className="absolute left-1/2 -translate-x-1/2 top-7 w-16 h-1.5 bg-black/70 overflow-hidden rounded-sm">
          <div
            className="h-full"
            style={{ width: `${Math.round(p.reloadProgress * 100)}%`, backgroundColor: color }}
          />
        </div>
      )}
    </div>
  );
}

function PlayerCornerPanel({
  p,
  align,
  color,
  ruleMode,
}: {
  p: PlayerHudState;
  align: 'left' | 'right';
  color: string;
  ruleMode: HudSnapshot['ruleMode'];
}) {
  return (
    <div
      className={`absolute bottom-3 ${
        align === 'left' ? 'left-3 items-start' : 'right-3 items-end'
      } flex flex-col gap-1 pointer-events-none`}
    >
      {/* Health / Elimination Pips (only 3 pips in casual mode, 1 clean socket in elimination) */}
      <div className="flex items-center gap-1.5">
        {Array.from({ length: p.maxHp }).map((_, idx) => {
          const full = idx < p.hp;
          return (
            <div
              key={idx}
              className="w-5 h-2.5 border border-black/70 rounded-[2px]"
              style={{
                backgroundColor: full ? color : 'rgba(15,18,16,0.65)',
                opacity: full ? 1 : 0.45,
              }}
              aria-label={full ? 'Active life' : 'Hit taken'}
            />
          );
        })}
        <span className="text-[11px] font-semibold tracking-wider text-white text-outline">
          {p.eliminated ? 'OUT' : ruleMode === 'elimination' ? 'ACTIVE' : `${p.hp}/${p.maxHp}`}
        </span>
      </div>

      {/* Main Ammo Readout (2.5:1 hero-to-kicker hierarchy) */}
      <div
        className={`flex items-baseline gap-2 bg-[#0d110f]/78 px-3 py-1.5 border border-white/15 rounded-sm ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <span className="font-mono-num text-3xl font-bold leading-none text-[#f4f7f5]">
          {p.ammo}
        </span>
        <span className="font-mono-num text-xs text-[#9eaba3] leading-none">
          / {p.reserveAmmo}
        </span>
        <span className="text-[11px] font-bold tracking-wider uppercase" style={{ color }}>
          {p.fireMode}
        </span>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[#dce4df] text-outline">
        <span className="font-semibold">{p.markerName}</span>
        {p.crouching && (
          <>
            <span>·</span>
            <span className="text-[#f0b429]">CROUCH</span>
          </>
        )}
        {p.sprinting && (
          <>
            <span>·</span>
            <span className="text-[#f0b429]">SPRINT</span>
          </>
        )}
      </div>
    </div>
  );
}

export const SplitScreenHud: React.FC<SplitScreenHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onTogglePerspective,
  onPause,
  onResetTargets,
}) => {
  const isTraining = hud.mode === 'training';
  const activeSolo = hud.p2;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none" data-screen="playing-hud">
      {/* TRAINING MODE FULL-VIEWPORT HUD */}
      {isTraining ? (
        <div className="relative w-full h-full">
          <PlayerCrosshair p={activeSolo} color="#f0b429" />
          <PlayerCornerPanel p={activeSolo} align="left" color="#f0b429" ruleMode={hud.ruleMode} />

          {/* Top-center training stats */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-[#0d110f]/82 px-5 py-2 border border-white/15 rounded-sm">
            <span className="font-display text-lg font-bold tracking-wider text-[#f0b429]">
              TRAINING RANGE
            </span>
            <span className="text-xs text-[#c7d2cc] font-mono-num">
              TARGETS {hud.trainingTotalTargets - hud.trainingTargetsRemaining}/{hud.trainingTotalTargets}
            </span>
            <span className="text-xs text-[#c7d2cc] font-mono-num">
              HITS {hud.trainingHits}
            </span>
            <button
              type="button"
              tabIndex={-1}
              data-ui-control="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetTargets();
              }}
              className="pointer-events-auto flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#222b25] hover:bg-[#313d35] text-white rounded-sm cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset [T]</span>
            </button>
          </div>
        </div>
      ) : (
        /* TRUE VERTICAL SPLIT-SCREEN HUD (LEFT = P1 BLUE, RIGHT = P2 RED) */
        <div className="relative w-full h-full flex">
          {/* LEFT HALF: PLAYER 1 (BLUE) */}
          <section
            className="relative w-1/2 h-full overflow-hidden"
            data-testid="hud-p1"
            aria-label="Player 1 View"
          >
            {/* Subtle photographic lens edge vignette */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(10,10,8,0.34) 100%)',
              }}
            />
            {/* Paint hit screen vignette */}
            {hud.p1.hitScreenFlash > 0.04 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  boxShadow: 'inset 0 0 110px 36px rgba(230, 50, 40, 0.72)',
                  opacity: hud.p1.hitScreenFlash,
                }}
              />
            )}

            <div className="absolute top-3 left-3 flex items-center gap-2 text-xs font-display font-bold tracking-wider text-[#4ea0ff] text-outline">
              <span>{hud.p1.name}</span>
              <span className="font-mono-num text-[#eef2ef] text-[11px]">
                {hud.p1.gamepadConnected ? 'PAD' : 'ARROWS'}
              </span>
            </div>

            {!hud.p1.eliminated && <PlayerCrosshair p={hud.p1} color="#3b94ff" />}
            <PlayerCornerPanel p={hud.p1} align="left" color="#3b94ff" ruleMode={hud.ruleMode} />

            {hud.p1.eliminated && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/38">
                <div className="font-display text-5xl font-extrabold tracking-widest text-[#ff5a50] text-outline">
                  ELIMINATED
                </div>
              </div>
            )}
          </section>

          {/* CRISP VERTICAL SPLIT-SCREEN DIVIDER */}
          <div
            className="w-[3px] h-full bg-[#0b0e0c] border-x border-white/30 shrink-0 z-20"
            data-testid="split-divider"
          />

          {/* RIGHT HALF: PLAYER 2 (RED) */}
          <section
            className="relative w-1/2 h-full overflow-hidden"
            data-testid="hud-p2"
            aria-label="Player 2 View"
          >
            {/* Subtle photographic lens edge vignette */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(10,10,8,0.34) 100%)',
              }}
            />
            {/* Paint hit screen vignette */}
            {hud.p2.hitScreenFlash > 0.04 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  boxShadow: 'inset 0 0 110px 36px rgba(26, 124, 255, 0.72)',
                  opacity: hud.p2.hitScreenFlash,
                }}
              />
            )}

            <div className="absolute top-3 right-32 flex items-center gap-2 text-xs font-display font-bold tracking-wider text-[#ff5e54] text-outline whitespace-nowrap">
              <span className="font-mono-num text-[#eef2ef] text-[11px]">KB+M</span>
              <span>{hud.p2.name}</span>
            </div>

            {!hud.p2.eliminated && <PlayerCrosshair p={hud.p2} color="#f04a40" />}
            <PlayerCornerPanel p={hud.p2} align="right" color="#f04a40" ruleMode={hud.ruleMode} />

            {hud.p2.eliminated && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/38">
                <div className="font-display text-5xl font-extrabold tracking-widest text-[#4ea0ff] text-outline">
                  ELIMINATED
                </div>
              </div>
            )}
          </section>

          {/* SHARED TOP-CENTER SCOREBOARD */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 flex items-center bg-[#0d110f]/90 border border-white/20 rounded-sm shadow-lg">
            <div className="px-3.5 py-1 flex items-center gap-2 border-r border-white/15">
              <span className="font-display text-sm font-bold text-[#4ea0ff]">P1</span>
              <span className="font-mono-num text-2xl font-bold text-[#f4f7f5]" data-testid="score-p1">
                {hud.p1.roundsWon}
              </span>
            </div>

            <div className="px-4 py-1 text-center min-w-[92px]">
              <div className="font-mono-num text-lg font-bold leading-none text-[#f0b429]" data-testid="round-timer">
                {formatClock(hud.roundTimeRemaining)}
              </div>
              <div className="text-[10px] tracking-wider text-[#aebbb3] leading-tight">
                R{hud.roundNumber} · FIRST TO {hud.roundsToWin}
              </div>
            </div>

            <div className="px-3.5 py-1 flex items-center gap-2 border-l border-white/15">
              <span className="font-mono-num text-2xl font-bold text-[#f4f7f5]" data-testid="score-p2">
                {hud.p2.roundsWon}
              </span>
              <span className="font-display text-sm font-bold text-[#ff5e54]">P2</span>
            </div>
          </div>

          {/* COUNTDOWN BANNER */}
          {hud.phase === 'countdown' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
              <div className="text-center bg-[#0d110f]/82 px-10 py-4 border border-white/20 rounded-sm">
                <div className="text-xs font-semibold tracking-[0.25em] text-[#f0b429]">
                  ROUND {hud.roundNumber}
                </div>
                <div className="font-display text-7xl font-extrabold text-white leading-none">
                  {hud.countdownSec > 0 ? hud.countdownSec : 'GO!'}
                </div>
              </div>
            </div>
          )}

          {/* ROUND OVER BANNER */}
          {hud.phase === 'round_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
              <div className="text-center bg-[#0d110f]/88 px-10 py-5 border border-white/25 rounded-sm">
                <div className="text-xs font-semibold tracking-[0.22em] text-[#f0b429] mb-1">
                  {hud.roundEndReason || 'ROUND COMPLETE'}
                </div>
                <div
                  className="font-display text-5xl font-extrabold tracking-wider"
                  style={{
                    color:
                      hud.roundWinner === 1
                        ? '#4ea0ff'
                        : hud.roundWinner === 2
                          ? '#ff5e54'
                          : '#f4f7f5',
                  }}
                >
                  {hud.roundWinner === 1
                    ? 'PLAYER 1 WINS ROUND'
                    : hud.roundWinner === 2
                      ? 'PLAYER 2 WINS ROUND'
                      : 'ROUND DRAW'}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOP-RIGHT COMPACT UTILITY ICON BUTTONS */}
      <div className="absolute top-2.5 right-3 z-40 flex items-center gap-1.5 pointer-events-auto" data-ui-control="true">
        <button
          type="button"
          tabIndex={-1}
          title="Toggle 1st / 3rd Person Camera"
          aria-label="Toggle Camera Perspective"
          onClick={(e) => {
            e.currentTarget.blur();
            onTogglePerspective();
          }}
          className="w-8 h-8 flex items-center justify-center bg-[#0d110f]/82 hover:bg-[#1e2621] border border-white/15 text-[#eef2ef] rounded-sm cursor-pointer"
        >
          <Eye className="w-4 h-4" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          title="Mute / Unmute Audio"
          aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-8 h-8 flex items-center justify-center bg-[#0d110f]/82 hover:bg-[#1e2621] border border-white/15 text-[#eef2ef] rounded-sm cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#ff6d63]" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          tabIndex={-1}
          title="Pause [Esc / P]"
          aria-label="Pause Game"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="w-8 h-8 flex items-center justify-center bg-[#0d110f]/82 hover:bg-[#1e2621] border border-white/15 text-[#eef2ef] rounded-sm cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
