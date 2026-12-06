import type { Concept } from '@lume/core';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { KIND_TINTS } from '../lib/identity';

/**
 * What to do next, by state: ask the agent about the next concept of the chosen tracks (a link to its sheet
 * on the map), or, with nothing left there, choose what comes next on the Mapa.
 */
export function Nudge({ concept, lead }: { concept: Concept | undefined; lead: string }) {
  return (
    <p className="flex items-start gap-2 text-sm">
      {/* A request for the agent: its sparkle, in its colour. */}
      <Sparkles size={18} className={cn('mt-0.5 flex-none', KIND_TINTS.agent.mark)} aria-hidden />
      {concept ? (
        <span>
          {lead}{' '}
          <Link to={`/mapa/${concept.track}?conceito=${encodeURIComponent(concept.id)}`} className="font-bold">
            {concept.title}
          </Link>
          .
        </span>
      ) : (
        <span>
          Veja na <Link to="/mapa" className="font-bold">sua trilha</Link> o que vem a seguir.
        </span>
      )}
    </p>
  );
}
