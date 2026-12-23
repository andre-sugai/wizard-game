import { MUSIC_TRACKS, MusicTrackId } from '../audio/lofiMusic';
import { playClick } from '../audio/sfx';
import { PixelDialog } from './PixelDialog';

interface AudioDialogProps {
  open: boolean;
  onClose: () => void;
  musicEnabled: boolean;
  musicVolume: number;
  musicTrack: MusicTrackId;
  sfxMuted: boolean;
  onToggleMusic: (enabled: boolean) => void;
  onMusicVolumeChange: (volume: number) => void;
  onMusicTrackChange: (track: MusicTrackId) => void;
  onToggleSfx: () => void;
}

export function AudioDialog({
  open,
  onClose,
  musicEnabled,
  musicVolume,
  musicTrack,
  sfxMuted,
  onToggleMusic,
  onMusicVolumeChange,
  onMusicTrackChange,
  onToggleSfx,
}: AudioDialogProps) {
  const percent = Math.round(musicVolume * 100);
  const activeTrack = MUSIC_TRACKS.find((t) => t.id === musicTrack) ?? MUSIC_TRACKS[0];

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
            <strong>Música de fundo</strong>
            <span className="switch-row__sub">
              {musicEnabled ? `Ativada · ${activeTrack.title}` : 'Desativada'}
            </span>
          </span>
          <input
            type="checkbox"
            checked={musicEnabled}
            onChange={(e) => onToggleMusic(e.target.checked)}
          />
        </label>

        <fieldset className={`audio-card track-picker ${!musicEnabled ? 'is-muted' : ''}`}>
          <legend className="config-label">Trilha sonora</legend>
          <div className="track-grid">
            {MUSIC_TRACKS.map((track) => {
              const selected = musicTrack === track.id;
              return (
                <label
                  key={track.id}
                  className={`track-option ${selected ? 'is-active' : ''}`}
                >
                  <input
                    type="radio"
                    name="musicTrack"
                    value={track.id}
                    checked={selected}
                    onChange={() => onMusicTrackChange(track.id)}
                  />
                  <span className="track-option__header">
                    <strong>{track.title}</strong>
                    <span className="track-option__bpm">{track.bpm} BPM</span>
                  </span>
                  <span className="track-option__sub">{track.subtitle}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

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
