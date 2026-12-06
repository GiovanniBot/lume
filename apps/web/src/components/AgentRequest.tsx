import { ChevronDown, ChevronRight } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';

/**
 * A request for the agent, ready to copy: the quoted text in a dashed sunken box and "Copiar pedido"; `howTo` adds
 * the link "Como pedir ao agente".
 */
export function RequestBox({ text, howTo = false }: { text: string; howTo?: boolean }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-dashed border-input/60 bg-background p-3">
      <p className="text-sm">
        <span className="sr-only">Pedido para o agente: </span>“{text}”
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <CopyButton text={text} label="Copiar pedido" />
        {howTo && (
          <Link to="/configuracoes/agente" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold no-underline hover:underline">
            Como pedir ao agente
            <ChevronRight size={16} aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}

/** A quiet dashed row that opens in place to a request for the agent (no navigation). */
export function RequestDisclosure({ label, icon, request, className }: { label: string; icon?: ReactNode; request: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-left text-sm font-semibold text-muted-foreground transition-colors duration-200 ease-lume hover:border-input hover:text-foreground"
      >
        {icon}
        <span className="flex-1">{label}</span>
        <ChevronDown size={16} className={cn('flex-none transition-transform duration-200 ease-lume', open && 'rotate-180')} aria-hidden />
      </button>
      <div id={panelId} hidden={!open}>
        {open && <RequestBox text={request} />}
      </div>
    </div>
  );
}
