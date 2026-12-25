import { useState } from 'react';
import { GameState, SUIT_INFO } from '../engine/types';
import { playClick } from '../audio/sfx';
import { PixelDialog } from './PixelDialog';
import { ScoreHistoryChart } from './ScoreHistoryChart';

interface ScoreboardDialogProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  localPlayerIndex?: number;
}

export function ScoreboardDialog({
  open,
  onClose,
  state,
  localPlayerIndex,
}: ScoreboardDialogProps) {
  const [tab, setTab] = useState<'table' | 'chart'>('table');
  const hasHistory = state.history.length > 0;
  const maxScore = Math.max(...state.players.map((p) => p.score));

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="Placar da Partida"
      titleId="scoreboard-title"
      wide
      closedBy="any"
      footer={
        <button type="button" className="px-btn px-btn--primary" onClick={onClose}>
          Voltar ao Jogo
        </button>
      }
    >
      <div className="learn-tabs" role="tablist" aria-label="Visualização do placar">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'table'}
          className={`tab-btn ${tab === 'table' ? 'is-active' : ''}`}
          onClick={() => {
            playClick();
            setTab('table');
          }}
        >
          Tabela
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'chart'}
          className={`tab-btn ${tab === 'chart' ? 'is-active' : ''}`}
          onClick={() => {
            playClick();
            setTab('chart');
          }}
        >
          Evolução
        </button>
      </div>

      {tab === 'chart' ? (
        <ScoreHistoryChart
          players={state.players}
          history={state.history}
          highlightPlayerId={localPlayerIndex}
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="score-table-caption"
          className="table-wrapper"
        >
          <table className="score-table">
            <caption id="score-table-caption" className="sr-only">
              Pontuação por rodada de todos os jogadores
            </caption>
            <thead>
              <tr>
                <th scope="col">Rod.</th>
                {state.players.map((p) => (
                  <th key={p.id} scope="col">
                    {p.name}
                    {hasHistory && p.score === maxScore ? ' ★' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!hasHistory ? (
                <tr>
                  <td colSpan={state.players.length + 1} style={{ padding: '1rem', color: 'var(--text-muted)' }}>
                    Nenhuma rodada concluída ainda.
                  </td>
                </tr>
              ) : (
                state.history.map((entry) => (
                  <tr key={entry.round}>
                    <th scope="row">
                      R{entry.round}
                      <span className="score-cell__meta">
                        {entry.trumpSuit ? SUIT_INFO[entry.trumpSuit].shortName : 'SEM'}
                      </span>
                    </th>
                    {state.players.map((p, idx) => {
                      const hit = entry.bids[idx] === entry.tricksWon[idx];
                      const delta = entry.roundPoints[idx];
                      return (
                        <td
                          key={p.id}
                          className={hit ? 'score-cell--hit' : 'score-cell--miss'}
                        >
                          <span className="score-cell__total">{entry.cumulativeScores[idx]}</span>
                          <span className="score-cell__meta">
                            {entry.tricksWon[idx]}/{entry.bids[idx]} ({delta >= 0 ? `+${delta}` : delta})
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                {state.players.map((p, idx) => {
                  const isLeader = hasHistory && p.score === maxScore;
                  const exactCount = state.history.filter(
                    (entry) => entry.bids[idx] === entry.tricksWon[idx],
                  ).length;
                  return (
                    <td key={p.id} className={isLeader ? 'score-total--leader' : undefined}>
                      <span className="score-total__value">{p.score} pt</span>
                      {hasHistory && (
                        <span className="score-cell__meta">
                          {exactCount}/{state.history.length} {exactCount === 1 ? 'exata' : 'exatas'}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </PixelDialog>
  );
}
