import { Clock } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { HOURS, QUICK_TIMES, formatTime, minuteOptions, parseTime } from '../lib/time';
import { useMediaQuery } from '../lib/useMediaQuery';

/** From `sm` up the picker is a popover under the field; below it, a bottom sheet near the thumb. */
const POPOVER_QUERY = '(min-width: 640px)';

interface TimePickerProps {
  label: string;
  /** `HH:MM`, or `''` when no time is chosen. */
  value: string;
  onChange: (value: string) => void;
  /** Short help under the field. */
  hint?: ReactNode;
  placeholder?: string;
}

/**
 * A labelled time field in the Lume look, in place of `<input type="time">` (whose popup is the system's):
 * quick chips for common times, then an hours column and a minutes column (every 5, plus a saved off-grid
 * minute). Same value contract as the native input: `HH:MM` or `''`.
 */
export function TimePicker({ label, value, onChange, hint, placeholder = 'Escolher horário' }: TimePickerProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wide = useMediaQuery(POPOVER_QUERY);
  const time = parseTime(value);
  const close = () => setOpen(false);

  const trigger = (
    <button
      ref={triggerRef}
      type="button"
      id={id}
      aria-labelledby={`${labelId} ${id}`}
      aria-describedby={hint ? hintId : undefined}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={wide ? undefined : () => setOpen(true)}
      className={cn(
        'flex min-h-12 w-full min-w-0 items-center justify-between gap-3 rounded-lg border border-input bg-background px-4 text-left transition-[border-color,box-shadow] duration-200 ease-lume',
        'focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--accent)] focus-visible:outline-none',
        open && 'border-primary',
      )}
    >
      <span className={cn('tabular-nums', !time && 'text-placeholder')}>{time ? value : placeholder}</span>
      <Clock size={20} className="flex-none text-muted-foreground" aria-hidden />
    </button>
  );

  const panel = (touch: boolean) => <TimePanel value={value} onChange={onChange} onDone={close} touch={touch} />;

  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId} htmlFor={id}>
        {label}
      </Label>
      {wide ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent align="start" aria-label={`${label}: escolher horário`} onOpenAutoFocus={(event) => event.preventDefault()}>
            {panel(false)}
          </PopoverContent>
        </Popover>
      ) : (
        <>
          {trigger}
          <Drawer open={open} onOpenChange={setOpen}>
            <DrawerContent
              onOpenAutoFocus={(event) => event.preventDefault()}
              // The sheet has no Radix trigger, so send the focus back to the field by hand.
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                triggerRef.current?.focus();
              }}
            >
              <DrawerHeader>
                <DrawerTitle>{label}</DrawerTitle>
              </DrawerHeader>
              <DrawerDescription className="sr-only">Escolha a hora e os minutos.</DrawerDescription>
              {panel(true)}
            </DrawerContent>
          </Drawer>
        </>
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

interface TimePanelProps {
  value: string;
  onChange: (value: string) => void;
  onDone: () => void;
  /** In the bottom sheet: taller columns and a "Pronto" button. */
  touch: boolean;
}

function TimePanel({ value, onChange, onDone, touch }: TimePanelProps) {
  const id = useId();
  const time = parseTime(value);
  // Fixed while the panel is open, so moving off a saved off-grid minute does not shift the list under the focus.
  const [minutes] = useState(() => minuteOptions(time?.minute));
  const hourList = useRef<HTMLDivElement>(null);
  const minuteList = useRef<HTMLDivElement>(null);

  // On open: both columns show their chosen value in the middle, and the hours take the focus.
  useEffect(() => {
    for (const list of [hourList.current, minuteList.current]) {
      const option = list?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (list && option) list.scrollTop = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2;
    }
    hourList.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Horários comuns">
        {QUICK_TIMES.map((quick) => {
          const on = value === quick;
          return (
            <Button
              key={quick}
              variant="secondary"
              size="sm"
              aria-pressed={on}
              className={cn(
                'rounded-full bg-background px-0 text-sm tabular-nums',
                !touch && 'min-h-9',
                on && 'border-primary bg-accent text-primary hover:not-disabled:border-primary',
              )}
              onClick={() => {
                onChange(quick);
                onDone();
              }}
            >
              {quick}
            </Button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TimeColumn
          labelId={`${id}-hours`}
          label="Hora"
          options={HOURS}
          selected={time?.hour ?? null}
          onSelect={(hour) => onChange(formatTime(hour, time?.minute ?? '00'))}
          onDone={onDone}
          listRef={hourList}
          touch={touch}
        />
        <TimeColumn
          labelId={`${id}-minutes`}
          label="Minutos"
          options={minutes}
          selected={time?.minute ?? null}
          onSelect={(minute) => onChange(formatTime(time?.hour ?? '00', minute))}
          onDone={onDone}
          closeOnPick
          listRef={minuteList}
          touch={touch}
        />
      </div>
      {(value || touch) && (
        <div className={cn('flex gap-2', touch ? 'flex-col-reverse' : 'justify-end')}>
          {value && (
            <Button
              variant="ghost"
              size="sm"
              className={cn(touch && 'w-full')}
              onClick={() => {
                onChange('');
                onDone();
              }}
            >
              Remover horário
            </Button>
          )}
          {touch && (
            <Button className="w-full" onClick={onDone}>
              Pronto
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

interface TimeColumnProps {
  labelId: string;
  label: string;
  options: readonly string[];
  selected: string | null;
  onSelect: (option: string) => void;
  onDone: () => void;
  /** A pointer pick also closes the picker (the minutes: the last choice). */
  closeOnPick?: boolean;
  listRef: RefObject<HTMLDivElement | null>;
  touch: boolean;
}

/**
 * One scrollable listbox. Selection follows focus: the arrows, Home and End change the value, Space
 * picks the focused option, Enter closes. Only the chosen option (or the first) is in the tab order, so Tab goes to the next column.
 */
function TimeColumn({ labelId, label, options, selected, onSelect, onDone, closeOnPick = false, listRef, touch }: TimeColumnProps) {
  const index = selected === null ? -1 : options.indexOf(selected);
  const tabbable = index < 0 ? 0 : index;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = options.length - 1;
    const next = { ArrowDown: Math.min(index + 1, last), ArrowUp: Math.max(index - 1, 0), Home: 0, End: last }[event.key];
    // Enter closes as it is (it never picks midnight by accident); Space picks the focused option.
    if (event.key === 'Enter') {
      event.preventDefault();
      onDone();
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      const option = options[tabbable];
      if (index < 0 && option !== undefined) onSelect(option);
      return;
    }
    const value = next === undefined ? undefined : options[next];
    if (next === undefined || value === undefined) return;
    event.preventDefault();
    onSelect(value);
    const option = listRef.current?.children[next] as HTMLElement | undefined;
    if (!option || !listRef.current) return;
    option.focus({ preventScroll: true });
    keepInView(listRef.current, option);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
      <div
        ref={listRef}
        role="listbox"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className={cn(
          'relative flex flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-lg border border-border bg-background p-1 [scrollbar-width:thin]',
          touch ? 'h-64' : 'h-56',
        )}
      >
        {options.map((option, i) => {
          const on = i === index;
          return (
            <div
              key={option}
              role="option"
              aria-selected={on}
              tabIndex={i === tabbable ? 0 : -1}
              onClick={() => {
                onSelect(option);
                if (closeOnPick) onDone();
              }}
              className={cn(
                'flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-base font-semibold tabular-nums transition-colors duration-150 ease-lume select-none hover:bg-raised',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
                on && 'bg-accent font-extrabold text-primary hover:bg-accent',
              )}
            >
              {option}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Scrolls `list` just enough to show `option` (not the page, as `scrollIntoView` might). */
function keepInView(list: HTMLElement, option: HTMLElement) {
  const top = option.offsetTop;
  const bottom = top + option.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top - 4;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 4;
}
