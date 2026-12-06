import { cn } from '@/lib/utils';

/**
 * Labels that swap in place ("Copiar" / "Copiado", "Selecionar tudo" / "Limpar seleção"): all of them share one cell,
 * the others invisible, so the control is always as wide as the widest and nothing beside it moves.
 */
export function StableLabel({ labels, current }: { labels: readonly string[]; current: string }) {
  return (
    <span className="grid justify-items-center">
      {labels.map((label) => (
        <span key={label} className={cn('col-start-1 row-start-1 transition-opacity duration-150', label !== current && 'invisible opacity-0')}>
          {label}
        </span>
      ))}
    </span>
  );
}
