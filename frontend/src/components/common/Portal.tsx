/**
 * Renders children into document.body.
 *
 * Modals must escape the page tree: any ancestor with a transform, filter or
 * backdrop-filter (page entrance animations, tilted cards, frosted glass)
 * becomes the containing block for position:fixed descendants. Without a
 * portal the scanner modal is squeezed into a list row instead of the screen.
 */
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

export function Portal({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
