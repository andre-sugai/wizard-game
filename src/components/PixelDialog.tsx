import { ReactNode, useEffect, useRef } from 'react';
import { TooltipButton } from './TooltipButton';

interface PixelDialogProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  titleId: string;
  closedBy?: 'any' | 'closerequest' | 'none';
  wide?: boolean;
  showCloseButton?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

export function PixelDialog({
  open,
  onClose,
  title,
  titleId,
  closedBy = 'any',
  wide = false,
  showCloseButton = true,
  footer,
  children,
}: PixelDialogProps) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without `closedby` (e.g., Safari)
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || closedBy !== 'any') return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [closedBy]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      if (closedBy === 'none') {
        e.preventDefault();
      }
    };

    const handleClose = () => {
      dialog.returnValue = '';
      if (onClose) onClose();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
    };
  }, [closedBy, onClose]);

  const dialogProps: Record<string, string> = {
    closedby: closedBy,
  };

  return (
    <dialog
      ref={ref}
      className={`pixel-dialog ${wide ? 'pixel-dialog--wide' : ''}`.trim()}
      aria-labelledby={titleId}
      {...dialogProps}
    >
      <div className="pixel-dialog__header">
        <h1 id={titleId} className="pixel-dialog__title">
          {title}
        </h1>
        {showCloseButton && (
          <TooltipButton
            type="button"
            className="px-btn px-btn--icon px-btn--sm"
            onClick={() => ref.current?.close()}
            aria-label="Fechar"
            tooltip="Fechar janela"
            tooltipPlacement="bottom-end"
          >
            X
          </TooltipButton>
        )}
      </div>
      <div className="pixel-dialog__body">{children}</div>
      {footer && <div className="pixel-dialog__footer">{footer}</div>}
    </dialog>
  );
}
