import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { anchorFromRange, type NoteAnchor } from '../../lib/lessonSelection';

/** A finished selection inside the lesson body: where it sits, and the range (to place the menu by it). */
export interface PendingSelection {
  anchor: NoteAnchor;
  range: Range;
}

/** How long the selection has to rest before the menu shows (handles being dragged on phones fire many changes). */
const SETTLE_MS = 250;

/**
 * Follows the learner's text selection inside `body` and reports it once it settles: after the pointer is released
 * (mouse or finger), or a moment after the last change (keyboard, the phone's selection handles). Nothing shows
 * while a mouse is still dragging. `frozen` keeps the current one (a comment panel is open, the focus moved away).
 * The menu calls `holdPointer` on pointer down, so tapping it doesn't count as clearing the selection.
 */
export function useTextSelection(body: RefObject<HTMLElement | null>, frozen: boolean) {
  const [pending, setPending] = useState<PendingSelection | null>(null);
  const pointerDown = useRef(false);
  const holding = useRef(false);
  const frozenRef = useRef(frozen);
  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);

  const read = useCallback(() => {
    if (frozenRef.current || holding.current || pointerDown.current) return;
    const root = body.current;
    const selection = document.getSelection();
    if (!root || !selection || selection.rangeCount === 0 || selection.isCollapsed) {
      setPending(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const anchor = anchorFromRange(root, range);
    setPending((current) => {
      if (!anchor) return null;
      // The same passage: keep the object, so the menu doesn't move or re-render.
      if (current && current.anchor.block === anchor.block && current.anchor.startOffset === anchor.startOffset && current.anchor.quote === anchor.quote) {
        return current;
      }
      return { anchor, range: range.cloneRange() };
    });
  }, [body]);

  useEffect(() => {
    let timer = 0;
    const settle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(read, SETTLE_MS);
    };
    const onPointerDown = (event: PointerEvent) => {
      // Fingers select with the phone's own handles, which fire no pointer events: those settle by time instead.
      if (event.pointerType === 'touch') return;
      // While a mouse button is held, nothing shows, wherever the drag began: a selection often starts in the
      // margin beside the text, or between two blocks, and is dragged into it.
      pointerDown.current = true;
      // Only a press inside the text starts a new selection; the menu and the panels have their own buttons.
      if (body.current?.contains(event.target as Node)) setPending(null);
    };
    const onPointerUp = () => {
      if (!pointerDown.current) return;
      pointerDown.current = false;
      window.clearTimeout(timer);
      // The selection is final only after the browser handled the release.
      timer = window.setTimeout(read, 0);
    };
    document.addEventListener('selectionchange', settle);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
    // A button released outside the window sends no pointerup here.
    window.addEventListener('blur', onPointerUp);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('blur', onPointerUp);
      document.removeEventListener('selectionchange', settle);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerUp);
    };
  }, [body, read]);

  /** Forgets the selection and clears it on the page (after saving, or Escape). */
  const clear = useCallback(() => {
    setPending(null);
    document.getSelection()?.removeAllRanges();
  }, []);

  /** Pressing the menu: the selection may collapse under the finger, but the passage stays chosen until the tap ends. */
  const holdPointer = useCallback(() => {
    holding.current = true;
    const release = () => {
      window.setTimeout(() => {
        holding.current = false;
      }, 400);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', release);
    };
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', release);
  }, []);

  return { pending, clear, holdPointer };
}
