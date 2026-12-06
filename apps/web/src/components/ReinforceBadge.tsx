import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { KIND_ICONS, KIND_TINTS } from '../lib/identity';

const TINT = KIND_TINTS.reinforce;
const Icon = KIND_ICONS.reinforce;

/** "Reforço": a base the agent wrote after a mistake, in the reinforcement's coral with its icon, wherever it shows. */
export function ReinforceBadge({ className }: { className?: string }) {
  return (
    <Badge className={cn(TINT.soft, TINT.ink, className)}>
      <Icon size={12} strokeWidth={2.6} aria-hidden />
      Reforço
    </Badge>
  );
}
