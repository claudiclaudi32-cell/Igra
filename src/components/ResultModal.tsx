import React from 'react';
import { RotateCcw, SlidersHorizontal, Home } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface ResultModalProps {
  hud: HudSnapshot;
  onRematch: () => void;
  onSetup: () => void;
  onMenu: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  hud,
  onRematch,
  onSetup,
  onMenu,
}) => {
  const winnerColor =
    hud.matchWinner === 1 ? '#4ea0ff' : hud.matchWinner === 2 ? '#ff5e54' : '#f0b429';
  const winnerLabel =
    hud.matchWinner === 1
      ? 'PLAYER 1 VICTORY'
      : hud.matchWinner === 2
        ? 'PLAYER 2 VICTORY'
        : 'MATCH COMPLETE';

  const acc = (hits: number, shots: number) =>
    shots > 0 ? `${Math.round((hits / shots) * 100)}%` : '0%';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/72"
      data-ui-control="true"
      role="dialog"
      aria-label="Match Results"
    >
      <div className="w-full max-w-xl bg-[#141916] border border-white/20 p-7 rounded-sm shadow-2xl text-center">
        <div className="text-xs font-semibold tracking-[0.22em] text-[#aab7af] mb-1">
          WOODLAND COMBAT FIELD · FINAL RESULT
        </div>
        <h2
          className="font-display text-5xl font-extrabold tracking-wider mb-5"
          style={{ color: winnerColor }}
        >
          {winnerLabel}
        </h2>

        {/* Final Score Strip */}
        <div className="grid grid-cols-3 items-center bg-[#0e1210] border border-white/12 py-4 mb-5 rounded-sm">
          <div>
            <div className="text-xs font-bold text-[#4ea0ff]">PLAYER 1</div>
            <div className="font-mono-num text-4xl font-bold text-white">{hud.p1.roundsWon}</div>
            <div className="text-[11px] text-[#9aa8a0] font-mono-num">
              {hud.p1.shotsHit}/{hud.p1.shotsFired} ({acc(hud.p1.shotsHit, hud.p1.shotsFired)})
            </div>
          </div>
          <div className="font-display text-2xl font-bold text-[#7c8a82]">VS</div>
          <div>
            <div className="text-xs font-bold text-[#ff5e54]">PLAYER 2</div>
            <div className="font-mono-num text-4xl font-bold text-white">{hud.p2.roundsWon}</div>
            <div className="text-[11px] text-[#9aa8a0] font-mono-num">
              {hud.p2.shotsHit}/{hud.p2.shotsFired} ({acc(hud.p2.shotsHit, hud.p2.shotsFired)})
            </div>
          </div>
        </div>

        {/* Round Breakdown */}
        {hud.roundHistory.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mb-6 text-xs font-mono-num">
            {hud.roundHistory.map((r) => (
              <span
                key={r.round}
                className="px-2.5 py-1 bg-[#1b221e] border border-white/10 rounded-sm text-[#dce4df]"
              >
                R{r.round}:{' '}
                <strong
                  style={{
                    color: r.winner === 1 ? '#4ea0ff' : r.winner === 2 ? '#ff5e54' : '#f0b429',
                  }}
                >
                  {r.winner === 1 ? 'P1' : r.winner === 2 ? 'P2' : 'DRAW'}
                </strong>{' '}
                ({r.durationSec}s)
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRematch}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#f0b429] hover:bg-[#f6c44d] text-[#111513] font-display text-xl font-bold tracking-wider rounded-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>REMATCH</span>
          </button>
          <button
            type="button"
            onClick={onSetup}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#202823] hover:bg-[#2a342e] border border-white/15 text-[#eef2ef] font-display text-xl font-bold tracking-wider rounded-sm cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>LOADOUT</span>
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#181f1b] hover:bg-[#242e28] border border-white/12 text-[#c8d3cc] font-display text-xl font-bold tracking-wider rounded-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>MENU</span>
          </button>
        </div>
      </div>
    </div>
  );
};
