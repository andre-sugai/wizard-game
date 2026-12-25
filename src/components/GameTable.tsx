import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import {
  BOT_PERSONALITY_INFO,
  Card,
  GameState,
  SUITS,
  SUIT_INFO,
  Suit,
  TableTheme,
  getCardDisplayName,
} from '../engine/types';
import {
  advanceToNextRound,
  chooseTrump,
  evaluateTrickWinner,
  getForbiddenBid,
  getLedSuit,
  getLegalCards,
  playCard,
  resolveTrick,
  submitBid,
} from '../engine/wizardEngine';
import { chooseAIBid, chooseAICard, chooseAITrump } from '../engine/wizardAI';
import {
  canPlayerBidNow,
  getOrderedOpponents,
  getSeatTrickOriginClass,
  isTournamentDealerStage,
} from '../engine/playerView';
import { BotReaction, pickBotCardReaction, pickBotTrickReaction } from '../engine/botReactions';
import { OracleAdvice, getOracleAdvice } from '../engine/oracle';
import { AchievementDef } from '../engine/stats';
import { buildRoomInviteUrl } from '../multiplayer/roomApi';
import { ONLINE_EMOTES, OnlineEmoteId } from '../multiplayer/emotes';
import { OnlineGameBridge } from '../multiplayer/types';

interface TableReaction extends BotReaction {
  isHumanEmote?: boolean;
}
import { AVATAR_SPRITES, SUIT_ICON_SPRITES, UI_ICON_SPRITES } from '../art/pixelSprites';
import {
  playCard as sfxCard,
  playClick,
  playDeal,
  playJester,
  playRoundFail,
  playRoundSuccess,
  playTrickLose,
  playTrickWin,
  playTurnAlert,
  playVictory,
  playWizard,
} from '../audio/sfx';
import { vibrateExactBid, vibrateTap, vibrateTrickWin, vibrateWizard } from '../audio/haptics';
import { formatMatchResultText } from '../utils/shareResult';
import { PixelCard } from './PixelCard';
import { PixelDialog } from './PixelDialog';
import { PixelSprite } from './PixelSprite';
import { ScoreboardDialog } from './ScoreboardDialog';
import { ScoreHistoryChart } from './ScoreHistoryChart';
import { TooltipButton } from './TooltipButton';
import { VictoryConfetti } from './VictoryConfetti';

const DEAL_DELAYS = [0, 42, 76, 104, 126, 144, 158, 170] as const;

const CHRISTMAS_FLAKES = [
  { left: '6%', delay: '0s', duration: '9.5s', size: 4 },
  { left: '15%', delay: '-3.2s', duration: '11s', size: 3 },
  { left: '24%', delay: '-6.1s', duration: '8.8s', size: 5 },
  { left: '34%', delay: '-1.8s', duration: '10.4s', size: 4 },
  { left: '46%', delay: '-4.9s', duration: '12s', size: 3 },
  { left: '56%', delay: '-2.3s', duration: '9.2s', size: 4 },
  { left: '67%', delay: '-7.4s', duration: '11.4s', size: 5 },
  { left: '76%', delay: '-0.9s', duration: '10s', size: 3 },
  { left: '85%', delay: '-5.5s', duration: '8.6s', size: 4 },
  { left: '94%', delay: '-3.8s', duration: '11.8s', size: 4 },
] as const;

const NEW_YEAR_STARS = [
  { left: '8%', top: '16%', delay: '0s', color: '#ffe27a' },
  { left: '14%', top: '76%', delay: '-1.4s', color: '#78d2ff' },
  { left: '22%', top: '34%', delay: '-2.8s', color: '#fff3b8' },
  { left: '30%', top: '84%', delay: '-0.7s', color: '#ffe27a' },
  { left: '70%', top: '18%', delay: '-2.1s', color: '#fff3b8' },
  { left: '78%', top: '80%', delay: '-3.3s', color: '#78d2ff' },
  { left: '86%', top: '32%', delay: '-1.1s', color: '#ffe27a' },
  { left: '91%', top: '64%', delay: '-2.5s', color: '#ff9ae8' },
  { left: '6%', top: '52%', delay: '-1.9s', color: '#fff3b8' },
  { left: '94%', top: '14%', delay: '-0.4s', color: '#78d2ff' },
] as const;

const NEW_YEAR_FIREWORKS = [
  { left: '14%', top: '22%', duration: '7.5s', delay: '0.8s', primary: '#ffe27a', secondary: '#fff8cc' },
  { left: '84%', top: '20%', duration: '8.8s', delay: '3.4s', primary: '#6ce0ff', secondary: '#e0fbff' },
  { left: '12%', top: '66%', duration: '10.2s', delay: '6.1s', primary: '#ff7ad9', secondary: '#ffe27a' },
  { left: '86%', top: '58%', duration: '9.4s', delay: '4.9s', primary: '#74f29e', secondary: '#ffe27a' },
] as const;

const FIREWORK_SPARKS = [
  { dx: 0, dy: -28, inner: false },
  { dx: 20, dy: -20, inner: false },
  { dx: 28, dy: 0, inner: false },
  { dx: 20, dy: 20, inner: false },
  { dx: 0, dy: 28, inner: false },
  { dx: -20, dy: 20, inner: false },
  { dx: -28, dy: 0, inner: false },
  { dx: -20, dy: -20, inner: false },
  { dx: 10, dy: -10, inner: true },
  { dx: 10, dy: 10, inner: true },
  { dx: -10, dy: 10, inner: true },
  { dx: -10, dy: -10, inner: true },
] as const;

interface GameTableProps {
  initialState: GameState;
  tableTheme: TableTheme;
  soundActive: boolean;
  externalModalOpen?: boolean;
  achievementToast: AchievementDef | null;
  onlineMode?: OnlineGameBridge;
  onGameStateChange?: (state: GameState) => void;
  onRoundCompleted: (info: { round: number; bid: number; tricksWon: number }) => void;
  onMatchCompleted: (info: {
    score: number;
    rank: number;
    playerCount: number;
    maxRounds: number;
    exactBids: number;
    difficulty: GameState['config']['difficulty'];
    forbidEvenBids: boolean;
  }) => void;
  onOpenAudio: () => void;
  onOpenLearn: () => void;
  onRestart: () => void;
  onReturnHome: () => void;
}

export function GameTable({
  initialState,
  tableTheme,
  soundActive,
  externalModalOpen = false,
  achievementToast,
  onlineMode,
  onGameStateChange,
  onRoundCompleted,
  onMatchCompleted,
  onOpenAudio,
  onOpenLearn,
  onRestart,
  onReturnHome,
}: GameTableProps) {
  const localPlayerIndex = onlineMode ? onlineMode.seatIndex : 0;
  const [state, setState] = useState<GameState>(initialState);
  const [copiedRoomToast, setCopiedRoomToast] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [oracleAdvice, setOracleAdvice] = useState<OracleAdvice | null>(null);
  const [reaction, setReaction] = useState<TableReaction | null>(null);
  const [emotePickerOpen, setEmotePickerOpen] = useState(false);
  const [emoteCooldown, setEmoteCooldown] = useState(false);
  const [selfEmote, setSelfEmote] = useState<{ text: string; key: number } | null>(null);
  const [speedFast, setSpeedFast] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [lastTrickOpen, setLastTrickOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  const hintTimerRef = useRef<number | null>(null);
  const reactionTimerRef = useRef<number | null>(null);
  const selfEmoteTimerRef = useRef<number | null>(null);
  const emoteCooldownTimerRef = useRef<number | null>(null);
  const lastEmoteKeyRef = useRef(0);
  const bidGridRef = useRef<HTMLDivElement | null>(null);
  const reactionKeyRef = useRef(0);
  const prevOnlineTurnRef = useRef(false);
  const defaultTitleRef = useRef<string>(
    typeof document !== 'undefined' && document.title ? document.title : 'WIZARD 16-Bit',
  );
  const prevRoundRef = useRef<number>(initialState.round);
  const prevPhaseRef = useRef<GameState['phase']>(initialState.phase);
  const recordedRoundsRef = useRef<Set<number>>(
    new Set(initialState.history.map((entry) => entry.round)),
  );
  const recordedMatchRef = useRef<boolean>(false);

  const delayMs = speedFast ? 300 : 680;

  // Reset internal state when a brand-new, resumed, or rematched game starts
  useEffect(() => {
    const isOnlineRematch =
      Boolean(onlineMode) &&
      prevPhaseRef.current === 'GAME_OVER' &&
      initialState.phase !== 'GAME_OVER';
    setState(initialState);
    if (!onlineMode || isOnlineRematch) {
      setSelectedCardId(null);
      setHintMessage(null);
      setOracleAdvice(null);
      setReaction(null);
      setEmotePickerOpen(false);
      setSelfEmote(null);
      prevRoundRef.current = initialState.round;
      prevPhaseRef.current = initialState.phase;
      recordedRoundsRef.current = new Set(initialState.history.map((entry) => entry.round));
      recordedMatchRef.current = false;
      playDeal();
    }
  }, [initialState, onlineMode]);

  // Persist solo game state for resume support
  useEffect(() => {
    if (!onlineMode) {
      onGameStateChange?.(state);
    }
  }, [state, onlineMode, onGameStateChange]);

  const showReaction = (playerId: number, text: string, isHumanEmote = false) => {
    reactionKeyRef.current += 1;
    setReaction({ playerId, text, key: reactionKeyRef.current, isHumanEmote });
    if (reactionTimerRef.current !== null) {
      window.clearTimeout(reactionTimerRef.current);
    }
    reactionTimerRef.current = window.setTimeout(() => {
      setReaction(null);
    }, 2200);
  };

  // Display incoming emotes from other players in online mode
  useEffect(() => {
    const incoming = onlineMode?.incomingEmote;
    if (!incoming || incoming.key === lastEmoteKeyRef.current) return;
    lastEmoteKeyRef.current = incoming.key;
    if (incoming.seatIndex !== localPlayerIndex) {
      showReaction(incoming.seatIndex, incoming.text, true);
      playClick();
    }
  }, [onlineMode?.incomingEmote, localPlayerIndex]);

  // Phase transition sound cues & stats recording
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevRound = prevRoundRef.current;
    prevPhaseRef.current = state.phase;
    prevRoundRef.current = state.round;

    if (state.round !== prevRound) {
      playDeal();
    }

    if (prevPhase !== state.phase) {
      if (state.phase === 'TRICK_RESULT') {
        if (state.lastTrickWinner === localPlayerIndex) {
          playTrickWin();
          vibrateTrickWin();
        } else {
          playTrickLose();
          if (state.lastTrickWinner !== null) {
            const trickLine = pickBotTrickReaction(state, state.lastTrickWinner);
            if (trickLine) {
              showReaction(trickLine.playerId, trickLine.text);
            }
          }
        }
      } else if (state.phase === 'ROUND_SUMMARY' || state.phase === 'GAME_OVER') {
        const lastEntry = state.history[state.history.length - 1];
        if (lastEntry && !recordedRoundsRef.current.has(lastEntry.round)) {
          recordedRoundsRef.current.add(lastEntry.round);
          onRoundCompleted({
            round: lastEntry.round,
            bid: lastEntry.bids[localPlayerIndex],
            tricksWon: lastEntry.tricksWon[localPlayerIndex],
          });
        }

        if (state.phase === 'ROUND_SUMMARY') {
          if (lastEntry && lastEntry.roundPoints[localPlayerIndex] >= 0) {
            playRoundSuccess();
            vibrateExactBid();
          } else {
            playRoundFail();
          }
        } else if (state.phase === 'GAME_OVER') {
          playVictory();
          const sorted = [...state.players].sort((a, b) => b.score - a.score || a.id - b.id);
          const rank = sorted.findIndex((p) => p.id === localPlayerIndex) + 1;
          if (
            rank === 1 ||
            (lastEntry && lastEntry.bids[localPlayerIndex] === lastEntry.tricksWon[localPlayerIndex])
          ) {
            vibrateExactBid();
          }
          if (!recordedMatchRef.current) {
            recordedMatchRef.current = true;
            const exactBids = state.history.reduce(
              (acc, entry) =>
                acc + (entry.bids[localPlayerIndex] === entry.tricksWon[localPlayerIndex] ? 1 : 0),
              0,
            );
            onMatchCompleted({
              score: state.players[localPlayerIndex].score,
              rank,
              playerCount: state.players.length,
              maxRounds: state.maxRounds,
              exactBids,
              difficulty: state.config.difficulty,
              forbidEvenBids: state.config.forbidEvenBids,
            });
          }
        }
      }
    }
  }, [state, localPlayerIndex, onRoundCompleted, onMatchCompleted]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (reactionTimerRef.current !== null) window.clearTimeout(reactionTimerRef.current);
      if (selfEmoteTimerRef.current !== null) window.clearTimeout(selfEmoteTimerRef.current);
      if (emoteCooldownTimerRef.current !== null) window.clearTimeout(emoteCooldownTimerRef.current);
    };
  }, []);

  const handleSendEmote = (emoteId: OnlineEmoteId) => {
    if (!onlineMode || emoteCooldown) return;
    const item = ONLINE_EMOTES.find((e) => e.id === emoteId);
    if (!item) return;

    playClick();
    setEmotePickerOpen(false);
    reactionKeyRef.current += 1;
    setSelfEmote({ text: item.label, key: reactionKeyRef.current });
    if (selfEmoteTimerRef.current !== null) {
      window.clearTimeout(selfEmoteTimerRef.current);
    }
    selfEmoteTimerRef.current = window.setTimeout(() => {
      setSelfEmote(null);
    }, 2200);

    setEmoteCooldown(true);
    if (emoteCooldownTimerRef.current !== null) {
      window.clearTimeout(emoteCooldownTimerRef.current);
    }
    emoteCooldownTimerRef.current = window.setTimeout(() => {
      setEmoteCooldown(false);
    }, 2000);

    void onlineMode.onSendEmote(emoteId);
  };

  const showHint = (message: string) => {
    setHintMessage(message);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setHintMessage(null);
    }, 3000);
  };

  // Drive AI turns (solo runs locally; online invokes server bot_step with host priority)
  useEffect(() => {
    if (
      state.phase === 'TRICK_RESULT' ||
      state.phase === 'ROUND_SUMMARY' ||
      state.phase === 'GAME_OVER'
    ) {
      return;
    }

    if (state.simultaneousBidding && state.phase === 'BIDDING') {
      const hasEligibleBot = state.players.some(
        (p, idx) => !p.isHuman && canPlayerBidNow(state, idx),
      );
      if (!hasEligibleBot) return;
    } else {
      const activePlayer = state.players[state.currentPlayerIndex];
      if (!activePlayer || activePlayer.isHuman) return;
    }

    if (onlineMode) {
      if (onlineMode.busy) return;
      const waitMs = onlineMode.isHost ? delayMs : 2200;
      const timer = window.setTimeout(() => {
        void onlineMode.onBotStep();
      }, waitMs);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      let pendingReaction: { playerId: number; text: string } | null = null;
      setState((curr) => {
        const actor = curr.players[curr.currentPlayerIndex];
        if (!actor || actor.isHuman) return curr;

        if (curr.phase === 'CHOOSE_TRUMP') {
          const suit = chooseAITrump(actor.hand);
          playClick();
          return chooseTrump(curr, suit);
        }
        if (curr.phase === 'BIDDING') {
          const bid = chooseAIBid(curr, curr.currentPlayerIndex);
          playClick();
          return submitBid(curr, curr.currentPlayerIndex, bid);
        }
        if (curr.phase === 'PLAYING') {
          const card = chooseAICard(curr, curr.currentPlayerIndex);
          if (card.kind === 'wizard') playWizard();
          else if (card.kind === 'jester') playJester();
          else sfxCard();
          const next = playCard(curr, curr.currentPlayerIndex, card.id);
          const line = pickBotCardReaction(curr, next, curr.currentPlayerIndex, card);
          if (line) {
            pendingReaction = { playerId: actor.id, text: line };
          }
          return next;
        }
        return curr;
      });
      if (pendingReaction) {
        const r: { playerId: number; text: string } = pendingReaction;
        showReaction(r.playerId, r.text);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [state, delayMs, onlineMode]);

  // Auto-advance trick result in online mode so matches stay flowing
  useEffect(() => {
    if (!onlineMode || state.phase !== 'TRICK_RESULT' || onlineMode.busy) return;
    const isPriority = onlineMode.isHost || state.lastTrickWinner === localPlayerIndex;
    const waitMs = isPriority ? 2500 : 4000;
    const timer = window.setTimeout(() => {
      void onlineMode.onAction({ actionType: 'RESOLVE_TRICK' });
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [onlineMode, state.phase, state.lastTrickWinner, localPlayerIndex]);

  const human = state.players[localPlayerIndex] ?? state.players[0];
  const opponents = useMemo(
    () => getOrderedOpponents(state.players, localPlayerIndex),
    [state.players, localPlayerIndex],
  );
  const isSimultaneousBidding = Boolean(state.simultaneousBidding) && state.phase === 'BIDDING';
  const tournamentDealerStage = isTournamentDealerStage(state);
  const readyBidsCount = state.players.filter((p) => p.bid !== null || p.bidSubmitted).length;
  const nonDealerReadyCount = state.players.filter(
    (p, idx) => idx !== state.dealerIndex && (p.bid !== null || p.bidSubmitted),
  ).length;
  const isHumanTurn =
    state.phase === 'BIDDING'
      ? canPlayerBidNow(state, localPlayerIndex)
      : (state.phase === 'CHOOSE_TRUMP' || state.phase === 'PLAYING') &&
        state.currentPlayerIndex === localPlayerIndex;

  const isActiveOnlineTurn = Boolean(onlineMode && isHumanTurn && state.phase !== 'GAME_OVER');

  // Soft chime + subtle vibration when it becomes your turn online
  useEffect(() => {
    if (isActiveOnlineTurn && !prevOnlineTurnRef.current) {
      playTurnAlert();
      vibrateTap();
    }
    prevOnlineTurnRef.current = isActiveOnlineTurn;
  }, [isActiveOnlineTurn]);

  // Highlight browser tab title when waiting for your move online
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = isActiveOnlineTurn
      ? '[Sua vez!] WIZARD 16-Bit'
      : defaultTitleRef.current;
  }, [isActiveOnlineTurn]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.title = defaultTitleRef.current;
      }
    };
  }, []);

  const ledSuit = useMemo(() => getLedSuit(state.currentTrick), [state.currentTrick]);

  const legalIds = useMemo(() => {
    if (state.phase !== 'PLAYING' || !isHumanTurn) {
      return new Set<string>();
    }
    return new Set(getLegalCards(human.hand, state.currentTrick).map((c) => c.id));
  }, [state.phase, isHumanTurn, human.hand, state.currentTrick]);

  const currentWinningPlayer = useMemo(() => {
    if (state.currentTrick.length === 0) return null;
    return evaluateTrickWinner(state.currentTrick, state.trumpSuit);
  }, [state.currentTrick, state.trumpSuit]);

  const totalBidsSoFar = useMemo(
    () => state.players.reduce((sum, p) => sum + (p.bid ?? 0), 0),
    [state.players],
  );

  const forbiddenHumanBid = useMemo(
    () =>
      state.phase === 'BIDDING' && isHumanTurn ? getForbiddenBid(state, localPlayerIndex) : null,
    [state.phase, isHumanTurn, state, localPlayerIndex],
  );

  const selectedCard = useMemo(
    () => human.hand.find((c) => c.id === selectedCardId) ?? null,
    [human.hand, selectedCardId],
  );

  // Clear selection and Oracle advice when turn changes
  useEffect(() => {
    if (!isHumanTurn) {
      setOracleAdvice(null);
    }
    if (state.phase !== 'PLAYING' || !isHumanTurn) {
      setSelectedCardId(null);
    }
  }, [state.phase, isHumanTurn]);

  // Keep the Oracle-recommended bid visible inside the horizontal bid strip
  useEffect(() => {
    if (state.phase !== 'BIDDING' || oracleAdvice?.recommendedBid === undefined) {
      return;
    }
    const container = bidGridRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLButtonElement>(
      `[data-bid="${oracleAdvice.recommendedBid}"]`,
    );
    target?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [state.phase, oracleAdvice?.recommendedBid]);

  const executeHumanPlay = (card: Card) => {
    setSelectedCardId(null);
    setHintMessage(null);
    setOracleAdvice(null);
    if (card.kind === 'wizard') {
      playWizard();
      vibrateWizard();
    } else if (card.kind === 'jester') {
      playJester();
      vibrateTap();
    } else {
      sfxCard();
      vibrateTap();
    }
    if (onlineMode) {
      void onlineMode.onAction({ actionType: 'PLAY_CARD', cardId: card.id });
    } else {
      setState((curr) => playCard(curr, localPlayerIndex, card.id));
    }
  };

  const handleCardTap = (card: Card) => {
    if (state.phase !== 'PLAYING' || !isHumanTurn) {
      if (state.phase === 'BIDDING' && isHumanTurn) {
        showHint('Primeiro faça sua aposta abaixo para iniciar a rodada.');
      } else if (state.phase === 'CHOOSE_TRUMP' && isHumanTurn) {
        showHint('Escolha o naipe de trunfo abaixo antes de apostar.');
      }
      return;
    }

    if (!legalIds.has(card.id)) {
      if (ledSuit) {
        showHint(
          `Siga o naipe de ${SUIT_INFO[ledSuit].name} (${SUIT_INFO[ledSuit].colorName}) ou jogue um Mago/Bobo.`,
        );
      }
      return;
    }

    if (selectedCardId === card.id) {
      executeHumanPlay(card);
    } else {
      playClick();
      setSelectedCardId(card.id);
    }
  };

  const handleChooseTrump = (suit: Suit) => {
    playWizard();
    vibrateTap();
    setOracleAdvice(null);
    if (onlineMode) {
      void onlineMode.onAction({ actionType: 'CHOOSE_TRUMP', suit });
    } else {
      setState((curr) => chooseTrump(curr, suit));
    }
  };

  const handleSubmitBid = (bid: number) => {
    if (forbiddenHumanBid !== null && bid === forbiddenHumanBid) {
      showHint(`Regra de torneio: você não pode apostar ${bid} porque a soma seria igual a ${state.round}.`);
      return;
    }
    playClick();
    vibrateTap();
    setOracleAdvice(null);
    if (onlineMode) {
      void onlineMode.onAction({ actionType: 'SUBMIT_BID', bid });
    } else {
      setState((curr) => submitBid(curr, localPlayerIndex, bid));
    }
  };

  const handleToggleOracle = () => {
    playClick();
    if (oracleAdvice) {
      setOracleAdvice(null);
      return;
    }
    const advice = getOracleAdvice(state, localPlayerIndex);
    setOracleAdvice(advice);
  };

  // Desktop keyboard shortcuts (0-9, Space/Enter, O, P)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === 'Escape' && emotePickerOpen) {
        event.preventDefault();
        setEmotePickerOpen(false);
        return;
      }

      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      const key = event.key.toLowerCase();

      if (
        key === 'p' &&
        !externalModalOpen &&
        !lastTrickOpen &&
        !exitConfirmOpen &&
        state.phase !== 'ROUND_SUMMARY' &&
        state.phase !== 'GAME_OVER'
      ) {
        event.preventDefault();
        playClick();
        setScoreboardOpen((open) => !open);
        return;
      }

      if (externalModalOpen || scoreboardOpen || lastTrickOpen || exitConfirmOpen) {
        return;
      }

      if (key === 'o' && isHumanTurn) {
        event.preventDefault();
        handleToggleOracle();
        return;
      }

      if (key === 'enter' || key === ' ') {
        if (tag === 'BUTTON' || tag === 'A') return;
        if (state.phase === 'TRICK_RESULT') {
          event.preventDefault();
          playClick();
          setReaction(null);
          if (onlineMode) {
            void onlineMode.onAction({ actionType: 'RESOLVE_TRICK' });
          } else {
            setState((curr) => resolveTrick(curr));
          }
          return;
        }
        if (state.phase === 'ROUND_SUMMARY') {
          event.preventDefault();
          playClick();
          if (onlineMode) {
            void onlineMode.onAction({ actionType: 'NEXT_ROUND' });
          } else {
            setState((curr) => advanceToNextRound(curr));
          }
          return;
        }
        if (state.phase === 'PLAYING' && isHumanTurn && selectedCard) {
          event.preventDefault();
          executeHumanPlay(selectedCard);
          return;
        }
      }

      if (/^[0-9]$/.test(event.key)) {
        const num = Number(event.key);
        if (state.phase === 'BIDDING' && isHumanTurn && num <= state.round) {
          event.preventDefault();
          handleSubmitBid(num);
        } else if (
          state.phase === 'CHOOSE_TRUMP' &&
          isHumanTurn &&
          num >= 1 &&
          num <= SUITS.length
        ) {
          event.preventDefault();
          handleChooseTrump(SUITS[num - 1]);
        } else if (
          state.phase === 'PLAYING' &&
          isHumanTurn &&
          num >= 1 &&
          num <= human.hand.length
        ) {
          event.preventDefault();
          handleCardTap(human.hand[num - 1]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const getBidStatusClass = (tricks: number, bid: number | null) => {
    if (bid === null) return '';
    if (tricks === bid) return 'is-exact';
    if (tricks > bid) return 'is-busted';
    return 'is-chasing';
  };

  const lastHistoryEntry = state.history[state.history.length - 1] ?? null;
  const rankedPlayers = useMemo(
    () => [...state.players].sort((a, b) => b.score - a.score || a.id - b.id),
    [state.players],
  );
  const humanWon =
    state.phase === 'GAME_OVER' && rankedPlayers.length > 0 && rankedPlayers[0].id === localPlayerIndex;

  const exactHitsByPlayer = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const p of state.players) counts[p.id] = 0;
    for (const entry of state.history) {
      state.players.forEach((p, idx) => {
        if (entry.bids[idx] === entry.tricksWon[idx]) {
          counts[p.id] += 1;
        }
      });
    }
    return counts;
  }, [state.players, state.history]);

  const humanPrompt = () => {
    if (state.phase === 'CHOOSE_TRUMP' && isHumanTurn) return 'Sua vez: escolha o trunfo';
    if (state.phase === 'BIDDING') {
      if (isHumanTurn) {
        if (isSimultaneousBidding && tournamentDealerStage && localPlayerIndex === state.dealerIndex) {
          return 'Todos apostaram! Carteador, feche sua aposta';
        }
        if (isSimultaneousBidding) {
          return 'Faça sua aposta (oculta até todos confirmarem)';
        }
        return 'Sua vez: faça sua aposta';
      }
      if (isSimultaneousBidding) {
        if (human.bid !== null) {
          return `Aposta registrada (${human.bid})! Aguardando os outros (${readyBidsCount}/${state.players.length})`;
        }
        if (state.config.forbidEvenBids && localPlayerIndex === state.dealerIndex) {
          return `Você é o carteador — aguardando os demais (${nonDealerReadyCount}/${state.players.length - 1})`;
        }
      }
    }
    if (state.phase === 'PLAYING' && isHumanTurn) {
      return selectedCard ? 'Toque novamente para jogar' : 'Sua vez: escolha uma carta';
    }
    return null;
  };

  // Compute safe horizontal anchor for bot speech bubble (15%..85%)
  const reactionAnchorPct = useMemo(() => {
    if (!reaction) return 50;
    const idx = opponents.findIndex((o) => o.id === reaction.playerId);
    if (idx === -1 || opponents.length === 0) return 50;
    const raw = ((idx + 0.5) / opponents.length) * 100;
    return Math.max(18, Math.min(82, raw));
  }, [reaction, opponents]);

  return (
    <div className="game-shell" data-theme={tableTheme}>
      <div className="game-frame">
        {/* Top HUD Bar */}
        <header className="hud-bar">
          <div className="hud-group">
            <TooltipButton
              type="button"
              className="px-btn px-btn--icon"
              onClick={() => {
                playClick();
                setExitConfirmOpen(true);
              }}
              aria-label="Menu inicial"
              tooltip="Voltar ao menu inicial"
              tooltipPlacement="bottom-start"
            >
              <span style={{ width: 20, height: 20, display: 'block' }}>
                <PixelSprite sprite={UI_ICON_SPRITES.home} />
              </span>
            </TooltipButton>

            <div className="hud-round">
              <span className="hud-round__main">R{state.round}/{state.maxRounds}</span>
              <span className="hud-round__sub">
                V{Math.min(state.trickNumber, state.round)}/{state.round}
              </span>
            </div>

            <div className="hud-trump" aria-label={state.trumpSuit ? `Trunfo: ${SUIT_INFO[state.trumpSuit].name}` : 'Sem trunfo'}>
              {state.trumpCard ? (
                <PixelCard card={state.trumpCard} size="xs" />
              ) : (
                <span style={{ width: 20, height: 20, display: 'block' }}>
                  <PixelSprite sprite={UI_ICON_SPRITES.star} />
                </span>
              )}
              <div className="hud-trump__label">
                <span className="hud-trump__title">Trunfo</span>
                <span
                  className="hud-trump__value"
                  style={{ color: state.trumpSuit ? SUIT_INFO[state.trumpSuit].light : 'var(--text-muted)' }}
                >
                  {state.trumpSuit ? SUIT_INFO[state.trumpSuit].shortName : 'SEM'}
                </span>
              </div>
            </div>
          </div>

          <div className="hud-group">
            <TooltipButton
              type="button"
              className="px-btn px-btn--icon px-btn--sm"
              onClick={() => {
                playClick();
                setSpeedFast((v) => !v);
              }}
              aria-label="Velocidade dos bots"
              aria-pressed={speedFast}
              tooltip={
                speedFast
                  ? 'Velocidade rápida (2x) — clique para normal'
                  : 'Velocidade normal (1x) — clique para acelerar (2x)'
              }
              tooltipPlacement="bottom-end"
              style={{ fontFamily: 'var(--font-display)', fontSize: '0.58rem', color: speedFast ? 'var(--gold-light)' : 'var(--text-primary)' }}
            >
              {speedFast ? '2x' : '1x'}
            </TooltipButton>

            <TooltipButton
              type="button"
              className="px-btn px-btn--icon"
              onClick={() => {
                playClick();
                onOpenAudio();
              }}
              aria-label="Som e música"
              tooltip="Configurar música Lo-Fi, volume e efeitos sonoros"
              tooltipPlacement="bottom-end"
            >
              <span style={{ width: 20, height: 20, display: 'block' }}>
                <PixelSprite sprite={soundActive ? UI_ICON_SPRITES.soundOn : UI_ICON_SPRITES.soundOff} />
              </span>
            </TooltipButton>

            <TooltipButton
              type="button"
              className="px-btn px-btn--icon"
              onClick={() => {
                playClick();
                setScoreboardOpen(true);
              }}
              aria-label="Placar"
              tooltip="Abrir placar de todas as rodadas (P)"
              tooltipPlacement="bottom-end"
            >
              <span style={{ width: 20, height: 20, display: 'block' }}>
                <PixelSprite sprite={UI_ICON_SPRITES.score} />
              </span>
            </TooltipButton>

            <TooltipButton
              type="button"
              className="px-btn px-btn--icon"
              onClick={() => {
                playClick();
                onOpenLearn();
              }}
              aria-label="Regras"
              tooltip="Abrir guia de regras e modo de treino"
              tooltipPlacement="bottom-end"
            >
              <span style={{ width: 20, height: 20, display: 'block' }}>
                <PixelSprite sprite={UI_ICON_SPRITES.book} />
              </span>
            </TooltipButton>
          </div>
        </header>

        {/* Opponents Strip */}
        <section className="opponents-strip" aria-label="Adversários">
          {opponents.map((bot) => {
            const isActive =
              isSimultaneousBidding
                ? canPlayerBidNow(state, bot.id)
                : state.phase !== 'TRICK_RESULT' &&
                  state.phase !== 'ROUND_SUMMARY' &&
                  state.phase !== 'GAME_OVER' &&
                  state.currentPlayerIndex === bot.id;
            const isDealer = state.dealerIndex === bot.id;
            const avatar = AVATAR_SPRITES[bot.avatarId] ?? AVATAR_SPRITES['bot-aldric'];
            const bidClass = getBidStatusClass(bot.tricksWon, bot.bid);
            const isHiddenReady = isSimultaneousBidding && bot.bid === null && Boolean(bot.bidSubmitted);

            return (
              <div
                key={bot.id}
                className={`seat-card ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'true' : undefined}
              >
                <div className="seat-card__top">
                  <div className="seat-avatar">
                    <PixelSprite sprite={avatar} />
                    {tableTheme === 'christmas' && (
                      <span className="santa-hat" aria-hidden="true">
                        <PixelSprite sprite={UI_ICON_SPRITES.santaHat} />
                      </span>
                    )}
                    {isDealer && (
                      <span className="dealer-coin" title="Carteador">
                        D
                      </span>
                    )}
                  </div>
                  <div className="seat-name-wrap">
                    <div className="seat-name-row">
                      <span className="seat-name">{bot.name}</span>
                      {onlineMode && bot.isHuman && (() => {
                        const isOnline =
                          !onlineMode.presenceSynced ||
                          onlineMode.onlineSeatIndexes.includes(bot.id);
                        return (
                          <span
                            className={`presence-dot ${isOnline ? 'is-online' : 'is-offline'}`}
                            title={
                              isOnline
                                ? 'Online na sala'
                                : 'Desconectado ou em segundo plano'
                            }
                            aria-label={isOnline ? 'Online' : 'Offline'}
                          />
                        );
                      })()}
                    </div>
                    {bot.personality && (
                      <span
                        className="seat-trait"
                        title={BOT_PERSONALITY_INFO[bot.personality].description}
                      >
                        {BOT_PERSONALITY_INFO[bot.personality].label}
                      </span>
                    )}
                  </div>
                </div>
                <div className="seat-stats">
                  <span className="seat-score">{bot.score} pt</span>
                  <span
                    className={`seat-bid ${isHiddenReady ? 'is-ready' : bidClass}`}
                    title={
                      isHiddenReady
                        ? 'Aposta oculta registrada — será revelada quando todos apostarem'
                        : bot.bid === null
                          ? 'Ainda não apostou'
                          : `Vazas ganhas / Aposta: ${bot.tricksWon} de ${bot.bid}`
                    }
                  >
                    {bot.bid !== null ? `${bot.tricksWon}/${bot.bid}` : isHiddenReady ? 'Pronto' : '?'}
                  </span>
                </div>
                {onlineMode?.isHost && bot.isHuman && state.phase !== 'GAME_OVER' && (
                  <button
                    type="button"
                    className="seat-bot-takeover"
                    disabled={onlineMode.busy}
                    onClick={() => {
                      playClick();
                      void onlineMode.onReplaceWithBot(bot.id);
                    }}
                    title={`Substituir ${bot.name} por um bot`}
                  >
                    Passar p/ Bot
                  </button>
                )}
              </div>
            );
          })}
        </section>

        {/* Bot RPG Reaction Rail */}
        <div className="reaction-rail" aria-live="polite">
          {reaction && (
            <div
              key={reaction.key}
              className={`bot-bubble ${reaction.isHumanEmote ? 'is-human-emote' : ''}`}
              style={{ left: `${reactionAnchorPct}%` }}
            >
              {reaction.text}
            </div>
          )}
        </div>

        {/* Center Felt Arena */}
        <main className="table-arena">
          {tableTheme === 'christmas' && (
            <div className="theme-decor theme-decor--christmas" aria-hidden="true">
              <div className="christmas-lights">
                {Array.from({ length: 10 }, (_, idx) => (
                  <span
                    key={idx}
                    className={`christmas-bulb christmas-bulb--${idx % 4}`}
                    style={{ animationDelay: `${(idx * 0.27).toFixed(2)}s` }}
                  />
                ))}
              </div>
              {CHRISTMAS_FLAKES.map((flake, idx) => (
                <span
                  key={idx}
                  className="christmas-flake"
                  style={{
                    left: flake.left,
                    width: flake.size,
                    height: flake.size,
                    animationDelay: flake.delay,
                    animationDuration: flake.duration,
                  }}
                />
              ))}
            </div>
          )}

          {tableTheme === 'newyear2027' && (
            <div className="theme-decor theme-decor--newyear2027" aria-hidden="true">
              <span className="ny2027-crest">★ 2027 ★</span>
              {NEW_YEAR_STARS.map((star, idx) => (
                <span
                  key={idx}
                  className="ny2027-star"
                  style={{
                    left: star.left,
                    top: star.top,
                    backgroundColor: star.color,
                    animationDelay: star.delay,
                  }}
                />
              ))}
              {NEW_YEAR_FIREWORKS.map((fw, fwIdx) => (
                <div
                  key={fwIdx}
                  className="ny-firework"
                  style={{ left: fw.left, top: fw.top }}
                >
                  <span
                    className="ny-firework__core"
                    style={{
                      backgroundColor: fw.secondary,
                      animationDuration: fw.duration,
                      animationDelay: fw.delay,
                    }}
                  />
                  {FIREWORK_SPARKS.map((spark, sIdx) => (
                    <span
                      key={sIdx}
                      className={`ny-firework__spark ${spark.inner ? 'is-inner' : ''}`}
                      style={
                        {
                          '--dx': `${spark.dx}px`,
                          '--dy': `${spark.dy}px`,
                          backgroundColor: spark.inner ? fw.secondary : fw.primary,
                          animationDuration: fw.duration,
                          animationDelay: fw.delay,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              ))}
            </div>
          )}

          {achievementToast && (
            <div className="achievement-toast" role="status" aria-live="polite">
              <span className="achievement-toast__icon">
                <PixelSprite sprite={UI_ICON_SPRITES.medal} />
              </span>
              <span>
                <strong>Conquista:</strong> {achievementToast.title}
              </span>
            </div>
          )}

          {onlineMode && (onlineMode.connectionStatus === 'reconnecting' || onlineMode.error) && (
            <div className="connection-banner" role="status" aria-live="polite">
              {onlineMode.error ?? 'Reconectando à sala...'}
            </div>
          )}

          <div className="arena-meta">
            {ledSuit && (
              <span className="led-pill" style={{ borderColor: SUIT_INFO[ledSuit].light }}>
                <span className="led-pill__icon">
                  <PixelSprite sprite={SUIT_ICON_SPRITES[ledSuit]} />
                </span>
                Naipe: {SUIT_INFO[ledSuit].name}
              </span>
            )}
            {state.lastTrick.length > 0 && state.phase === 'PLAYING' && (
              <TooltipButton
                type="button"
                className="px-btn px-btn--sm"
                onClick={() => {
                  playClick();
                  setLastTrickOpen(true);
                }}
                tooltip="Ver as cartas jogadas na vaza anterior"
                tooltipPlacement="bottom"
              >
                Última vaza
              </TooltipButton>
            )}
          </div>

          <div
            key={`${state.phase}-${state.currentPlayerIndex}-${state.lastTrickWinner ?? ''}`}
            className="status-banner"
            role="status"
            aria-live="polite"
          >
            {humanPrompt() ?? state.statusMessage}
          </div>

          {!(
            (state.phase === 'BIDDING' || state.phase === 'CHOOSE_TRUMP') &&
            state.currentTrick.length === 0
          ) && (
            <div
              className={`trick-zone ${state.phase === 'TRICK_RESULT' ? 'is-resolving' : ''}`}
              aria-label="Cartas na mesa"
            >
              {state.currentTrick.length === 0 ? (
                <p className="trick-empty">Nenhuma carta jogada ainda nesta vaza.</p>
              ) : (
                state.currentTrick.map((entry) => {
                  const isWinner = currentWinningPlayer === entry.playerIndex;
                  const player = state.players[entry.playerIndex];
                  const isTrumpCard =
                    state.trumpSuit !== null &&
                    entry.card.kind === 'suit' &&
                    entry.card.suit === state.trumpSuit;
                  const originClass = getSeatTrickOriginClass(
                    entry.playerIndex,
                    localPlayerIndex,
                    state.players.length,
                  );
                  const specialClass = entry.card.kind === 'jester' ? 'trick-slot--jester' : '';

                  return (
                    <div
                      key={`${state.round}-${state.trickNumber}-${entry.playerIndex}-${entry.card.id}`}
                      className={`trick-slot ${originClass} ${specialClass} ${isWinner ? 'is-winner' : ''}`}
                    >
                      {entry.card.kind === 'wizard' && (
                        <span className="wizard-sparkles" aria-hidden="true">
                          <span className="wizard-spark" />
                          <span className="wizard-spark" />
                          <span className="wizard-spark" />
                          <span className="wizard-spark" />
                        </span>
                      )}
                      <PixelCard
                        card={entry.card}
                        size="sm"
                        winning={isWinner}
                        isTrump={isTrumpCard}
                      />
                      <span className="trick-slot__name">{player.name}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {state.phase === 'TRICK_RESULT' && (
            <button
              type="button"
              className="px-btn px-btn--primary trick-continue-btn"
              onClick={() => {
                playClick();
                setReaction(null);
                if (onlineMode) {
                  void onlineMode.onAction({ actionType: 'RESOLVE_TRICK' });
                } else {
                  setState((curr) => resolveTrick(curr));
                }
              }}
            >
              {state.trickNumber < state.round
                ? 'Próxima vaza'
                : state.round < state.maxRounds
                  ? 'Ver resultado da rodada'
                  : 'Ver resultado final'}
            </button>
          )}

          {onlineMode && (
            <div className="emote-dock">
              {selfEmote && (
                <div key={selfEmote.key} className="self-emote-bubble" role="status">
                  {selfEmote.text}
                </div>
              )}
              {emotePickerOpen && (
                <div className="emote-tray" role="menu" aria-label="Reações rápidas">
                  {ONLINE_EMOTES.map((emote) => (
                    <button
                      key={emote.id}
                      type="button"
                      role="menuitem"
                      className="emote-chip"
                      disabled={emoteCooldown}
                      onClick={() => handleSendEmote(emote.id)}
                    >
                      {emote.label}
                    </button>
                  ))}
                </div>
              )}
              <TooltipButton
                type="button"
                className="px-btn px-btn--icon px-btn--sm emote-trigger-btn"
                aria-label="Reações rápidas"
                aria-expanded={emotePickerOpen}
                tooltip="Enviar reação rápida para a mesa"
                tooltipPlacement="top-end"
                onClick={() => {
                  playClick();
                  setEmotePickerOpen((open) => !open);
                }}
              >
                <span style={{ width: 18, height: 18, display: 'block' }}>
                  <PixelSprite sprite={UI_ICON_SPRITES.chat} />
                </span>
              </TooltipButton>
            </div>
          )}
        </main>

        {/* Bottom Player Dock */}
        <section className="player-dock" aria-label="Sua área">
          <div className="human-bar">
            <div className="human-bar__left">
              <div className="seat-avatar" style={{ width: 28, height: 28 }}>
                <PixelSprite sprite={AVATAR_SPRITES[human.avatarId] ?? AVATAR_SPRITES.hero} />
                {tableTheme === 'christmas' && (
                  <span className="santa-hat" aria-hidden="true">
                    <PixelSprite sprite={UI_ICON_SPRITES.santaHat} />
                  </span>
                )}
                {state.dealerIndex === localPlayerIndex && (
                  <span className="dealer-coin" title="Você é o carteador">
                    D
                  </span>
                )}
              </div>
              <div className="human-bar__info">
                <span className="human-bar__name">{human.name}</span>
                <span className="human-bar__score">{human.score} pontos</span>
              </div>
              {onlineMode && (
                <TooltipButton
                  type="button"
                  className="px-btn px-btn--sm hud-room-pill"
                  onClick={() => {
                    playClick();
                    const url = buildRoomInviteUrl(onlineMode.roomCode);
                    void navigator.clipboard?.writeText(url).catch(() => {});
                    setCopiedRoomToast(true);
                    window.setTimeout(() => setCopiedRoomToast(false), 1800);
                  }}
                  tooltip="Copiar link de convite da sala"
                  tooltipPlacement="top"
                >
                  {copiedRoomToast ? 'Copiado!' : `Sala ${onlineMode.roomCode}`}
                </TooltipButton>
              )}
            </div>
            <div className="human-bar__right">
              {isHumanTurn && (
                <TooltipButton
                  type="button"
                  className={`px-btn px-btn--sm oracle-btn ${oracleAdvice ? 'is-active' : ''}`}
                  onClick={handleToggleOracle}
                  aria-pressed={Boolean(oracleAdvice)}
                  aria-label="Oráculo"
                  tooltip="Pedir dica de estratégia nível Arquimago (O)"
                  tooltipPlacement="top-end"
                >
                  <span style={{ width: 16, height: 16, display: 'inline-block', flexShrink: 0 }}>
                    <PixelSprite sprite={UI_ICON_SPRITES.oracle} />
                  </span>
                  <span>Oráculo</span>
                </TooltipButton>
              )}
              <span
                className={`seat-bid ${state.phase === 'BIDDING' && human.bid !== null ? 'is-ready' : getBidStatusClass(human.tricksWon, human.bid)}`}
                style={{ padding: '0.15rem 0.5rem', fontSize: 'var(--text-sm)' }}
              >
                {human.bid === null
                  ? 'Aposta: ?'
                  : state.phase === 'BIDDING'
                    ? `Aposta: ${human.bid}`
                    : `Vazas: ${human.tricksWon}/${human.bid}`}
              </span>
            </div>
          </div>

          {oracleAdvice && (
            <div className="oracle-bar" role="status">
              <span className="oracle-bar__icon" aria-hidden="true">
                <PixelSprite sprite={UI_ICON_SPRITES.oracle} />
              </span>
              <div className="oracle-bar__text">
                <strong>{oracleAdvice.headline}</strong>
                <span>{oracleAdvice.reason}</span>
              </div>
              <TooltipButton
                type="button"
                className="px-btn px-btn--sm"
                onClick={() => setOracleAdvice(null)}
                aria-label="Fechar dica"
                tooltip="Fechar dica do Oráculo"
                tooltipPlacement="top-end"
              >
                X
              </TooltipButton>
            </div>
          )}

          {hintMessage && (
            <div className="hint-bar" role="alert">
              {hintMessage}
            </div>
          )}

          {state.phase === 'CHOOSE_TRUMP' && isHumanTurn && (
            <div className="action-tray">
              <div className="action-tray__title">
                <span>Saiu um Mago! Escolha o trunfo:</span>
              </div>
              <div className="trump-grid">
                {SUITS.map((suit) => (
                  <button
                    key={suit}
                    type="button"
                    className={`trump-btn ${oracleAdvice?.recommendedSuit === suit ? 'is-recommended' : ''}`}
                    style={{ backgroundColor: SUIT_INFO[suit].hex }}
                    onClick={() => handleChooseTrump(suit)}
                  >
                    <span className="trump-btn__icon">
                      <PixelSprite sprite={SUIT_ICON_SPRITES[suit]} />
                    </span>
                    {SUIT_INFO[suit].name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {state.phase === 'BIDDING' && isHumanTurn && (
            <div className="action-tray">
              <div className="action-tray__title">
                <span>Quantas vazas você vai ganhar?</span>
                <span className="action-tray__sub">
                  {isSimultaneousBidding && !tournamentDealerStage
                    ? `Prontos: ${readyBidsCount}/${state.players.length}`
                    : `Soma: ${totalBidsSoFar}/${state.round}`}
                  {state.round >= 6 ? ' · Deslize →' : ''}
                </span>
              </div>
              <div ref={bidGridRef} className="bid-grid">
                {Array.from({ length: state.round + 1 }, (_, n) => {
                  const isForbidden = forbiddenHumanBid !== null && n === forbiddenHumanBid;
                  const isRecommended = oracleAdvice?.recommendedBid === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      data-bid={n}
                      className={`bid-btn ${isForbidden ? 'is-forbidden' : ''} ${isRecommended ? 'is-recommended' : ''}`}
                      aria-disabled={isForbidden || undefined}
                      aria-label={isForbidden ? `Apostar ${n} (proibido pela regra de torneio)` : `Apostar ${n} vazas`}
                      onClick={() => handleSubmitBid(n)}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
              {forbiddenHumanBid !== null && (
                <p className="action-tray__sub">
                  Regra de torneio: aposta {forbiddenHumanBid} proibida (a soma não pode fechar {state.round}).
                </p>
              )}
            </div>
          )}

          {state.phase === 'PLAYING' && isHumanTurn && selectedCard && (
            <div className="action-tray confirm-bar">
              <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                {getCardDisplayName(selectedCard)}
              </span>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  className="px-btn px-btn--sm"
                  onClick={() => {
                    playClick();
                    setSelectedCardId(null);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="px-btn px-btn--primary px-btn--sm"
                  onClick={() => executeHumanPlay(selectedCard)}
                >
                  Jogar carta
                </button>
              </div>
            </div>
          )}

          <div className="hand-scroller" role="group" aria-label="Suas cartas na mão">
            {human.hand.map((card, idx) => {
              const isLegal = state.phase === 'PLAYING' && isHumanTurn ? legalIds.has(card.id) : true;
              const isDisabled = state.phase === 'PLAYING' && isHumanTurn && !isLegal;
              const isTrumpCard =
                state.trumpSuit !== null &&
                card.kind === 'suit' &&
                card.suit === state.trumpSuit;
              const isRecommended = oracleAdvice?.recommendedCardId === card.id;
              const dealDelay = DEAL_DELAYS[Math.min(idx, DEAL_DELAYS.length - 1)];

              return (
                <div
                  key={`${state.round}-${card.id}`}
                  className={`hand-card-wrap ${isRecommended ? 'is-recommended' : ''}`}
                  style={{ animationDelay: `${dealDelay}ms` }}
                >
                  <PixelCard
                    card={card}
                    size="md"
                    interactive
                    isTrump={isTrumpCard}
                    selected={selectedCardId === card.id}
                    disabled={isDisabled}
                    onClick={() => handleCardTap(card)}
                  />
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Round Summary Modal */}
      <PixelDialog
        open={state.phase === 'ROUND_SUMMARY'}
        title={`Fim da Rodada ${state.round}`}
        titleId="round-summary-title"
        closedBy="none"
        showCloseButton={false}
        footer={
          <button
            type="button"
            className="px-btn px-btn--primary"
            autoFocus
            onClick={() => {
              playClick();
              if (onlineMode) {
                void onlineMode.onAction({ actionType: 'NEXT_ROUND' });
              } else {
                setState((curr) => advanceToNextRound(curr));
              }
            }}
          >
            Próxima rodada (R{state.round + 1})
          </button>
        }
      >
        {lastHistoryEntry && (() => {
          const maxScore = Math.max(...state.players.map((pl) => pl.score));
          return (
            <div className="round-summary-wrap">
              <table className="round-summary-table">
                <thead>
                  <tr>
                    <th scope="col" className="col-player">Jogador</th>
                    <th scope="col" className="col-round">Rodada</th>
                    <th scope="col" className="col-total">Geral</th>
                  </tr>
                </thead>
                <tbody>
                  {state.players.map((p, idx) => {
                    const delta = lastHistoryEntry.roundPoints[idx];
                    const hit = delta >= 0;
                    const isLeader = p.score === maxScore;
                    return (
                      <tr key={p.id} className={p.isHuman ? 'is-human' : ''}>
                        <td className="col-player">
                          <div className="round-player-cell">
                            <div className="seat-avatar" style={{ width: 26, height: 26 }}>
                              <PixelSprite sprite={AVATAR_SPRITES[p.avatarId] ?? AVATAR_SPRITES['bot-aldric']} />
                              {tableTheme === 'christmas' && (
                                <span className="santa-hat" aria-hidden="true">
                                  <PixelSprite sprite={UI_ICON_SPRITES.santaHat} />
                                </span>
                              )}
                            </div>
                            <div className="round-player-info">
                              <strong>
                                {p.name}
                                {isLeader && (
                                  <span className="round-leader-star" title="Líder atual"> ★</span>
                                )}
                              </strong>
                              <span className="round-player-meta">
                                Apostou {lastHistoryEntry.bids[idx]}, fez {lastHistoryEntry.tricksWon[idx]}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="col-round">
                          <span className={`summary-delta ${hit ? 'is-pos' : 'is-neg'}`}>
                            {hit ? `+${delta}` : delta}
                          </span>
                        </td>
                        <td className={`col-total ${isLeader ? 'is-leader' : ''}`}>
                          <strong>{p.score} pt</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })()}
      </PixelDialog>

      {/* Game Over Modal */}
      <PixelDialog
        open={state.phase === 'GAME_OVER'}
        title="Fim de Jogo!"
        titleId="game-over-title"
        wide
        closedBy="none"
        showCloseButton={false}
        footer={
          onlineMode ? (
            <>
              <button
                type="button"
                className="px-btn"
                onClick={() => {
                  playClick();
                  onReturnHome();
                }}
              >
                Sair da Sala
              </button>
              {onlineMode.isHost && (
                <button
                  type="button"
                  className="px-btn px-btn--primary"
                  autoFocus
                  disabled={onlineMode.busy}
                  onClick={() => {
                    playClick();
                    void onlineMode.onRematch();
                  }}
                >
                  {onlineMode.busy ? 'Reiniciando...' : 'Revanche'}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                className="px-btn"
                onClick={() => {
                  playClick();
                  onReturnHome();
                }}
              >
                Menu Principal
              </button>
              <button
                type="button"
                className="px-btn px-btn--primary"
                autoFocus
                onClick={() => {
                  playClick();
                  onRestart();
                }}
              >
                Jogar Novamente
              </button>
            </>
          )
        }
      >
        {rankedPlayers.length > 0 && (
          <>
            <div className="podium-banner">
              <div className="podium-banner__trophy">
                <PixelSprite sprite={UI_ICON_SPRITES.trophy} />
              </div>
              <div className="podium-banner__title">
                {rankedPlayers[0].id === localPlayerIndex
                  ? 'Vitória do Mestre!'
                  : `${rankedPlayers[0].name} venceu!`}
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
                Pontuação campeã: {rankedPlayers[0].score} pontos
              </p>
            </div>

            <div className="summary-list">
              {rankedPlayers.map((p, rank) => (
                <div
                  key={p.id}
                  className={`summary-row ${rank === 0 ? 'is-leader' : p.isHuman ? 'is-human' : ''}`}
                >
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '0.72rem', color: rank === 0 ? 'var(--gold-light)' : 'var(--text-muted)' }}>
                    {rank + 1}º
                  </strong>
                  <div>
                    <strong>{p.name}</strong>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
                      {exactHitsByPlayer[p.id]}/{state.maxRounds} apostas exatas
                    </div>
                  </div>
                  <span />
                  <strong>{p.score} pt</strong>
                </div>
              ))}
            </div>
            {state.history.length > 0 && (
              <ScoreHistoryChart
                players={state.players}
                history={state.history}
                highlightPlayerId={localPlayerIndex}
              />
            )}
            <div className="share-result-row">
              <button
                type="button"
                className="px-btn px-btn--secondary px-btn--sm"
                onClick={() => {
                  playClick();
                  const text = formatMatchResultText({
                    players: state.players,
                    history: state.history,
                    maxRounds: state.maxRounds,
                    quickMode: state.config.quickMode,
                    forbidEvenBids: state.config.forbidEvenBids,
                    isOnline: Boolean(onlineMode),
                  });
                  const finishCopy = async () => {
                    try {
                      await navigator.clipboard.writeText(text);
                      setShareFeedback('Placar copiado para o WhatsApp!');
                    } catch {
                      setShareFeedback('Não foi possível copiar automaticamente.');
                    }
                    window.setTimeout(() => setShareFeedback(null), 2600);
                  };
                  if (typeof navigator.share === 'function') {
                    void navigator
                      .share({ title: 'WIZARD 16-Bit — Resultado', text })
                      .catch(() => finishCopy());
                  } else {
                    void finishCopy();
                  }
                }}
              >
                Compartilhar placar
              </button>
              {shareFeedback && <span className="share-result-feedback">{shareFeedback}</span>}
            </div>
            {onlineMode && !onlineMode.isHost && (
              <p className="rematch-wait-note">Aguardando o anfitrião iniciar revanche...</p>
            )}
          </>
        )}
      </PixelDialog>

      <VictoryConfetti active={humanWon} />

      {/* Last Trick Peek Dialog */}
      <PixelDialog
        open={lastTrickOpen}
        onClose={() => setLastTrickOpen(false)}
        title="Última Vaza"
        titleId="last-trick-title"
        closedBy="any"
        footer={
          <button type="button" className="px-btn px-btn--primary" onClick={() => setLastTrickOpen(false)}>
            Fechar
          </button>
        }
      >
        <div className="last-trick-row">
          {state.lastTrick.map((entry) => {
            const isWin = state.lastTrickWinner === entry.playerIndex;
            return (
              <div key={entry.playerIndex} className={`trick-slot ${isWin ? 'is-winner' : ''}`}>
                <PixelCard card={entry.card} size="md" winning={isWin} />
                <span className="trick-slot__name">{state.players[entry.playerIndex].name}</span>
              </div>
            );
          })}
        </div>
      </PixelDialog>

      {/* Exit Confirmation Dialog */}
      <PixelDialog
        open={exitConfirmOpen}
        onClose={() => setExitConfirmOpen(false)}
        title="Sair da Partida?"
        titleId="exit-confirm-title"
        closedBy="any"
        footer={
          <>
            <button
              type="button"
              className="px-btn"
              autoFocus
              onClick={() => setExitConfirmOpen(false)}
            >
              Continuar jogando
            </button>
            <button
              type="button"
              className="px-btn px-btn--danger"
              onClick={() => {
                playClick();
                setExitConfirmOpen(false);
                onReturnHome();
              }}
            >
              Sair ao menu
            </button>
          </>
        }
      >
        <p>
          {onlineMode
            ? 'Ao sair, um bot assumirá sua cadeira para que os outros jogadores possam continuar.'
            : 'Sua partida fica salva automaticamente e pode ser retomada pelo botão "Continuar partida" no menu principal.'}
        </p>
      </PixelDialog>

      {/* Full Scoreboard Dialog */}
      <ScoreboardDialog
        open={scoreboardOpen}
        onClose={() => setScoreboardOpen(false)}
        state={state}
        localPlayerIndex={localPlayerIndex}
      />
    </div>
  );
}
