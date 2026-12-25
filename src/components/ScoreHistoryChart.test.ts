import { describe, expect, it } from 'vitest';
import { PlayerState, RoundHistoryEntry } from '../engine/types';
import { buildScoreChartModel } from './ScoreHistoryChart';

function makePlayers(count: number): PlayerState[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: idx,
    name: `P${idx + 1}`,
    isHuman: idx === 0,
    avatarId: 'hero',
    hand: [],
    bid: null,
    tricksWon: 0,
    score: 0,
  }));
}

describe('buildScoreChartModel', () => {
  it('inclui pontuações negativas, linha de zero e ponto inicial R0 para cada jogador', () => {
    const players = makePlayers(3);
    const history: RoundHistoryEntry[] = [
      {
        round: 1,
        trumpSuit: 'red',
        bids: [1, 0, 1],
        tricksWon: [1, 1, 0],
        roundPoints: [30, -10, -10],
        cumulativeScores: [30, -10, -10],
      },
      {
        round: 2,
        trumpSuit: 'blue',
        bids: [1, 1, 0],
        tricksWon: [0, 1, 0],
        roundPoints: [-10, 30, 20],
        cumulativeScores: [20, 20, 10],
      },
    ];

    const model = buildScoreChartModel(players, history);
    expect(model.roundCount).toBe(2);
    expect(model.yMin).toBeLessThan(0);
    expect(model.yMax).toBeGreaterThan(0);
    expect(model.zeroY).toBeGreaterThan(model.plotTop);
    expect(model.zeroY).toBeLessThan(model.plotBottom);
    expect(model.series).toHaveLength(3);

    for (const s of model.series) {
      expect(s.points).toHaveLength(3);
      expect(s.points[0].round).toBe(0);
      expect(s.points[0].score).toBe(0);
    }
    expect(model.series[0].finalScore).toBe(20);
    expect(model.series[2].finalScore).toBe(10);
  });

  it('mantém os ticks do eixo X compactos em partidas longas de 15 rodadas', () => {
    const players = makePlayers(4);
    const history: RoundHistoryEntry[] = Array.from({ length: 15 }, (_, idx) => ({
      round: idx + 1,
      trumpSuit: 'green',
      bids: [1, 1, 1, 1],
      tricksWon: [1, 0, 1, 2],
      roundPoints: [30, -10, 30, -10],
      cumulativeScores: [
        (idx + 1) * 30,
        (idx + 1) * -10,
        (idx + 1) * 20,
        (idx + 1) * 10,
      ],
    }));

    const model = buildScoreChartModel(players, history);
    const rounds = model.xTicks.map((t) => t.round);
    expect(rounds[0]).toBe(0);
    expect(rounds[rounds.length - 1]).toBe(15);
    expect(rounds.length).toBeLessThanOrEqual(8);
  });

  it('lida com histórico vazio sem gerar coordenadas NaN', () => {
    const model = buildScoreChartModel(makePlayers(3), []);
    expect(model.roundCount).toBe(0);
    expect(Number.isFinite(model.zeroY)).toBe(true);
    expect(model.xTicks).toHaveLength(1);
    expect(model.xTicks[0].round).toBe(0);
    for (const s of model.series) {
      expect(Number.isFinite(s.points[0].x)).toBe(true);
      expect(Number.isFinite(s.points[0].y)).toBe(true);
    }
  });
});
