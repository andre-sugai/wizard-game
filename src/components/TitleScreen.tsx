import { Difficulty, GameConfig, TABLE_THEMES, TableTheme } from '../engine/types';
import { getMaxRounds } from '../engine/wizardEngine';
import { SavedGameSnapshot } from '../engine/savedGame';
import { AVATAR_SPRITES, PLAYER_AVATARS, UI_ICON_SPRITES } from '../art/pixelSprites';
import { playClick } from '../audio/sfx';
import { APP_VERSION, APP_VERSION_LABEL } from '../version';
import { PixelCard } from './PixelCard';
import { PixelSprite } from './PixelSprite';
import { TooltipButton } from './TooltipButton';

interface TitleScreenProps {
  config: GameConfig;
  tableTheme: TableTheme;
  musicEnabled: boolean;
  savedGame: SavedGameSnapshot | null;
  onlineEnabled: boolean;
  unlockedCount: number;
  totalAchievements: number;
  onOpenAudio: () => void;
  onOpenStats: () => void;
  onTableThemeChange: (theme: TableTheme) => void;
  onConfigChange: (next: GameConfig) => void;
  onStartGame: () => void;
  onResumeGame: () => void;
  onOpenOnline: () => void;
  onOpenLearn: () => void;
}

const PLAYER_COUNTS: (3 | 4 | 5 | 6)[] = [3, 4, 5, 6];
const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'aprendiz', label: 'Aprendiz' },
  { id: 'mago', label: 'Mago' },
  { id: 'arquimago', label: 'Arquimago' },
];

export function TitleScreen({
  config,
  tableTheme,
  musicEnabled,
  savedGame,
  onlineEnabled,
  unlockedCount,
  totalAchievements,
  onOpenAudio,
  onOpenStats,
  onTableThemeChange,
  onConfigChange,
  onStartGame,
  onResumeGame,
  onOpenOnline,
  onOpenLearn,
}: TitleScreenProps) {
  const maxRounds = getMaxRounds(config.playerCount, config.quickMode);
  const selectedAvatar = config.playerAvatarId || 'hero';

  const update = <K extends keyof GameConfig>(key: K, value: GameConfig[K]) => {
    playClick();
    onConfigChange({ ...config, [key]: value });
  };

  return (
    <main className="title-screen">
      <header className="title-hero">
        <h1 className="title-wordmark">WIZARD</h1>
        <p className="title-tagline">
          O clássico jogo de vaza em 16 bits. Aposte suas vazas, domine o trunfo e vença o computador.
        </p>

        <div className="title-fan" aria-hidden="true">
          <div className="title-fan__card">
            <PixelCard card={{ id: 'demo-j', kind: 'jester', variant: 0 }} size="sm" />
          </div>
          <div className="title-fan__card">
            <PixelCard card={{ id: 'demo-g', kind: 'suit', suit: 'green', value: 12 }} size="sm" />
          </div>
          <div className="title-fan__card">
            <PixelCard card={{ id: 'demo-y', kind: 'suit', suit: 'yellow', value: 10 }} size="sm" />
          </div>
          <div className="title-fan__card">
            <PixelCard card={{ id: 'demo-w', kind: 'wizard', variant: 0 }} size="md" />
          </div>
          <div className="title-fan__card">
            <PixelCard card={{ id: 'demo-r', kind: 'suit', suit: 'red', value: 13 }} size="sm" />
          </div>
          <div className="title-fan__card">
            <PixelCard card={{ id: 'demo-b', kind: 'suit', suit: 'blue', value: 11 }} size="sm" />
          </div>
        </div>
      </header>

      <section className="title-panel" aria-label="Configurações da partida">
        <div className="config-group">
          <label htmlFor="player-name-input" className="config-label">
            Seu nome e avatar
          </label>
          <input
            id="player-name-input"
            type="text"
            className="px-input"
            value={config.playerName}
            onChange={(e) => onConfigChange({ ...config, playerName: e.target.value })}
            placeholder="Ex: Merlin (padrão: Você)"
            maxLength={16}
            autoComplete="nickname"
            enterKeyHint="done"
          />
          <div className="avatar-picker" role="radiogroup" aria-label="Escolher avatar">
            {PLAYER_AVATARS.map((av) => {
              const active = selectedAvatar === av.id;
              return (
                <label
                  key={av.id}
                  className={`avatar-option ${active ? 'is-active' : ''}`}
                  title={av.label}
                >
                  <input
                    type="radio"
                    name="playerAvatar"
                    value={av.id}
                    checked={active}
                    onChange={() => update('playerAvatarId', av.id)}
                    aria-label={av.label}
                  />
                  <span className="avatar-option__sprite">
                    <PixelSprite sprite={AVATAR_SPRITES[av.id] ?? AVATAR_SPRITES.hero} />
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <fieldset className="config-group">
          <legend className="config-label">Tema da mesa</legend>
          <div className="segmented-row segmented-row--themes">
            {TABLE_THEMES.map((t) => (
              <label
                key={t.id}
                className={`segmented-option segmented-option--theme ${tableTheme === t.id ? 'is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="tableTheme"
                  value={t.id}
                  checked={tableTheme === t.id}
                  onChange={() => {
                    playClick();
                    onTableThemeChange(t.id);
                  }}
                />
                <span className="theme-dot" style={{ backgroundColor: t.swatchHex }} aria-hidden="true" />
                <span>{t.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="config-group">
          <legend className="config-label">Jogadores na mesa</legend>
          <div className="segmented-row">
            {PLAYER_COUNTS.map((count) => (
              <label
                key={count}
                className={`segmented-option ${config.playerCount === count ? 'is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="playerCount"
                  value={count}
                  checked={config.playerCount === count}
                  onChange={() => update('playerCount', count)}
                />
                {count}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="config-group">
          <legend className="config-label">Nível do computador</legend>
          <div className="segmented-row">
            {DIFFICULTIES.map((diff) => (
              <label
                key={diff.id}
                className={`segmented-option ${config.difficulty === diff.id ? 'is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="difficulty"
                  value={diff.id}
                  checked={config.difficulty === diff.id}
                  onChange={() => update('difficulty', diff.id)}
                />
                {diff.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="config-group">
          <legend className="config-label">Duração ({maxRounds} rodadas)</legend>
          <div className="segmented-row">
            <label className={`segmented-option ${!config.quickMode ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="quickMode"
                checked={!config.quickMode}
                onChange={() => update('quickMode', false)}
              />
              Clássica ({getMaxRounds(config.playerCount, false)})
            </label>
            <label className={`segmented-option ${config.quickMode ? 'is-active' : ''}`}>
              <input
                type="radio"
                name="quickMode"
                checked={config.quickMode}
                onChange={() => update('quickMode', true)}
              />
              Rápida (5)
            </label>
          </div>
        </fieldset>

        <label className="switch-row">
          <span className="switch-row__text">
            <strong>Regra de torneio</strong>
            <span className="switch-row__sub">Soma das apostas diferente das vazas</span>
          </span>
          <input
            type="checkbox"
            checked={config.forbidEvenBids}
            onChange={(e) => update('forbidEvenBids', e.target.checked)}
          />
        </label>

        <div className="title-actions">
          {savedGame && (
            <button
              type="button"
              className="px-btn px-btn--success px-btn--full"
              onClick={() => {
                playClick();
                onResumeGame();
              }}
            >
              Continuar partida (R{savedGame.state.round}/{savedGame.state.maxRounds} · {savedGame.state.players[0].score} pt)
            </button>
          )}

          <button
            type="button"
            className="px-btn px-btn--primary px-btn--full"
            onClick={() => {
              playClick();
              onStartGame();
            }}
          >
            {savedGame ? 'Nova Partida contra o Computador' : 'Jogar contra o Computador'}
          </button>

          {onlineEnabled && (
            <button
              type="button"
              className="px-btn px-btn--secondary px-btn--full"
              onClick={() => {
                playClick();
                onOpenOnline();
              }}
            >
              Jogar Online (Sala / Link)
            </button>
          )}

          <div className="title-utility-row">
            <TooltipButton
              type="button"
              className="px-btn px-btn--sm title-stats-btn"
              onClick={() => {
                playClick();
                onOpenStats();
              }}
              aria-label={`Recordes e conquistas: ${unlockedCount} de ${totalAchievements} desbloqueadas`}
              tooltip="Ver recordes, histórico de partidas e conquistas"
              tooltipPlacement="top"
            >
              <span style={{ width: 16, height: 16, display: 'inline-block', flexShrink: 0 }}>
                <PixelSprite sprite={UI_ICON_SPRITES.trophy} />
              </span>
              <span>Conquistas {unlockedCount}/{totalAchievements}</span>
            </TooltipButton>

            <TooltipButton
              type="button"
              className={`px-btn px-btn--sm title-audio-btn ${musicEnabled ? 'is-on' : 'is-off'}`}
              onClick={() => {
                playClick();
                onOpenAudio();
              }}
              aria-label="Configurar música, trilhas e volume"
              tooltip="Escolher trilha sonora, volume e efeitos sonoros"
              tooltipPlacement="top"
            >
              <span style={{ width: 16, height: 16, display: 'inline-block', flexShrink: 0 }}>
                <PixelSprite sprite={UI_ICON_SPRITES.music} />
              </span>
              <span>{musicEnabled ? 'Música ON' : 'Música OFF'}</span>
            </TooltipButton>
          </div>

          <button
            type="button"
            className="px-btn px-btn--secondary px-btn--full"
            onClick={() => {
              playClick();
              onOpenLearn();
            }}
          >
            <span style={{ width: 20, height: 20, display: 'inline-block' }}>
              <PixelSprite sprite={UI_ICON_SPRITES.book} />
            </span>
            Aprender as Regras
          </button>
        </div>
      </section>

      <footer className="title-footer">
        <p className="title-credit">
          Baralho oficial de 60 cartas com todas as regras originais.
        </p>
        <span className="title-version" title={`Versão ${APP_VERSION}`}>
          {APP_VERSION_LABEL}
        </span>
      </footer>
    </main>
  );
}
