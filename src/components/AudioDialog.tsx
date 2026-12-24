import { useState } from 'react';
import {
  MUSIC_TRACKS,
  MusicTrackSelection,
  resolveTrackForTheme,
} from '../audio/lofiMusic';
import { isHapticsSupported, vibrateTest } from '../audio/haptics';
import { playClick } from '../audio/sfx';
import { TableTheme } from '../engine/types';
import { PixelDialog } from './PixelDialog';

interface AudioDialogProps {
  open: boolean;
  onClose: () => void;
  musicEnabled: boolean;
  musicVolume: number;
  musicTrack: MusicTrackSelection;
  tableTheme: TableTheme;
  sfxMuted: boolean;
  hapticsEnabled: boolean;
  onToggleMusic: (enabled: boolean) => void;
  onMusicVolumeChange: (volume: number) => void;
  onMusicTrackChange: (track: MusicTrackSelection) => void;
  onToggleSfx: () => void;
  onToggleHaptics: () => void;
}

export function AudioDialog({
  open,
  onClose,
  musicEnabled,
  musicVolume,
  musicTrack,
  tableTheme,
  sfxMuted,
  hapticsEnabled,
  onToggleMusic,
  onMusicVolumeChange,
  onMusicTrackChange,
  onToggleSfx,
  onToggleHaptics,
}: AudioDialogProps) {
  const [hapticFeedback, setHapticFeedback] = useState<string | null>(null);
  const hapticsSupported = isHapticsSupported();
  const percent = Math.round(musicVolume * 100);
  const autoTrackId = resolveTrackForTheme(tableTheme);
  const autoTrack = MUSIC_TRACKS.find((t) => t.id === autoTrackId) ?? MUSIC_TRACKS[0];
  const activeLabel =
    musicTrack === 'auto'
      ? `Automática (${autoTrack.title})`
      : (MUSIC_TRACKS.find((t) => t.id === musicTrack)?.title ?? MUSIC_TRACKS[0].title);

  const handleClose = () => {
    setHapticFeedback(null);
    onClose();
  };

  const handleTestHaptics = () => {
    const sent = vibrateTest();
    playClick();
    setHapticFeedback(
      sent
        ? 'Pulso enviado! Se não sentiu, verifique no Android: Não Perturbe, Economia de bateria ou Feedback tátil do sistema.'
        : 'O navegador bloqueou a vibração (verifique permissões, modo silencioso ou Economia de bateria).',
    );
  };

  return (
    <PixelDialog
      open={open}
      onClose={handleClose}
      title="Som e Música"
      titleId="audio-dialog-title"
      closedBy="any"
      footer={
        <button
          type="button"
          className="px-btn px-btn--primary"
          onClick={() => {
            playClick();
            handleClose();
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
              {musicEnabled ? `Ativada · ${activeLabel}` : 'Desativada'}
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
            <label
              className={`track-option track-option--auto ${musicTrack === 'auto' ? 'is-active' : ''}`}
            >
              <input
                type="radio"
                name="musicTrack"
                value="auto"
                checked={musicTrack === 'auto'}
                onChange={() => onMusicTrackChange('auto')}
              />
              <span className="track-option__header">
                <strong>Automática (tema da mesa)</strong>
                <span className="track-option__bpm">AUTO</span>
              </span>
              <span className="track-option__sub">
                Sincroniza com a mesa atual: {autoTrack.title}
              </span>
            </label>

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

        <div className="audio-card haptics-card">
          <label className="switch-row">
            <span className="switch-row__text">
              <strong>Vibração tátil</strong>
              <span className="switch-row__sub">
                {hapticsEnabled ? 'Ativada no celular (jogada, aposta, Mago e vaza)' : 'Desativada'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={hapticsEnabled}
              onChange={() => {
                setHapticFeedback(null);
                onToggleHaptics();
              }}
            />
          </label>
          <div className="haptics-card__footer">
            <span className="haptics-card__hint">
              {!hapticsSupported
                ? 'Este navegador não suporta a API de vibração (ex.: desktop ou iOS Safari).'
                : hapticFeedback ?? 'Toque em Testar para conferir no seu aparelho.'}
            </span>
            <button
              type="button"
              className="px-btn px-btn--sm"
              disabled={!hapticsEnabled || !hapticsSupported}
              onClick={handleTestHaptics}
            >
              Testar
            </button>
          </div>
        </div>
      </div>
    </PixelDialog>
  );
}
