import type { ReactNode, RefObject } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { DetailSheet } from './DetailSheet';
import { useIsDesktop } from '../lib/useMediaQuery';

/** Anything with a box on screen: a highlighted passage or the selection. */
export interface Measurable {
  getBoundingClientRect(): DOMRect;
}

interface NotePanelProps {
  open: boolean;
  /** The panel's name: shown as the sheet's title on phones, read as the popover's name on desktop. */
  title: string;
  /** What the popover points at on desktop. */
  anchor: RefObject<Measurable | null>;
  onClose: () => void;
  /** Where the focus goes when the panel closes (the passage it came from); by default it stays where it lands. */
  onClosed?: () => void;
  children: ReactNode;
}

/**
 * A small panel about a kept passage: a popover next to it on desktop (Escape or a click outside closes it), the
 * bottom sheet on phones and tablets (`DetailSheet`).
 */
export function NotePanel({ open, title, anchor, onClose, onClosed, children }: NotePanelProps) {
  const desktop = useIsDesktop();
  if (!desktop) {
    return (
      <DetailSheet open={open} title={title} onClose={onClose} restoreFocus={false}>
        {children}
      </DetailSheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={(next) => !next && onClose()}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        side="bottom"
        align="center"
        sideOffset={10}
        collisionPadding={16}
        aria-label={title}
        className="flex w-[22rem] flex-col gap-3"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed?.();
        }}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

/** The kept passage as a quotation: a left rule and a soft highlight tint. */
export function NoteQuote({ text, clamp = false }: { text: string; clamp?: boolean }) {
  return (
    <blockquote className="border-l-3 border-primary/60 bg-note-mark/45 py-1.5 pr-2 pl-3 text-[0.9375rem] leading-6 whitespace-pre-line">
      <span className={clamp ? 'line-clamp-4' : undefined}>{text}</span>
    </blockquote>
  );
}
