import { ButtonHTMLAttributes, CSSProperties, useId } from 'react';

export type TooltipPlacement = 'bottom' | 'bottom-start' | 'bottom-end' | 'top' | 'top-end';

export interface TooltipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tooltip: string;
  tooltipPlacement?: TooltipPlacement;
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function TooltipButton({
  tooltip,
  tooltipPlacement = 'bottom',
  type = 'button',
  style,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  children,
  ...rest
}: TooltipButtonProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const tooltipId = `px-tip-${safeId}`;
  const anchorName = `--px-tip-${safeId}`;

  const normalizedTooltip = normalizeText(tooltip);
  const normalizedLabel = ariaLabel ? normalizeText(ariaLabel) : '';
  const repeatsLabel = Boolean(normalizedLabel && normalizedLabel === normalizedTooltip);
  const includeRole = !repeatsLabel;
  const resolvedDescribedBy = repeatsLabel ? ariaDescribedBy : (ariaDescribedBy ?? tooltipId);

  const buttonStyle = {
    ...style,
    anchorName,
  } as CSSProperties;

  const tooltipStyle = {
    positionAnchor: anchorName,
  } as CSSProperties;

  return (
    <>
      <button
        type={type}
        style={buttonStyle}
        aria-label={ariaLabel}
        aria-describedby={resolvedDescribedBy}
        {...({ interestfor: tooltipId } as Record<string, unknown>)}
        {...rest}
      >
        {children}
      </button>
      <div
        id={tooltipId}
        role={includeRole ? 'tooltip' : undefined}
        className={`px-tooltip px-tooltip--${tooltipPlacement}`}
        style={tooltipStyle}
        {...({ popover: 'hint' } as Record<string, unknown>)}
      >
        {tooltip}
      </div>
    </>
  );
}
