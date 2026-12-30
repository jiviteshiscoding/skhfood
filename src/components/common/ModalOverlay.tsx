import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface ModalOverlayProps extends React.HTMLAttributes<HTMLDivElement> {
  onClose: () => void;
  variant?: 'dialog' | 'drawer';
  /** Off by default so a stray tap never throws away a half-filled form. */
  dismissOnBackdrop?: boolean;
}

const openStack: symbol[] = [];
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Backdrop for every dialog, sheet and drawer. Rendered in a portal so an
 * animated ancestor can never become its containing block; locks page scroll,
 * closes on Escape (topmost only), and keeps keyboard focus inside.
 */
export const ModalOverlay: React.FC<ModalOverlayProps> = ({
  onClose,
  variant = 'dialog',
  dismissOnBackdrop = false,
  children,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const token = Symbol('modal');
    openStack.push(token);
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('ft-modal-open');
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (openStack[openStack.length - 1] !== token) return;
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !ref.current) return;
      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === ref.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openStack.splice(openStack.indexOf(token), 1);
      if (openStack.length === 0) {
        document.body.style.overflow = '';
        document.body.classList.remove('ft-modal-open');
      }
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      {...rest}
      ref={ref}
      data-variant={variant}
      className="ft-modal outline-none"
      onClick={(e) => {
        // Portals bubble React events to their logical parent; keep clicks in here.
        e.stopPropagation();
        if (dismissOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      {children}
    </div>,
    document.body
  );
};
