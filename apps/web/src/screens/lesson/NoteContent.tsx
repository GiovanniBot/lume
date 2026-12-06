import { TEXT_LIMITS, charLength, type Note } from '@lume/core';
import { ChevronRight, MessageSquarePlus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { NoteCommentField } from '../../components/NoteCommentField';
import { NoteQuote } from '../../components/NotePanel';
import { Notice } from '../../components/Status';
import { useSubmit } from '../../lib/useSubmit';

const fits = (comment: string) => charLength(comment.trim()) <= TEXT_LIMITS.noteComment;

/** "Salvar e comentar": the selected passage and the comment, "Salvar" / "Cancelar". */
export function NoteCompose({ quote, onSave, onCancel }: { quote: string; onSave: (comment: string) => Promise<void>; onCancel: () => void }) {
  const [comment, setComment] = useState('');
  const { busy, error, run } = useSubmit();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (fits(comment)) void run(() => onSave(comment));
      }}
    >
      <NoteQuote text={quote} clamp />
      <NoteCommentField value={comment} onChange={setComment} disabled={busy} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="flex-1" loading={busy} disabled={!fits(comment)}>
          Salvar
        </Button>
        <Button variant="secondary" size="sm" className="flex-1" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

interface NoteDetailsProps {
  note: Note;
  /** Where "Ver todas as anotações" goes. */
  allHref: string;
  onSaveComment: (comment: string | null) => Promise<void>;
  onRemove: () => Promise<void>;
}

/**
 * A highlighted passage, opened: its comment (or "Sem comentário"), then "Editar comentário" / "Adicionar
 * comentário", "Remover anotação" (asks again in place) and "Ver todas as anotações".
 */
export function NoteDetails({ note, allHref, onSaveComment, onRemove }: NoteDetailsProps) {
  const [mode, setMode] = useState<'view' | 'edit' | 'remove'>('view');
  const [draft, setDraft] = useState(note.comment ?? '');
  const saving = useSubmit();
  const removing = useSubmit();

  if (mode === 'edit') {
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!fits(draft)) return;
          void saving.run(async () => {
            await onSaveComment(draft.trim() ? draft : null);
            setMode('view');
          });
        }}
      >
        <NoteQuote text={note.quote} clamp />
        <NoteCommentField value={draft} onChange={setDraft} disabled={saving.busy} />
        {saving.error && <Notice tone="error">{saving.error}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="flex-1" loading={saving.busy} disabled={!fits(draft)}>
            Salvar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="flex-1"
            disabled={saving.busy}
            onClick={() => {
              setDraft(note.comment ?? '');
              setMode('view');
            }}
          >
            Cancelar
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <NoteQuote text={note.quote} clamp />
      {note.comment ? <p className="text-[0.9375rem] leading-6 whitespace-pre-line">{note.comment}</p> : <p className="text-sm text-muted-foreground">Sem comentário</p>}
      {mode === 'remove' ? (
        <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 p-3" role="group" aria-label="Remover anotação">
          <p className="text-sm font-semibold">Remover esta anotação? O trecho deixa de ficar marcado.</p>
          {removing.error && <Notice tone="error">{removing.error}</Notice>}
          <div className="flex gap-2">
            <Button variant="destructive" size="sm" className="flex-1" loading={removing.busy} onClick={() => void removing.run(onRemove)}>
              Remover
            </Button>
            <Button variant="secondary" size="sm" className="flex-1" disabled={removing.busy} onClick={() => setMode('view')} autoFocus>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            icon={note.comment ? <Pencil size={18} aria-hidden /> : <MessageSquarePlus size={18} aria-hidden />}
            onClick={() => setMode('edit')}
          >
            {note.comment ? 'Editar comentário' : 'Adicionar comentário'}
          </Button>
          <Button variant="ghost" size="sm" className="justify-start text-destructive hover:not-disabled:bg-destructive/10" icon={<Trash2 size={18} aria-hidden />} onClick={() => setMode('remove')}>
            Remover anotação
          </Button>
          <Link to={allHref} className="inline-flex min-h-11 items-center gap-1 px-3 text-sm font-bold no-underline hover:underline">
            Ver todas as anotações
            <ChevronRight size={16} aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}
