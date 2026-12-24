import React from 'react';
import { Crosshair, Play, Settings, Users, LogOut } from 'lucide-react';

interface TitleScreenProps {
  gamepadsDetected: number;
  onPlay: () => void;
  onLocal1v1: () => void;
  onTraining: () => void;
  onSettings: () => void;
  onExit: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  gamepadsDetected,
  onPlay,
  onLocal1v1,
  onTraining,
  onSettings,
  onExit,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Subtle natural left-to-right contrast scrim + gentle lens vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 65% 48%, rgba(20,16,10,0) 42%, rgba(10,12,10,0.42) 100%), linear-gradient(100deg, rgba(12,16,13,0.88) 0%, rgba(12,16,13,0.58) 38%, rgba(12,16,13,0.10) 72%, rgba(12,16,13,0.06) 100%)',
        }}
      />

      {/* Top quiet info line */}
      <div className="relative z-10 flex items-center justify-between px-10 pt-8">
        <div className="flex items-center gap-3 text-xs font-medium tracking-wider text-[#d9e2dc] text-outline">
          <span>Woodland Combat Field</span>
          <span aria-hidden="true">·</span>
          <span>Vertical Split-Screen 1v1</span>
          {gamepadsDetected > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#6cb4ff]">
                {gamepadsDetected} Gamepad{gamepadsDetected > 1 ? 's' : ''} Ready
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main Title Emblem & Navigation Menu anchored in left negative space */}
      <div className="relative z-10 px-10 pb-6 max-w-xl pointer-events-auto">
        <svg
          viewBox="0 0 460 128"
          className="w-full max-w-[430px] mb-5 drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="PAINTBALL WARS"
        >
          {/* Paint splatter accents behind stencil title */}
          <circle cx="52" cy="40" r="18" fill="#1a7cff" opacity="0.88" />
          <circle cx="76" cy="22" r="7" fill="#1a7cff" opacity="0.85" />
          <circle cx="34" cy="64" r="5" fill="#1a7cff" opacity="0.8" />
          <circle cx="408" cy="86" r="19" fill="#e63228" opacity="0.88" />
          <circle cx="384" cy="108" r="6" fill="#e63228" opacity="0.85" />
          <circle cx="430" cy="62" r="5" fill="#e63228" opacity="0.8" />
          {/* Crosshair ring motif */}
          <circle cx="228" cy="64" r="46" fill="none" stroke="rgba(240,180,41,0.38)" strokeWidth="2" strokeDasharray="10 8" />
          <text
            x="10"
            y="66"
            fill="#f4f7f5"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="800"
            fontSize="68"
            letterSpacing="3"
          >
            PAINTBALL
          </text>
          <text
            x="12"
            y="114"
            fill="#f0b429"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="800"
            fontSize="52"
            letterSpacing="12"
          >
            WARS
          </text>
        </svg>

        <p className="text-sm text-[#cfd9d3] mb-7 max-w-md leading-relaxed text-outline">
          Two-player local competition on one monitor. Player 1 on gamepad against Player 2 on keyboard and mouse across a sunlit woodland arena.
        </p>

        <nav className="flex flex-col gap-2.5 w-64" aria-label="Main Menu">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="flex items-center justify-between px-5 py-3.5 bg-[#f0b429] hover:bg-[#f6c44d] text-[#111513] font-display text-2xl font-bold tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>PLAY</span>
            <Play className="w-5 h-5 fill-current" />
          </button>

          <button
            type="button"
            onClick={onLocal1v1}
            className="flex items-center justify-between px-5 py-2.5 bg-[#19201c]/90 hover:bg-[#232d27] border border-white/15 text-[#eef2ef] font-display text-xl font-bold tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>LOCAL 1V1</span>
            <Users className="w-4 h-4 text-[#6cb4ff]" />
          </button>

          <button
            type="button"
            onClick={onTraining}
            className="flex items-center justify-between px-5 py-2.5 bg-[#19201c]/90 hover:bg-[#232d27] border border-white/15 text-[#eef2ef] font-display text-xl font-bold tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>TRAINING</span>
            <Crosshair className="w-4 h-4 text-[#f0b429]" />
          </button>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onSettings}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-[#141916]/85 hover:bg-[#202923] border border-white/12 text-[#d2dcd6] text-xs font-semibold tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>SETTINGS</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-[#141916]/85 hover:bg-[#331c1a] border border-white/12 text-[#d2dcd6] text-xs font-semibold tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>EXIT</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Bottom borderless control hint line */}
      <div className="relative z-10 px-10 pb-6 flex items-center justify-between text-xs text-[#c7d2cc] text-outline">
        <span>P1 Blue: Gamepad (or Arrows + Enter) · P2 Red: WASD + Mouse + Space</span>
        <span>Press Enter to Start</span>
      </div>
    </div>
  );
};
