import { useState } from 'react';
import { GameConfig } from '../engine/types';
import { AVATAR_SPRITES, PLAYER_AVATARS } from '../art/pixelSprites';
import { playClick } from '../audio/sfx';
import { buildRoomInviteUrl } from '../multiplayer/roomApi';
import { OnlineRoomSnapshot } from '../multiplayer/types';
import { PixelSprite } from './PixelSprite';
import { RoomQrCode } from './RoomQrCode';

interface OnlineLobbyProps {
  config: GameConfig;
  initialRoomCode?: string | null;
  snapshot: OnlineRoomSnapshot | null;
  busy: boolean;
  error: string | null;
  onConfigChange: (next: GameConfig) => void;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onStartGame: (fillWithBots: boolean) => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onBackHome: () => void;
}

export function OnlineLobby({
  config,
  initialRoomCode = null,
  snapshot,
  busy,
  error,
  onConfigChange,
  onCreateRoom,
  onJoinRoom,
  onStartGame,
  onLeaveRoom,
  onBackHome,
}: OnlineLobbyProps) {
  const [joinCode, setJoinCode] = useState((initialRoomCode ?? '').toUpperCase());
  const [fillWithBots, setFillWithBots] = useState(true);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const handleCopyLink = async () => {
    if (!snapshot) return;
    const url = buildRoomInviteUrl(snapshot.room.code);
    playClick();
    try {
      await navigator.clipboard.writeText(url);
      setCopyFeedback('Link copiado!');
    } catch {
      setCopyFeedback(url);
    }
    window.setTimeout(() => setCopyFeedback(null), 2600);
  };

  const handleShareLink = async () => {
    if (!snapshot) return;
    const url = buildRoomInviteUrl(snapshot.room.code);
    playClick();
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'WIZARD 16-Bit — Convite',
          text: `Entre na minha sala de Wizard! Código: ${snapshot.room.code}`,
          url,
        });
        return;
      } catch {
        // user cancelled or unavailable; fall back to copy
      }
    }
    await handleCopyLink();
  };

  if (snapshot) {
    const { room, players, isHost, mySeatIndex } = snapshot;
    const inviteUrl = buildRoomInviteUrl(room.code);
    const maxPlayers = room.config.playerCount;
    const canStart = isHost && (fillWithBots ? players.length >= 1 : players.length >= 3);

    return (
      <main className="title-screen">
        <section className="title-panel online-lobby" aria-label="Lobby da sala online">
          <div className="online-lobby__header">
            <h1 className="pixel-dialog__title">Sala Online</h1>
            <button
              type="button"
              className="px-btn px-btn--sm"
              disabled={busy}
              onClick={() => {
                playClick();
                void onLeaveRoom();
              }}
            >
              Sair da sala
            </button>
          </div>

          <div className="room-code-box">
            <span className="room-code-box__label">Código da sala</span>
            <strong className="room-code-box__code">{room.code}</strong>
            <RoomQrCode url={inviteUrl} roomCode={room.code} />
            <div className="room-code-box__actions">
              <button
                type="button"
                className="px-btn px-btn--primary px-btn--sm"
                onClick={() => void handleCopyLink()}
              >
                Copiar link
              </button>
              <button
                type="button"
                className="px-btn px-btn--secondary px-btn--sm"
                onClick={() => void handleShareLink()}
              >
                Compartilhar
              </button>
            </div>
            {copyFeedback && <span className="room-code-box__feedback">{copyFeedback}</span>}
          </div>

          <div className="lobby-meta">
            <span>{players.length}/{maxPlayers} jogadores</span>
            <span>{room.config.quickMode ? 'Rápida (5 rod.)' : 'Clássica'}</span>
            <span>{room.config.forbidEvenBids ? 'Torneio' : 'Livre'}</span>
          </div>

          <div className="lobby-seats" role="list" aria-label="Jogadores na sala">
            {Array.from({ length: maxPlayers }, (_, seatIdx) => {
              const occupant = players.find((p) => p.seatIndex === seatIdx);
              const isMe = mySeatIndex === seatIdx;
              return (
                <div
                  key={seatIdx}
                  role="listitem"
                  className={`lobby-seat ${occupant ? 'is-filled' : 'is-empty'} ${isMe ? 'is-me' : ''}`}
                >
                  {occupant ? (
                    <>
                      <span className="lobby-seat__avatar">
                        <PixelSprite
                          sprite={AVATAR_SPRITES[occupant.avatarId] ?? AVATAR_SPRITES.hero}
                        />
                      </span>
                      <span className="lobby-seat__info">
                        <strong>
                          {occupant.name}
                          {isMe ? ' (você)' : ''}
                        </strong>
                        <span className="lobby-seat__tag">
                          {occupant.isBot ? 'Bot' : seatIdx === 0 ? 'Anfitrião' : 'Pronto'}
                        </span>
                      </span>
                    </>
                  ) : (
                    <span className="lobby-seat__empty">
                      Vaga {seatIdx + 1} · Aguardando amigo...
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div className="hint-bar" role="alert">
              {error}
            </div>
          )}

          {isHost ? (
            <>
              <label className="switch-row">
                <span className="switch-row__text">
                  <strong>Completar vagas com bots</strong>
                  <span className="switch-row__sub">
                    Preenche cadeiras vazias automaticamente ao iniciar
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={fillWithBots}
                  onChange={(e) => setFillWithBots(e.target.checked)}
                />
              </label>

              <button
                type="button"
                className="px-btn px-btn--success px-btn--full"
                disabled={busy || !canStart}
                onClick={() => {
                  playClick();
                  void onStartGame(fillWithBots);
                }}
              >
                {busy ? 'Iniciando...' : 'Iniciar Partida'}
              </button>
            </>
          ) : (
            <p className="online-lobby__waiting">
              Aguardando o anfitrião iniciar a partida...
            </p>
          )}
        </section>
      </main>
    );
  }

  const isInviteFlow = Boolean(initialRoomCode);
  const selectedAvatar = config.playerAvatarId || 'hero';

  const profileCard = (
    <div className="lobby-card">
      <label htmlFor="online-player-name-input" className="config-label">
        Seu nome e avatar
      </label>
      <input
        id="online-player-name-input"
        type="text"
        className="px-input"
        value={config.playerName}
        onChange={(e) => onConfigChange({ ...config, playerName: e.target.value })}
        placeholder="Ex: Merlin"
        maxLength={16}
        autoComplete="nickname"
        enterKeyHint="done"
        autoFocus={isInviteFlow && config.playerName.trim() === ''}
      />
      <div className="avatar-picker" role="radiogroup" aria-label="Escolher avatar para a sala">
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
                name="onlinePlayerAvatar"
                value={av.id}
                checked={active}
                onChange={() => {
                  playClick();
                  onConfigChange({ ...config, playerAvatarId: av.id });
                }}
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
  );

  const createCard = (
    <div className="lobby-card">
      <strong>{isInviteFlow ? 'Ou criar uma nova sala' : 'Criar nova sala'}</strong>
      <span className="switch-row__sub">
        {config.playerCount} jogadores · {config.quickMode ? 'Rápida (5 rod.)' : 'Clássica'} · Nível dos bots: {config.difficulty}
        {config.forbidEvenBids ? ' · Torneio' : ''}
      </span>
      <button
        type="button"
        className={`px-btn ${isInviteFlow ? 'px-btn--secondary' : 'px-btn--primary'} px-btn--full`}
        disabled={busy}
        onClick={() => {
          playClick();
          void onCreateRoom();
        }}
      >
        {busy ? 'Criando sala...' : 'Criar Sala'}
      </button>
    </div>
  );

  const joinCard = (
    <form
      className={`lobby-card ${isInviteFlow ? 'lobby-card--highlight' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (joinCode.trim().length < 4 || busy) return;
        playClick();
        void onJoinRoom(joinCode);
      }}
    >
      <label htmlFor="room-code-input" className="config-label">
        {isInviteFlow ? `Entrar na sala ${joinCode || ''}`.trim() : 'Entrar com código da sala'}
      </label>
      <div className="lobby-join-row">
        <input
          id="room-code-input"
          type="text"
          className="px-input lobby-code-input"
          value={joinCode}
          onChange={(e) =>
            setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))
          }
          placeholder="EX: M4GO"
          maxLength={8}
          autoComplete="off"
        />
        {!isInviteFlow && (
          <button
            type="submit"
            className="px-btn px-btn--secondary"
            disabled={busy || joinCode.trim().length < 4}
          >
            Entrar
          </button>
        )}
      </div>
      {isInviteFlow && (
        <button
          type="submit"
          className="px-btn px-btn--primary px-btn--full"
          disabled={busy || joinCode.trim().length < 4}
        >
          {busy ? 'Entrando...' : `Entrar na sala ${joinCode || ''}`.trim()}
        </button>
      )}
    </form>
  );

  return (
    <main className="title-screen">
      <section className="title-panel online-lobby" aria-label={isInviteFlow ? 'Convite da Sala' : 'Jogar Online'}>
        <div className="online-lobby__header">
          <h1 className="pixel-dialog__title">{isInviteFlow ? 'Convite da Sala' : 'Jogar Online'}</h1>
          <button
            type="button"
            className="px-btn px-btn--sm"
            disabled={busy}
            onClick={() => {
              playClick();
              onBackHome();
            }}
          >
            Voltar
          </button>
        </div>

        <p className="online-lobby__desc">
          {isInviteFlow
            ? 'Escolha como quer aparecer na mesa antes de entrar na partida com seus amigos.'
            : 'Crie uma sala e envie o link para seus amigos jogarem cada um do seu celular ou PC com mãos privadas em tempo real.'}
        </p>

        {profileCard}
        {isInviteFlow ? (
          <>
            {joinCard}
            {createCard}
          </>
        ) : (
          <>
            {createCard}
            {joinCard}
          </>
        )}

        {error && (
          <div className="hint-bar" role="alert">
            {error}
          </div>
        )}
      </section>
    </main>
  );
}
