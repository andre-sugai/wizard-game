import { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, GameConfig, GameState, TableTheme } from './engine/types';
import { createInitialGame } from './engine/wizardEngine';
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
import {
  MusicTrackId,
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
} from './audio/lofiMusic';
import { AudioDialog } from './components/AudioDialog';
import { GameTable } from './components/GameTable';
import { LearnModal } from './components/LearnModal';
import { StatsDialog } from './components/StatsDialog';
import { TitleScreen } from './components/TitleScreen';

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

const VALID_THEMES: TableTheme[] = ['tavern', 'arcane', 'forge', 'forest'];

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
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [learnOpen, setLearnOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [achievementToast, setAchievementToast] = useState<AchievementDef | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(() => isMusicEnabled());
  const [musicVolume, setMusicVolumeState] = useState<number>(() => getMusicVolume());
  const [musicTrack, setMusicTrackState] = useState<MusicTrackId>(() => getMusicTrack());

  const toastTimerRef = useRef<number | null>(null);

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
    setGameState(createInitialGame(config));
  };

  const handleReturnHome = () => {
    setGameState(null);
  };

  const handleToggleSfx = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playClick();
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

  const handleMusicTrackChange = (track: MusicTrackId) => {
    const next = setMusicTrack(track);
    setMusicTrackState(next);
    playClick();
  };

  const soundActive = musicEnabled || !muted;

  return (
    <>
      {gameState ? (
        <GameTable
          initialState={gameState}
          tableTheme={tableTheme}
          soundActive={soundActive}
          achievementToast={achievementToast}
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
          unlockedCount={stats.unlockedAchievements.length}
          totalAchievements={ACHIEVEMENTS.length}
          onOpenAudio={() => setAudioOpen(true)}
          onOpenStats={() => setStatsOpen(true)}
          onTableThemeChange={handleTableThemeChange}
          onConfigChange={handleConfigChange}
          onStartGame={handleStartGame}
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
        sfxMuted={muted}
        onToggleMusic={handleToggleMusic}
        onMusicVolumeChange={handleMusicVolumeChange}
        onMusicTrackChange={handleMusicTrackChange}
        onToggleSfx={handleToggleSfx}
      />

      <StatsDialog
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        stats={stats}
        onResetStats={handleResetStats}
      />
    </>
  );
}
export default App;
