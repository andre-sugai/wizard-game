import {
  CARD_BACK_SPRITE,
  JESTER_SPRITES,
  MINI_SUIT_SPRITES,
  SUIT_ICON_SPRITES,
  WIZARD_SPRITES,
  getCourtSprite,
} from '../art/pixelSprites';
import {
  Card,
  SUIT_INFO,
  getCardDisplayName,
} from '../engine/types';
import { PixelSprite } from './PixelSprite';

export type CardSize = 'xs' | 'sm' | 'md' | 'lg';

interface PixelCardProps {
  card?: Card | null;
  faceDown?: boolean;
  size?: CardSize;
  selected?: boolean;
  disabled?: boolean;
  winning?: boolean;
  interactive?: boolean;
  isTrump?: boolean;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

export function PixelCard({
  card,
  faceDown = false,
  size = 'md',
  selected = false,
  disabled = false,
  winning = false,
  interactive = false,
  isTrump = false,
  onClick,
  className = '',
  ariaLabel,
}: PixelCardProps) {
  const classes = [
    'pixel-card',
    `pixel-card--${size}`,
    faceDown || !card ? 'pixel-card--back' : `pixel-card--${card.kind}`,
    !faceDown && card?.kind === 'suit' ? `pixel-card--suit-${card.suit}` : '',
    selected ? 'is-selected' : '',
    disabled ? 'is-disabled' : '',
    winning ? 'is-winning' : '',
    isTrump ? 'is-trump' : '',
    interactive ? 'is-interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const renderContent = () => {
    if (faceDown || !card) {
      return (
        <div className="pixel-card__back-art">
          <PixelSprite sprite={CARD_BACK_SPRITE} />
        </div>
      );
    }

    if (card.kind === 'wizard') {
      const sprite = WIZARD_SPRITES[card.variant] ?? WIZARD_SPRITES[0];
      return (
        <>
          <span className="pixel-card__corner pixel-card__corner--top">
            <span className="pixel-card__rank pixel-card__rank--special">M</span>
          </span>
          <div className="pixel-card__art pixel-card__art--special">
            <PixelSprite sprite={sprite} />
          </div>
          {size !== 'xs' && <span className="pixel-card__banner pixel-card__banner--wizard">MAGO</span>}
        </>
      );
    }

    if (card.kind === 'jester') {
      const sprite = JESTER_SPRITES[card.variant] ?? JESTER_SPRITES[0];
      return (
        <>
          <span className="pixel-card__corner pixel-card__corner--top">
            <span className="pixel-card__rank pixel-card__rank--jester">B</span>
          </span>
          <div className="pixel-card__art pixel-card__art--special">
            <PixelSprite sprite={sprite} />
          </div>
          {size !== 'xs' && <span className="pixel-card__banner pixel-card__banner--jester">BOBO</span>}
        </>
      );
    }

    const meta = SUIT_INFO[card.suit];
    const isCourt = card.value >= 11;
    const centerSprite = isCourt
      ? getCourtSprite(card.suit, card.value as 11 | 12 | 13)
      : SUIT_ICON_SPRITES[card.suit];
    const miniSprite = MINI_SUIT_SPRITES[card.suit];
    const bannerText =
      card.value === 11
        ? 'CAVAL.'
        : card.value === 12
          ? 'RAINHA'
          : card.value === 13
            ? 'REI'
            : meta.shortName;

    return (
      <>
        <span className="pixel-card__corner pixel-card__corner--top">
          <span className="pixel-card__rank">{card.value}</span>
        </span>
        <span className="pixel-card__corner pixel-card__corner--top-right">
          <PixelSprite sprite={miniSprite} className="pixel-card__pip" />
        </span>

        <div className={`pixel-card__art ${isCourt ? 'pixel-card__art--court' : 'pixel-card__art--suit'}`}>
          <PixelSprite sprite={centerSprite} />
        </div>

        {size !== 'xs' && (
          <span className="pixel-card__banner" style={{ backgroundColor: meta.dark }}>
            {bannerText}
          </span>
        )}
      </>
    );
  };

  const label =
    ariaLabel ||
    (faceDown || !card
      ? 'Carta virada'
      : `${getCardDisplayName(card)}${isTrump ? ', naipe de trunfo' : ''}${disabled ? ', não jogável agora' : ''}`);

  if (interactive && onClick) {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        aria-label={label}
        aria-pressed={selected}
        aria-disabled={disabled || undefined}
      >
        {renderContent()}
      </button>
    );
  }

  return (
    <div className={classes} role="img" aria-label={label}>
      {renderContent()}
    </div>
  );
}
