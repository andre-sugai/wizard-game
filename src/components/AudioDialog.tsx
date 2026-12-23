import { playClick } from '../audio/sfx';
import { PixelDialog } from './PixelDialog';

interface AudioDialogProps {
  open: boolean;
  onClose: () => void;
  musicEnabled: boolean;
  musicVolume: number;
  sfxMuted: boolean;
  onToggleMusic: (enabled: boolean) => void;
  onMusicVolumeChange: (volume: number) => void;
  onToggleSfx: () => void;
}

export function AudioDialog({
  open,
  onClose,
  musicEnabled,
  musicVolume,
  sfxMuted,
  onToggleMusic,
  onMusicVolumeChange,
  onToggleSfx,
}: AudioDialogProps) {
  const percent = Math.round(musicVolume * 100);

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="Som e Música"
      titleId="audio-dialog-title"
      closedBy="any"
      footer={
        <button
          type="button"
          className="px-btn px-btn--primary"
          onClick={() => {
            playClick();
            onClose();
          }}
        >
          Fechar
        </button>
      }
    >
      <div className="audio-section">
        <label className="switch-row audio-card">
          <span className="switch-row__text">
            <strong>Música Lo-Fi</strong>
            <span className="switch-row__sub">
              {musicEnabled ? 'Ativada (trilha suave de fundo)' : 'Desativada'}
            </span>
          </span>
          <input
            type="checkbox"
            checked={musicEnabled}
            onChange={(e) => onToggleMusic(e.target.checked)}
          />
        </label>

        <div className={`audio-card volume-row ${!musicEnabled ? 'is-muted' : ''}`}>
          <div className="volume-row__header">
            <label htmlFor="music-volume-range" className="config-label">
              Volume da música
            </label>
            <span className="volume-row__value">{percent}%</span>
          </div>
          <input
            id="music-volume-range"
            type="range"
            min={0}
            max={100}
            step={5}
            value={percent}
            className="px-range"
            onChange={(e) => onMusicVolumeChange(Number(e.target.value) / 100)}
          />
        </div>

        <label className="switch-row audio-card">
          <span className="switch-row__text">
            <strong>Efeitos sonoros</strong>
            <span className="switch-row__sub">
              {sfxMuted ? 'Desativados' : 'Ativados (cartas e vitórias)'}
            </span>
          </span>
          <input
            type="checkbox"
            checked={!sfxMuted}
            onChange={() => onToggleSfx()}
          />
        </label>
      </div>
    </PixelDialog>
  );
}
