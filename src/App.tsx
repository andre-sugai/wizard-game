import { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, GameConfig, GameState, TABLE_THEMES, TableTheme } from './engine/types';
import { createInitialGame } from './engine/wizardEngine';
import {
  SavedGameSnapshot,
  clearSavedGame,
  loadSavedGame,
  saveGameSnapshot,
} from './engine/savedGame';
import {
  ACHIEVEMENTS,
  AchievementDef,
  PlayerStats,
  loadStats,
  recordMatchCompletion,
  recordRoundOutcome,
  resetStats,
  saveStats,
} from './engine/stats';
import { isSoundMuted, playClick, setSoundMuted } from './audio/sfx';
import { isHapticsEnabled, setHapticsEnabled, vibrateTest } from './audio/haptics';
import {
  MusicTrackSelection,
  getMusicTrack,
  getMusicVolume,
  isLofiPlaying,
  isMusicEnabled,
  pauseLofiForHiddenTab,
  resumeLofiForVisibleTab,
  setMusicEnabled,
  setMusicTrack,
  setMusicVolume,
  startLofiMusic,
  syncMusicTheme,
} from './audio/lofiMusic';
import { applyPwaUpdate, subscribeToPwaUpdate } from './utils/pwaUpdate';
import { AudioDialog } from './components/AudioDialog';
import { GameTable } from './components/GameTable';
import { LearnModal } from './components/LearnModal';
import { OnlineLobby } from './components/OnlineLobby';
import { StatsDialog } from './components/StatsDialog';
import { TitleScreen } from './components/TitleScreen';
import { isSupabaseConfigured } from './multiplayer/supabaseClient';
import {
  clearRoomCodeFromUrl,
  createOnlineRoom,
  fetchOnlineRoomState,
  getStoredOnlineRoomCode,
  joinOnlineRoom,
  leaveOnlineRoom,
  readRoomCodeFromUrl,
  rematchOnlineGame,
  replaceSeatWithBot,
  saveStoredOnlineRoomCode,
  sendOnlineAction,
  sendOnlineBotStep,
  startOnlineGame,
  subscribeToOnlineRoom,
} from './multiplayer/roomApi';
import { OnlineEmoteEvent, OnlineEmoteId } from './multiplayer/emotes';
import {
  OnlineActionPayload,
  OnlineConnectionStatus,
  OnlineGameBridge,
  OnlineRoomSnapshot,
} from './multiplayer/types';

const PLAYER_NAME_KEY = 'wizard16bit_player_name';
const PLAYER_AVATAR_KEY = 'wizard16bit_player_avatar';
const TABLE_THEME_KEY = 'wizard16bit_table_theme';

function loadString(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveString(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

const VALID_THEMES: TableTheme[] = TABLE_THEMES.map((t) => t.id);

function loadTableTheme(): TableTheme {
  const raw = loadString(TABLE_THEME_KEY, 'tavern') as TableTheme;
  return VALID_THEMES.includes(raw) ? raw : 'tavern';
}

const DEFAULT_CONFIG: GameConfig = {
  playerCount: 4,
  difficulty: 'mago',
  forbidEvenBids: false,
  quickMode: false,
  playerName: '',
  playerAvatarId: 'hero',
};

export function App() {
  const [config, setConfig] = useState<GameConfig>(() => ({
    ...DEFAULT_CONFIG,
    playerName: loadString(PLAYER_NAME_KEY, ''),
    playerAvatarId: loadString(PLAYER_AVATAR_KEY, 'hero'),
  }));
  const [tableTheme, setTableTheme] = useState<TableTheme>(() => loadTableTheme());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [savedGame, setSavedGame] = useState<SavedGameSnapshot | null>(() => loadSavedGame());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [learnOpen, setLearnOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [achievementToast, setAchievementToast] = useState<AchievementDef | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [hapticsEnabled, setHapticsEnabledState] = useState<boolean>(() => isHapticsEnabled());
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(() => isMusicEnabled());
  const [musicVolume, setMusicVolumeState] = useState<number>(() => getMusicVolume());
  const [musicTrack, setMusicTrackState] = useState<MusicTrackSelection>(() => getMusicTrack());
  const [pwaUpdateAvailable, setPwaUpdateAvailable] = useState(false);
  const [pwaBannerDismissed, setPwaBannerDismissed] = useState(false);
  const onlineEnabled = isSupabaseConfigured();
  const [initialUrlRoomCode] = useState<string | null>(() => readRoomCodeFromUrl());
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => onlineEnabled && Boolean(readRoomCodeFromUrl()),
  );
  const [onlineSnapshot, setOnlineSnapshot] = useState<OnlineRoomSnapshot | null>(null);
  const [onlineBusy, setOnlineBusy] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [incomingEmote, setIncomingEmote] = useState<OnlineEmoteEvent | null>(null);
  const [onlineSeatIndexes, setOnlineSeatIndexes] = useState<number[]>([]);
  const [presenceSynced, setPresenceSynced] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<OnlineConnectionStatus>('connecting');

  const toastTimerRef = useRef<number | null>(null);
  const emoteKeyRef = useRef(0);
  const sendEmoteRef = useRef<((seatIndex: number, emoteId: OnlineEmoteId) => Promise<void>) | null>(null);
  const trackSeatRef = useRef<((seatIndex: number) => Promise<void>) | null>(null);

  const enqueueAchievementToast = useCallback((unlocked: AchievementDef[]) => {
    if (unlocked.length === 0) return;
    setAchievementToast(unlocked[0]);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Unlock and start Lo-Fi background music on the user's first gesture
  useEffect(() => {
    const unlock = () => {
      if (isMusicEnabled() && !isLofiPlaying()) {
        startLofiMusic();
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Keep automatic soundtrack aligned with selected table theme
  useEffect(() => {
    syncMusicTheme(tableTheme);
  }, [tableTheme]);

  // Listen for Service Worker updates
  useEffect(() => {
    return subscribeToPwaUpdate((available) => {
      setPwaUpdateAvailable(available);
      if (available) {
        setPwaBannerDismissed(false);
      }
    });
  }, []);

  // Attempt automatic reconnection if the user reloaded inside an active online room
  useEffect(() => {
    if (!onlineEnabled || initialUrlRoomCode) return;
    const savedCode = getStoredOnlineRoomCode();
    if (!savedCode) return;
    let cancelled = false;
    fetchOnlineRoomState(savedCode)
      .then((snap) => {
        if (cancelled) return;
        if (snap.mySeatIndex !== null && snap.room.status !== 'finished') {
          setOnlineSnapshot(snap);
          setOnlineOpen(true);
        } else {
          saveStoredOnlineRoomCode(null);
        }
      })
      .catch(() => {
        saveStoredOnlineRoomCode(null);
      });
    return () => {
      cancelled = true;
    };
  }, [onlineEnabled, initialUrlRoomCode]);

  // Realtime Broadcast subscription + visibility-aware safety poll for active online room
  const activeOnlineCode = onlineSnapshot?.room.code ?? null;
  useEffect(() => {
    if (!activeOnlineCode) return;
    let active = true;

    const refresh = () => {
      if (document.hidden) return;
      fetchOnlineRoomState(activeOnlineCode)
        .then((snap) => {
          if (!active) return;
          setOnlineSnapshot((curr) => {
            if (!curr || snap.room.version >= curr.room.version) {
              return snap;
            }
            return curr;
          });
        })
        .catch(() => {
          // keep current snapshot on transient network hiccups
        });
    };

    setOnlineSeatIndexes([]);
    setPresenceSynced(false);
    setConnectionStatus('connecting');

    const sub = subscribeToOnlineRoom(
      activeOnlineCode,
      refresh,
      (emote) => {
        emoteKeyRef.current += 1;
        setIncomingEmote({ ...emote, key: emoteKeyRef.current });
      },
      (seats) => {
        setOnlineSeatIndexes(seats);
        setPresenceSynced(true);
      },
      (status) => {
        setConnectionStatus(status);
        if (status === 'connected') {
          setOnlineError(null);
        }
      },
    );
    sendEmoteRef.current = sub.sendEmote;
    trackSeatRef.current = sub.trackSeat;
    const pollId = window.setInterval(refresh, 3500);
    return () => {
      active = false;
      sendEmoteRef.current = null;
      trackSeatRef.current = null;
      sub.unsubscribe();
      window.clearInterval(pollId);
    };
  }, [activeOnlineCode]);

  // Announce our seat in Supabase Realtime Presence
  const myOnlineSeatIndex = onlineSnapshot?.mySeatIndex ?? null;
  useEffect(() => {
    if (!activeOnlineCode || myOnlineSeatIndex === null) return;
    void trackSeatRef.current?.(myOnlineSeatIndex);
  }, [activeOnlineCode, myOnlineSeatIndex]);

  // Pause Lo-Fi music when the browser tab is hidden
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        pauseLofiForHiddenTab();
      } else if (isMusicEnabled()) {
        resumeLofiForVisibleTab();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const handleConfigChange = (next: GameConfig) => {
    if (next.playerName !== config.playerName) {
      saveString(PLAYER_NAME_KEY, next.playerName);
    }
    if ((next.playerAvatarId || 'hero') !== (config.playerAvatarId || 'hero')) {
      saveString(PLAYER_AVATAR_KEY, next.playerAvatarId || 'hero');
    }
    setConfig(next);
  };

  const handleTableThemeChange = (theme: TableTheme) => {
    setTableTheme(theme);
    saveString(TABLE_THEME_KEY, theme);
  };

  const handleRoundCompleted = useCallback(
    (info: { round: number; bid: number; tricksWon: number }) => {
      setStats((prev) => {
        const { nextStats, newlyUnlocked } = recordRoundOutcome(prev, info);
        saveStats(nextStats);
        if (newlyUnlocked.length > 0) {
          enqueueAchievementToast(newlyUnlocked);
        }
        return nextStats;
      });
    },
    [enqueueAchievementToast],
  );

  const handleMatchCompleted = useCallback(
    (info: {
      score: number;
      rank: number;
      playerCount: number;
      maxRounds: number;
      exactBids: number;
      difficulty: Difficulty;
      forbidEvenBids: boolean;
    }) => {
      setStats((prev) => {
        const { nextStats, newlyUnlocked } = recordMatchCompletion(prev, info);
        saveStats(nextStats);
        if (newlyUnlocked.length > 0) {
          enqueueAchievementToast(newlyUnlocked);
        }
        return nextStats;
      });
    },
    [enqueueAchievementToast],
  );

  const handleResetStats = () => {
    const empty = resetStats();
    setStats(empty);
  };

  const handleStartGame = () => {
    setLearnOpen(false);
    if (musicEnabled && !isLofiPlaying()) {
      startLofiMusic();
    }
    const fresh = createInitialGame(config);
    saveGameSnapshot(fresh, tableTheme);
    setSavedGame({
      version: 1,
      savedAtIso: new Date().toISOString(),
      tableTheme,
      state: fresh,
    });
    setGameState(fresh);
  };

  const handleResumeGame = () => {
    const snapshot = savedGame ?? loadSavedGame();
    if (!snapshot) return;
    setLearnOpen(false);
    if (musicEnabled && !isLofiPlaying()) {
      startLofiMusic();
    }
    setTableTheme(snapshot.tableTheme);
    saveString(TABLE_THEME_KEY, snapshot.tableTheme);
    setGameState(snapshot.state);
  };

  const handleGameStateChange = useCallback(
    (nextState: GameState) => {
      if (nextState.phase === 'GAME_OVER') {
        clearSavedGame();
        setSavedGame(null);
      } else {
        saveGameSnapshot(nextState, tableTheme);
        setSavedGame({
          version: 1,
          savedAtIso: new Date().toISOString(),
          tableTheme,
          state: nextState,
        });
      }
    },
    [tableTheme],
  );

  const handleReturnHome = () => {
    setSavedGame(loadSavedGame());
    setGameState(null);
  };

  const handleToggleSfx = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playClick();
  };

  const handleToggleHaptics = () => {
    const next = !hapticsEnabled;
    setHapticsEnabledState(next);
    setHapticsEnabled(next);
    if (next) vibrateTest();
    playClick();
  };

  const handleToggleMusic = (enabled: boolean) => {
    setMusicEnabledState(enabled);
    setMusicEnabled(enabled);
    playClick();
  };

  const handleMusicVolumeChange = (volume: number) => {
    const clamped = setMusicVolume(volume);
    setMusicVolumeState(clamped);
  };

  const handleMusicTrackChange = (track: MusicTrackSelection) => {
    const next = setMusicTrack(track);
    setMusicTrackState(next);
    playClick();
  };

  const handleOpenOnline = () => {
    setOnlineError(null);
    setOnlineOpen(true);
  };

  const handleBackFromOnline = () => {
    clearRoomCodeFromUrl();
    setOnlineError(null);
    setOnlineOpen(false);
  };

  const handleCreateOnlineRoom = async () => {
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const snap = await createOnlineRoom(config);
      setOnlineSnapshot(snap);
      if (musicEnabled && !isLofiPlaying()) startLofiMusic();
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Erro ao criar sala.');
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleJoinOnlineRoom = async (code: string) => {
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const snap = await joinOnlineRoom(
        code,
        config.playerName.trim() || 'Jogador',
        config.playerAvatarId || 'hero',
      );
      setOnlineSnapshot(snap);
      if (musicEnabled && !isLofiPlaying()) startLofiMusic();
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Não foi possível entrar na sala.');
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleStartOnlineMatch = async (fillWithBots: boolean) => {
    if (!onlineSnapshot) return;
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const snap = await startOnlineGame(onlineSnapshot.room.code, fillWithBots);
      setOnlineSnapshot(snap);
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Não foi possível iniciar a partida.');
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleLeaveOnlineRoom = async () => {
    const code = onlineSnapshot?.room.code;
    setOnlineBusy(true);
    try {
      if (code) await leaveOnlineRoom(code);
    } finally {
      clearRoomCodeFromUrl();
      setOnlineSnapshot(null);
      setIncomingEmote(null);
      setOnlineSeatIndexes([]);
      setPresenceSynced(false);
      setConnectionStatus('connecting');
      setOnlineOpen(false);
      setOnlineError(null);
      setOnlineBusy(false);
    }
  };

  const handleRematchOnlineRoom = useCallback(async () => {
    if (!onlineSnapshot) return;
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const snap = await rematchOnlineGame(onlineSnapshot.room.code);
      setOnlineSnapshot(snap);
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Não foi possível iniciar a revanche.');
    } finally {
      setOnlineBusy(false);
    }
  }, [onlineSnapshot]);

  const handleSendOnlineEmote = useCallback(
    async (emoteId: OnlineEmoteId) => {
      if (!onlineSnapshot || onlineSnapshot.mySeatIndex === null) return;
      await sendEmoteRef.current?.(onlineSnapshot.mySeatIndex, emoteId);
    },
    [onlineSnapshot],
  );

  const handleOnlineAction = useCallback(
    async (payload: OnlineActionPayload) => {
      if (!onlineSnapshot) return;
      setOnlineBusy(true);
      try {
        const snap = await sendOnlineAction(
          onlineSnapshot.room.code,
          onlineSnapshot.room.version,
          payload,
        );
        setOnlineSnapshot(snap);
      } catch (err) {
        setOnlineError(err instanceof Error ? err.message : 'Erro ao enviar jogada.');
      } finally {
        setOnlineBusy(false);
      }
    },
    [onlineSnapshot],
  );

  const handleOnlineBotStep = useCallback(async () => {
    if (!onlineSnapshot) return;
    setOnlineBusy(true);
    try {
      const snap = await sendOnlineBotStep(
        onlineSnapshot.room.code,
        onlineSnapshot.room.version,
      );
      setOnlineSnapshot(snap);
    } catch {
      // transient conflict resolved by broadcast / poll
    } finally {
      setOnlineBusy(false);
    }
  }, [onlineSnapshot]);

  const handleReplaceOnlineSeatWithBot = useCallback(
    async (seatIndex: number) => {
      if (!onlineSnapshot) return;
      setOnlineBusy(true);
      try {
        const snap = await replaceSeatWithBot(onlineSnapshot.room.code, seatIndex);
        setOnlineSnapshot(snap);
      } catch (err) {
        setOnlineError(err instanceof Error ? err.message : 'Erro ao substituir por bot.');
      } finally {
        setOnlineBusy(false);
      }
    },
    [onlineSnapshot],
  );

  const soundActive = musicEnabled || !muted;

  const onlineBridge: OnlineGameBridge | undefined =
    onlineSnapshot && onlineSnapshot.mySeatIndex !== null && onlineSnapshot.gameView
      ? {
          roomCode: onlineSnapshot.room.code,
          seatIndex: onlineSnapshot.mySeatIndex,
          isHost: onlineSnapshot.isHost,
          version: onlineSnapshot.room.version,
          busy: onlineBusy,
          incomingEmote,
          onlineSeatIndexes,
          presenceSynced,
          connectionStatus,
          error: onlineError,
          onAction: handleOnlineAction,
          onBotStep: handleOnlineBotStep,
          onReplaceWithBot: handleReplaceOnlineSeatWithBot,
          onRematch: handleRematchOnlineRoom,
          onSendEmote: handleSendOnlineEmote,
          onLeaveRoom: handleLeaveOnlineRoom,
        }
      : undefined;

  return (
    <>
      {onlineBridge && onlineSnapshot?.gameView ? (
        <GameTable
          initialState={onlineSnapshot.gameView}
          tableTheme={tableTheme}
          soundActive={soundActive}
          externalModalOpen={learnOpen || audioOpen || statsOpen}
          achievementToast={achievementToast}
          onlineMode={onlineBridge}
          onRoundCompleted={handleRoundCompleted}
          onMatchCompleted={handleMatchCompleted}
          onOpenAudio={() => setAudioOpen(true)}
          onOpenLearn={() => setLearnOpen(true)}
          onRestart={() => void handleLeaveOnlineRoom()}
          onReturnHome={() => void handleLeaveOnlineRoom()}
        />
      ) : onlineOpen ? (
        <OnlineLobby
          config={config}
          initialRoomCode={initialUrlRoomCode}
          snapshot={onlineSnapshot}
          busy={onlineBusy}
          error={onlineError}
          onlineSeatIndexes={onlineSeatIndexes}
          presenceSynced={presenceSynced}
          onConfigChange={handleConfigChange}
          onCreateRoom={handleCreateOnlineRoom}
          onJoinRoom={handleJoinOnlineRoom}
          onStartGame={handleStartOnlineMatch}
          onLeaveRoom={handleLeaveOnlineRoom}
          onBackHome={handleBackFromOnline}
        />
      ) : gameState ? (
        <GameTable
          initialState={gameState}
          tableTheme={tableTheme}
          soundActive={soundActive}
          externalModalOpen={learnOpen || audioOpen || statsOpen}
          achievementToast={achievementToast}
          onGameStateChange={handleGameStateChange}
          onRoundCompleted={handleRoundCompleted}
          onMatchCompleted={handleMatchCompleted}
          onOpenAudio={() => setAudioOpen(true)}
          onOpenLearn={() => setLearnOpen(true)}
          onRestart={handleStartGame}
          onReturnHome={handleReturnHome}
        />
      ) : (
        <TitleScreen
          config={config}
          tableTheme={tableTheme}
          musicEnabled={musicEnabled}
          savedGame={savedGame}
          onlineEnabled={onlineEnabled}
          unlockedCount={stats.unlockedAchievements.length}
          totalAchievements={ACHIEVEMENTS.length}
          onOpenAudio={() => setAudioOpen(true)}
          onOpenStats={() => setStatsOpen(true)}
          onTableThemeChange={handleTableThemeChange}
          onConfigChange={handleConfigChange}
          onStartGame={handleStartGame}
          onResumeGame={handleResumeGame}
          onOpenOnline={handleOpenOnline}
          onOpenLearn={() => setLearnOpen(true)}
        />
      )}

      <LearnModal
        open={learnOpen}
        onClose={() => setLearnOpen(false)}
        onStartGame={handleStartGame}
      />

      <AudioDialog
        open={audioOpen}
        onClose={() => setAudioOpen(false)}
        musicEnabled={musicEnabled}
        musicVolume={musicVolume}
        musicTrack={musicTrack}
        tableTheme={tableTheme}
        sfxMuted={muted}
        hapticsEnabled={hapticsEnabled}
        onToggleMusic={handleToggleMusic}
        onMusicVolumeChange={handleMusicVolumeChange}
        onMusicTrackChange={handleMusicTrackChange}
        onToggleSfx={handleToggleSfx}
        onToggleHaptics={handleToggleHaptics}
      />

      <StatsDialog
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        stats={stats}
        onResetStats={handleResetStats}
      />

      {pwaUpdateAvailable && !pwaBannerDismissed && (
        <aside className="pwa-update-banner" role="status" aria-live="polite">
          <span>Nova versão disponível</span>
          <div className="pwa-update-banner__actions">
            <button
              type="button"
              className="px-btn px-btn--primary px-btn--sm"
              onClick={() => applyPwaUpdate()}
            >
              Atualizar
            </button>
            <button
              type="button"
              className="px-btn px-btn--sm"
              aria-label="Dispensar aviso de atualização"
              onClick={() => setPwaBannerDismissed(true)}
            >
              X
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
export default App;
