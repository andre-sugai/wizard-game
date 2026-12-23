import { useState } from 'react';
import { ACHIEVEMENTS, PlayerStats, getAccuracyPercent } from '../engine/stats';
import { UI_ICON_SPRITES } from '../art/pixelSprites';
import { playClick } from '../audio/sfx';
import { PixelDialog } from './PixelDialog';
import { PixelSprite } from './PixelSprite';

interface StatsDialogProps {
  open: boolean;
  onClose: () => void;
  stats: PlayerStats;
  onResetStats: () => void;
}

type StatsTab = 'achievements' | 'history';

const DIFF_LABELS: Record<string, string> = {
  aprendiz: 'Aprendiz',
  mago: 'Mago',
  arquimago: 'Arquimago',
};

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

export function StatsDialog({ open, onClose, stats, onResetStats }: StatsDialogProps) {
  const [tab, setTab] = useState<StatsTab>('achievements');
  const [confirmReset, setConfirmReset] = useState(false);

  const unlockedSet = new Set(stats.unlockedAchievements);
  const unlockedCount = unlockedSet.size;
  const accuracy = getAccuracyPercent(stats);

  return (
    <PixelDialog
      open={open}
      onClose={() => {
        setConfirmReset(false);
        onClose();
      }}
      title="Recordes e Conquistas"
      titleId="stats-dialog-title"
      wide
      closedBy="any"
      footer={
        <>
          {tab === 'history' && stats.gamesPlayed > 0 && (
            confirmReset ? (
              <>
                <button
                  type="button"
                  className="px-btn px-btn--sm"
                  onClick={() => {
                    playClick();
                    setConfirmReset(false);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="px-btn px-btn--danger px-btn--sm"
                  onClick={() => {
                    playClick();
                    onResetStats();
                    setConfirmReset(false);
                  }}
                >
                  Confirmar limpeza
                </button>
              </>
            ) : (
              <button
                type="button"
                className="px-btn px-btn--sm"
                onClick={() => {
                  playClick();
                  setConfirmReset(true);
                }}
              >
                Limpar histórico
              </button>
            )
          )}
          <button
            type="button"
            className="px-btn px-btn--primary"
            onClick={() => {
              playClick();
              setConfirmReset(false);
              onClose();
            }}
          >
            Fechar
          </button>
        </>
      }
    >
      <div className="learn-tabs" role="tablist" aria-label="Seções de recordes">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'achievements'}
          className={`tab-btn ${tab === 'achievements' ? 'is-active' : ''}`}
          onClick={() => {
            playClick();
            setTab('achievements');
            setConfirmReset(false);
          }}
        >
          Conquistas ({unlockedCount}/{ACHIEVEMENTS.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={`tab-btn ${tab === 'history' ? 'is-active' : ''}`}
          onClick={() => {
            playClick();
            setTab('history');
          }}
        >
          Histórico ({stats.gamesPlayed})
        </button>
      </div>

      {tab === 'achievements' ? (
        <div className="achievement-list">
          {ACHIEVEMENTS.map((ach) => {
            const isUnlocked = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`achievement-item ${isUnlocked ? 'is-unlocked' : 'is-locked'}`}
              >
                <div className="achievement-icon">
                  <PixelSprite sprite={UI_ICON_SPRITES.medal} />
                </div>
                <div className="achievement-text">
                  <strong>{ach.title}</strong>
                  <span>{ach.description}</span>
                </div>
                <span className="achievement-status">
                  {isUnlocked ? 'OK' : '...'}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="stats-body">
          <div className="stats-grid">
            <div className="stat-box">
              <span className="stat-box__val">{stats.gamesPlayed}</span>
              <span className="stat-box__lbl">Partidas</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__val">{stats.wins}</span>
              <span className="stat-box__lbl">Vitórias</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__val">{stats.highScore}</span>
              <span className="stat-box__lbl">Recorde</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__val">{accuracy}%</span>
              <span className="stat-box__lbl">Precisão</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__val">{stats.bestExactStreak}</span>
              <span className="stat-box__lbl">Melhor seq.</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__val">{stats.currentExactStreak}</span>
              <span className="stat-box__lbl">Seq. atual</span>
            </div>
          </div>

          {stats.recentMatches.length === 0 ? (
            <p className="stats-empty">
              Termine uma partida para registrar seu histórico e desbloquear medalhas.
            </p>
          ) : (
            <div className="summary-list">
              {stats.recentMatches.map((m) => (
                <div
                  key={m.id}
                  className={`summary-row ${m.rank === 1 ? 'is-leader' : ''}`}
                >
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '0.68rem', color: m.rank === 1 ? 'var(--gold-light)' : 'var(--text-muted)' }}>
                    {m.rank}º
                  </strong>
                  <div>
                    <strong>
                      {m.score} pt ({m.playerCount} jog., {DIFF_LABELS[m.difficulty] ?? m.difficulty})
                    </strong>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
                      {m.exactBids}/{m.maxRounds} exatas{m.forbidEvenBids ? ' · Torneio' : ''}
                    </div>
                  </div>
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
                    {formatShortDate(m.dateIso)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </PixelDialog>
  );
}
