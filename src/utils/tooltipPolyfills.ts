export function initTooltipPolyfills(): void {
  if (typeof window === 'undefined' || typeof HTMLElement === 'undefined') {
    return;
  }

  const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');

  if (!hasNativePopover) {
    void import('@oddbird/popover-polyfill');
  }

  if (!('interestForElement' in HTMLButtonElement.prototype)) {
    void import('interestfor');
  }

  if (typeof CSS !== 'undefined' && !CSS.supports('anchor-name: --a')) {
    void import('@oddbird/css-anchor-positioning');
  }

  // Fallback for browsers with native popover (`auto`/`manual`) but without `popover="hint"` (e.g., Safari).
  if (hasNativePopover) {
    const probe = document.createElement('div');
    probe.popover = 'hint';
    if (probe.popover !== 'hint') {
      document.addEventListener(
        'beforetoggle',
        (event) => {
          const toggleEvent = event as ToggleEvent;
          const target = toggleEvent.target;
          if (
            toggleEvent.newState !== 'open' ||
            !(target instanceof HTMLElement) ||
            target.getAttribute('popover') !== 'hint'
          ) {
            return;
          }

          const openHints = document.querySelectorAll('[popover="hint"]');
          for (const node of openHints) {
            if (node !== target && node instanceof HTMLElement && node.matches(':popover-open')) {
              node.hidePopover();
            }
          }
        },
        true,
      );
    }
  }
}
