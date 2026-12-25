import { useMemo, useState } from 'react';
import { PlayerState, RoundHistoryEntry } from '../engine/types';
import { playClick } from '../audio/sfx';

export const PLAYER_LINE_COLORS = [
  '#ffd54f',
  '#5ce1e6',
  '#ff6b78',
  '#6ef09a',
  '#c59bff',
  '#ff9f43',
] as const;

export const CHART_WIDTH = 360;
export const CHART_HEIGHT = 186;
const PAD = { top: 14, right: 14, bottom: 26, left: 40 } as const;

export interface ChartPoint {
  round: number;
  score: number;
  x: number;
  y: number;
}

export interface ChartSeries {
  playerId: number;
  name: string;
  color: string;
  finalScore: number;
  points: ChartPoint[];
  polylinePoints: string;
}

export interface ScoreChartModel {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  roundCount: number;
  yMin: number;
  yMax: number;
  zeroY: number;
  yTicks: { value: number; y: number }[];
  xTicks: { round: number; label: string; x: number }[];
  series: ChartSeries[];
}

export function buildScoreChartModel(
  players: PlayerState[],
  history: RoundHistoryEntry[],
): ScoreChartModel {
  const plotLeft = PAD.left;
  const plotRight = CHART_WIDTH - PAD.right;
  const plotTop = PAD.top;
  const plotBottom = CHART_HEIGHT - PAD.bottom;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;
  const roundCount = history.length;

  let rawMin = 0;
  let rawMax = 0;
  for (const entry of history) {
    for (let i = 0; i < players.length; i += 1) {
      const value = entry.cumulativeScores[i] ?? 0;
      if (value < rawMin) rawMin = value;
      if (value > rawMax) rawMax = value;
    }
  }

  const rawRange = rawMax - rawMin;
  const snapStep = rawRange > 200 ? 50 : 20;
  let yMin = Math.floor(rawMin / snapStep) * snapStep;
  let yMax = Math.ceil(rawMax / snapStep) * snapStep;

  if (yMin > 0) yMin = 0;
  if (yMax < 0) yMax = 0;
  if (yMax - yMin < 40) {
    yMax = yMin + 40;
  }

  const span = yMax - yMin;
  const toX = (round: number) =>
    roundCount === 0 ? plotLeft : plotLeft + (round / roundCount) * plotW;
  const toY = (score: number) => plotBottom - ((score - yMin) / span) * plotH;

  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const value = Math.round(yMin + (span * i) / 4);
    return { value, y: toY(value) };
  });

  const xStep = roundCount <= 8 ? 1 : roundCount <= 14 ? 2 : 3;
  const xTickRounds = new Set<number>([0, roundCount]);
  for (let r = xStep; r < roundCount; r += xStep) {
    xTickRounds.add(r);
  }
  const xTicks = Array.from(xTickRounds)
    .sort((a, b) => a - b)
    .map((round) => ({
      round,
      label: `R${round}`,
      x: toX(round),
    }));

  const series: ChartSeries[] = players.map((player, idx) => {
    const color = PLAYER_LINE_COLORS[idx % PLAYER_LINE_COLORS.length];
    const points: ChartPoint[] = [
      { round: 0, score: 0, x: toX(0), y: toY(0) },
      ...history.map((entry, hIdx) => {
        const score = entry.cumulativeScores[idx] ?? 0;
        const round = hIdx + 1;
        return { round, score, x: toX(round), y: toY(score) };
      }),
    ];
    const finalScore = points[points.length - 1]?.score ?? 0;
    const polylinePoints = points
      .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(' ');

    return {
      playerId: player.id,
      name: player.name,
      color,
      finalScore,
      points,
      polylinePoints,
    };
  });

  return {
    width: CHART_WIDTH,
    height: CHART_HEIGHT,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    roundCount,
    yMin,
    yMax,
    zeroY: toY(0),
    yTicks,
    xTicks,
    series,
  };
}

interface ScoreHistoryChartProps {
  players: PlayerState[];
  history: RoundHistoryEntry[];
  highlightPlayerId?: number;
}

export function ScoreHistoryChart({
  players,
  history,
  highlightPlayerId,
}: ScoreHistoryChartProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const model = useMemo(
    () => buildScoreChartModel(players, history),
    [players, history],
  );

  const legendSeries = useMemo(
    () => [...model.series].sort((a, b) => b.finalScore - a.finalScore || a.playerId - b.playerId),
    [model.series],
  );

  if (history.length === 0) {
    return (
      <div className="score-chart">
        <div className="score-chart__header">
          <span className="score-chart__title">Evolução dos Pontos</span>
        </div>
        <p className="score-chart__empty">
          Complete a 1ª rodada para ver a evolução dos pontos.
        </p>
      </div>
    );
  }

  const focusedId = hoveredId ?? selectedId;
  const maxFinalScore = legendSeries[0]?.finalScore ?? 0;

  // Render focused series last so it stays cleanly on top
  const orderedSeries =
    focusedId === null
      ? model.series
      : [
          ...model.series.filter((s) => s.playerId !== focusedId),
          ...model.series.filter((s) => s.playerId === focusedId),
        ];

  return (
    <div className="score-chart">
      <div className="score-chart__header">
        <span className="score-chart__title">Evolução dos Pontos</span>
        <span className="score-chart__hint">Toque no nome para destacar</span>
      </div>

      <svg
        viewBox={`0 0 ${model.width} ${model.height}`}
        className="score-chart__svg"
        role="img"
        aria-label="Gráfico de linha com a pontuação rodada a rodada de cada jogador"
      >
        {/* Horizontal gridlines + Y labels */}
        {model.yTicks.map((tick) => (
          <g key={tick.value}>
            <line
              x1={model.plotLeft}
              y1={tick.y}
              x2={model.plotRight}
              y2={tick.y}
              className="score-chart__grid"
            />
            <text
              x={model.plotLeft - 6}
              y={tick.y + 3}
              textAnchor="end"
              className="score-chart__axis-text"
            >
              {tick.value}
            </text>
          </g>
        ))}

        {/* Highlighted 0 pt baseline */}
        <line
          x1={model.plotLeft}
          y1={model.zeroY}
          x2={model.plotRight}
          y2={model.zeroY}
          className="score-chart__zero"
        />

        {/* X labels */}
        {model.xTicks.map((tick) => (
          <text
            key={tick.round}
            x={tick.x}
            y={model.height - 6}
            textAnchor={
              tick.round === 0
                ? 'start'
                : tick.round === model.roundCount
                  ? 'end'
                  : 'middle'
            }
            className="score-chart__axis-text"
          >
            {tick.label}
          </text>
        ))}

        {/* Player lines + square pixel markers */}
        {orderedSeries.map((s) => {
          const isFocused = focusedId === s.playerId;
          const isDimmed = focusedId !== null && !isFocused;
          return (
            <g
              key={s.playerId}
              className="score-chart__series"
              style={{ opacity: isDimmed ? 0.22 : 1 }}
            >
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth={isFocused ? 3.5 : 2.5}
                strokeLinejoin="miter"
                strokeLinecap="square"
                points={s.polylinePoints}
              />
              {s.points.map((pt, pIdx) => {
                const isLast = pIdx === s.points.length - 1;
                const size = isLast ? 6 : 4;
                const half = size / 2;
                return (
                  <rect
                    key={pt.round}
                    x={pt.x - half}
                    y={pt.y - half}
                    width={size}
                    height={size}
                    fill={s.color}
                    stroke="#0a0d17"
                    strokeWidth={1}
                  >
                    <title>{`${s.name} · R${pt.round}: ${pt.score} pt`}</title>
                  </rect>
                );
              })}
            </g>
          );
        })}
      </svg>

      <div className="score-chart__legend" role="group" aria-label="Legenda do gráfico">
        {legendSeries.map((s) => {
          const isSelected = selectedId === s.playerId;
          const isFocused = focusedId === s.playerId || (focusedId === null && highlightPlayerId === s.playerId);
          const isDimmed = focusedId !== null && focusedId !== s.playerId;
          const isLeader = s.finalScore === maxFinalScore;

          return (
            <button
              key={s.playerId}
              type="button"
              className={`score-chart__chip ${isFocused ? 'is-focused' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
              aria-pressed={isSelected}
              onClick={() => {
                playClick();
                setSelectedId((curr) => (curr === s.playerId ? null : s.playerId));
              }}
              onMouseEnter={() => setHoveredId(s.playerId)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <span
                className="score-chart__swatch"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span>
                {s.name}
                {isLeader ? ' ★' : ''}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>{s.finalScore} pt</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
