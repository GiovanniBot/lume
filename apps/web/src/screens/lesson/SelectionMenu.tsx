import { BookmarkPlus, MessageCircle, MessageSquarePlus } from 'lucide-react';
import { motion } from 'motion/react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { EASE_LUME } from '../../lib/motion';

interface SelectionMenuProps {
  /** Pressing a button: keeps the passage chosen while the selection may collapse under the pointer. */
  onHold: () => void;
  onSave: () => void;
  onComment: () => void;
  /** "Perguntar ao tutor": opens the tutor with the passage in its composer. */
  onAsk: () => void;
  busy: boolean;
  ref?: RefObject<HTMLDivElement | null>;
}

/** The keys that move the focus to the menu (a selection never takes the focus on its own). */
const MENU_SHORTCUT = { key: 'a', label: 'Alt + A' } as const;

/** Left / Right / Home / End move between the toolbar's buttons. */
function onToolbarKey(event: KeyboardEvent<HTMLDivElement>) {
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index === -1) return;
  const next =
    event.key === 'ArrowRight' ? (index + 1) % buttons.length
    : event.key === 'ArrowLeft' ? (index - 1 + buttons.length) % buttons.length
    : event.key === 'Home' ? 0
    : event.key === 'End' ? buttons.length - 1
    : -1;
  if (next === -1) return;
  event.preventDefault();
  buttons[next]!.focus();
}

/** Room kept clear at the top for the sticky header, and around the menu. */
const TOP_CLEARANCE = 64;
const GAP = 10;
const EDGE = 12;

/**
 * Desktop: a small floating toolbar just above the selection (below it when there is no room above), following it
 * while the page scrolls. Its buttons don't take the focus on mouse down, so the selection stays.
 */
export function FloatingSelectionMenu({ range, onHold, onSave, onComment, onAsk, busy, ref }: SelectionMenuProps & { range: Range }) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ top: number; left: number; below: boolean } | null>(null);

  useLayoutEffect(() => {
    let frame = 0;
    const measure = () => {
      const menu = box.current;
      if (!menu) return;
      const rects = range.getClientRects();
      const first = rects[0] ?? range.getBoundingClientRect();
      const last = rects[rects.length - 1] ?? first;
      const { width, height } = menu.getBoundingClientRect();
      const below = first.top - height - GAP < TOP_CLEARANCE;
      const target = below ? last : first;
      const top = below ? last.bottom + GAP : first.top - height - GAP;
      const left = Math.min(Math.max(EDGE, target.left + target.width / 2 - width / 2), window.innerWidth - width - EDGE);
      setPlace({ top, left, below });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
    };
  }, [range]);

  return (
    <div
      ref={(element) => {
        box.current = element;
        if (ref) ref.current = element;
      }}
      className="fixed z-30"
      style={{ top: place?.top ?? -9999, left: place?.left ?? -9999 }}
    >
      <motion.div
        role="toolbar"
        aria-label="Trecho selecionado"
        aria-keyshortcuts="Alt+A"
        initial={{ opacity: 0, y: place?.below ? -4 : 4, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: EASE_LUME }}
        onKeyDown={onToolbarKey}
        onPointerDown={(event) => {
          onHold();
          // Keep the selection and the focus where they are on a mouse press.
          if (event.pointerType === 'mouse') event.preventDefault();
        }}
        className="flex items-center gap-1 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-float"
      >
        <Button variant="ghost" size="sm" className="min-h-10 px-3 text-sm" loading={busy} icon={<BookmarkPlus size={18} aria-hidden />} onClick={onSave}>
          Salvar nas minhas anotações
        </Button>
        <Button variant="ghost" size="sm" className="min-h-10 px-3 text-sm" disabled={busy} icon={<MessageSquarePlus size={18} aria-hidden />} onClick={onComment}>
          Salvar e comentar
        </Button>
        <Button variant="ghost" size="sm" className="min-h-10 px-3 text-sm" disabled={busy} icon={<MessageCircle size={18} aria-hidden />} onClick={onAsk}>
          Perguntar ao tutor
        </Button>
        <kbd className="mr-1 ml-0.5 rounded-sm border border-border bg-raised px-1.5 py-0.5 font-mono text-xs text-muted-foreground" title="Leva o foco para este menu">
          {MENU_SHORTCUT.label}
        </kbd>
      </motion.div>
    </div>
  );
}

/**
 * Phones and tablets: a compact bar docked just above the path bar, clear of the system's selection handles and
 * its copy menu, which sit by the text. Three short labels side by side ("Salvar", "Comentar", "Perguntar"); screen
 * readers hear the full ones.
 */
export function DockedSelectionBar({ onHold, onSave, onComment, onAsk, busy, ref, className }: SelectionMenuProps & { className?: string }) {
  return (
    <motion.div
      ref={ref}
      role="toolbar"
      aria-label="Trecho selecionado"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.18, ease: EASE_LUME }}
      onKeyDown={onToolbarKey}
      onPointerDown={onHold}
      className={cn('border-t border-border bg-raised px-3 py-2', className)}
    >
      <div className="mx-auto flex w-full max-w-[680px] gap-2">
        <Button variant="secondary" size="sm" className="flex-1 px-3 text-sm" loading={busy} icon={<BookmarkPlus size={18} aria-hidden />} onClick={onSave}>
          <span aria-hidden>Salvar</span>
          <span className="sr-only">Salvar nas minhas anotações</span>
        </Button>
        <Button variant="secondary" size="sm" className="flex-1 px-3 text-sm" disabled={busy} icon={<MessageSquarePlus size={18} aria-hidden />} onClick={onComment}>
          <span aria-hidden>Comentar</span>
          <span className="sr-only">Salvar e comentar</span>
        </Button>
        <Button variant="secondary" size="sm" className="flex-1 px-3 text-sm" disabled={busy} icon={<MessageCircle size={18} aria-hidden />} onClick={onAsk}>
          <span aria-hidden>Perguntar</span>
          <span className="sr-only">Perguntar ao tutor</span>
        </Button>
      </div>
    </motion.div>
  );
}
