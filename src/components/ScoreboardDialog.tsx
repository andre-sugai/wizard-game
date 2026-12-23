import { GameState, SUIT_INFO } from '../engine/types';
import { PixelDialog } from './PixelDialog';

interface ScoreboardDialogProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
}

export function ScoreboardDialog({ open, onClose, state }: ScoreboardDialogProps) {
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
              <th>Rod.</th>
              {state.players.map((p) => (
                <th key={p.id}>
                  {p.name}
                  {state.history.length > 0 && p.score === maxScore ? ' ★' : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.history.length === 0 ? (
              <tr>
                <td colSpan={state.players.length + 1} style={{ padding: '1rem', color: 'var(--text-muted)' }}>
                  Nenhuma rodada concluída ainda.
                </td>
              </tr>
            ) : (
              state.history.map((entry) => (
                <tr key={entry.round}>
                  <th>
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
        </table>
      </div>
    </PixelDialog>
  );
}
