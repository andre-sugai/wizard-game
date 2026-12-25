import { PlayerState, RoundHistoryEntry } from '../engine/types';

export interface FormatMatchResultParams {
  players: PlayerState[];
  history: RoundHistoryEntry[];
  maxRounds: number;
  quickMode: boolean;
  forbidEvenBids: boolean;
  isOnline: boolean;
  shareUrl?: string;
}

const DEFAULT_SHARE_URL = 'https://wizard-jogo.netlify.app';
const MEDALS = ['🥇', '🥈', '🥉'] as const;

function resolveCleanShareUrl(explicitUrl?: string): string {
  const raw =
    explicitUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : DEFAULT_SHARE_URL);

  try {
    const parsed = new URL(raw);
    parsed.searchParams.delete('sala');
    const clean = parsed.toString();
    return clean.endsWith('?') ? clean.slice(0, -1) : clean;
  } catch {
    return raw.replace(/\?.*$/, '') || DEFAULT_SHARE_URL;
  }
}

export function formatMatchResultText({
  players,
  history,
  maxRounds,
  quickMode,
  forbidEvenBids,
  isOnline,
  shareUrl,
}: FormatMatchResultParams): string {
  const exactCounts: Record<number, number> = {};
  players.forEach((p, idx) => {
    exactCounts[p.id] = history.reduce(
      (acc, entry) => acc + (entry.bids[idx] === entry.tricksWon[idx] ? 1 : 0),
      0,
    );
  });

  const ranked = [...players].sort((a, b) => b.score - a.score || a.id - b.id);

  const modeParts: string[] = [];
  if (isOnline) modeParts.push('Online');
  modeParts.push(quickMode ? `Rápida (${maxRounds} rod.)` : `Clássica (${maxRounds} rod.)`);
  if (forbidEvenBids) modeParts.push('Torneio');

  const lines: string[] = [`🧙‍♂️ *WIZARD 16-Bit* — ${modeParts.join(' · ')}`, ''];

  ranked.forEach((player, rank) => {
    const exact = exactCounts[player.id] ?? 0;
    const prefix = rank < MEDALS.length ? MEDALS[rank] : `${rank + 1}º`;
    const displayName = rank === 0 ? `*${player.name}*` : player.name;
    lines.push(`${prefix} ${displayName} — ${player.score} pt (${exact}/${maxRounds} exatas)`);
  });

  lines.push('');
  lines.push(`Jogue em: ${resolveCleanShareUrl(shareUrl)}`);

  return lines.join('\n');
}
