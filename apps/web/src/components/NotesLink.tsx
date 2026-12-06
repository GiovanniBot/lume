import { NotebookPen } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { useNotesCount } from '../data/useNotesCount';

/** "Anotações" beside a screen's title: a quiet link to the passages kept from the bases, with their count. */
export function NotesLink() {
  const count = useNotesCount();
  return (
    <Button asChild variant="ghost" className="-mr-3 flex-none text-sm">
      <Link to="/anotacoes" className="no-underline" aria-label={count > 0 ? `Anotações: ${count}` : 'Anotações'}>
        <NotebookPen size={18} aria-hidden />
        Anotações
        {count > 0 && (
          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-extrabold tabular-nums" aria-hidden>
            {count}
          </span>
        )}
      </Link>
    </Button>
  );
}
