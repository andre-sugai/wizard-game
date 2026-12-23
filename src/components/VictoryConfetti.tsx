import { CSSProperties, useEffect, useRef } from 'react';

interface VictoryConfettiProps {
  active: boolean;
}

interface ConfettiPiece {
  id: number;
  leftPct: number;
  width: number;
  height: number;
  fallDurationMs: number;
  fallDelayMs: number;
  swayPx: number;
  swayDurationMs: number;
  spinDeg: number;
  color: string;
}

const CONFETTI_COLORS = [
  '#ffe57f',
  '#f4c430',
  '#ff7878',
  '#d93840',
  '#68e396',
  '#229954',
  '#7db4ff',
  '#3b82f6',
  '#c87eff',
  '#f6f1e3',
] as const;

const PIECE_COUNT = 56;

// Deterministic LCG so confetti layout never uses Math.random() during render
const CONFETTI_PIECES: ConfettiPiece[] = (() => {
  let seed = 0x51a72d9f;
  const next = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  return Array.from({ length: PIECE_COUNT }, (_, id) => {
    const band = (id + 0.5) / PIECE_COUNT;
    const jitter = (next() - 0.5) * 3.6;
    const leftPct = Math.max(1, Math.min(99, band * 98 + 1 + jitter));
    const width = 6 + Math.floor(next() * 7); // 6..12px
    const height = 6 + Math.floor(next() * 9); // 6..14px
    const fallDurationMs = 2400 + Math.floor(next() * 1800); // 2400..4200ms
    const fallDelayMs = id < 18 ? Math.floor(next() * 400) : Math.floor(next() * 2400);
    const swayMagnitude = 10 + Math.floor(next() * 19); // 10..28px
    const swayPx = next() < 0.5 ? -swayMagnitude : swayMagnitude;
    const swayDurationMs = 900 + Math.floor(next() * 900); // 900..1800ms
    const spinMagnitude = 240 + Math.floor(next() * 301); // 240..540deg
    const spinDeg = next() < 0.5 ? -spinMagnitude : spinMagnitude;
    const color = CONFETTI_COLORS[Math.floor(next() * CONFETTI_COLORS.length)];

    return {
      id,
      leftPct: Number(leftPct.toFixed(2)),
      width,
      height,
      fallDurationMs,
      fallDelayMs,
      swayPx,
      swayDurationMs,
      spinDeg,
      color,
    };
  });
})();

export function VictoryConfetti({ active }: VictoryConfettiProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;

    const closeOverlay = () => {
      try {
        if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if popover API is unavailable or already closed
      }
    };

    if (!active) {
      closeOverlay();
      return;
    }

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    // Open on the next frame so this manual popover enters the top layer AFTER <dialog>.showModal()
    const rafId = window.requestAnimationFrame(() => {
      try {
        if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Fallback keeps element positioned via fixed CSS if showPopover is unsupported
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      closeOverlay();
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={overlayRef}
      className="victory-confetti"
      aria-hidden="true"
      {...({ popover: 'manual' } as Record<string, unknown>)}
    >
      {CONFETTI_PIECES.map((piece) => {
        const pieceStyle = {
          left: `${piece.leftPct}%`,
          '--fall-duration': `${piece.fallDurationMs}ms`,
          '--fall-delay': `${piece.fallDelayMs}ms`,
        } as CSSProperties;

        const chipStyle = {
          width: `${piece.width}px`,
          height: `${piece.height}px`,
          backgroundColor: piece.color,
          '--sway-x': `${piece.swayPx}px`,
          '--sway-duration': `${piece.swayDurationMs}ms`,
          '--spin-deg': `${piece.spinDeg}deg`,
        } as CSSProperties;

        return (
          <span key={piece.id} className="confetti-piece" style={pieceStyle}>
            <span className="confetti-piece__chip" style={chipStyle} />
          </span>
        );
      })}
    </div>
  );
}
