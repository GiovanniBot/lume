import { TEXT_LIMITS } from '@lume/core';
import { parseLesson, type LessonBlock, type LessonInline } from './lessonMarkup';

/** Where a kept passage sits in a lesson: a block and a range of its text, plus the text itself (see `Note`). */
export interface NoteAnchor {
  block: number;
  startOffset: number;
  endOffset: number;
  quote: string;
}

/** A highlighted range of one block's text, for one note. */
export interface MarkRange {
  noteId: string;
  start: number;
  end: number;
}

/** A run of text with the note that highlights it (`null`: none). */
export interface MarkSegment {
  text: string;
  noteId: string | null;
}

/** The blocks a note can sit in: every block but a diagram (`data-diagram`), whose drawing is not text to keep. */
const BLOCK_SELECTOR = '[data-block]:not([data-diagram])';

/** The position (node, offset) as a character offset inside `container`'s text (its text nodes, in order). */
export function textOffset(container: Node, node: Node, offset: number): number {
  const range = container.ownerDocument!.createRange();
  range.selectNodeContents(container);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** Cuts a text to at most `max` characters (code points, like the database), never splitting one. */
function clampText(text: string, max: number): string {
  const points = Array.from(text);
  return points.length > max ? points.slice(0, max).join('') : text;
}

/**
 * The passage a selection covers inside a lesson body (`root`, whose blocks carry `data-block`): the first block it
 * touches, the range inside that block's text (to the end of the block when it goes on into the next ones) and the
 * whole selected text, blocks joined by line breaks. Surrounding spaces are left out. `null` when the selection is
 * collapsed, only whitespace, not entirely inside the body, or only inside a diagram (diagrams are skipped).
 */
export function anchorFromRange(root: Element, range: Range): NoteAnchor | null {
  if (range.collapsed || !root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const pieces: { element: Element; index: number; start: number; end: number; text: string }[] = [];
  for (const element of root.querySelectorAll(BLOCK_SELECTOR)) {
    if (!range.intersectsNode(element)) continue;
    const index = Number(element.getAttribute('data-block'));
    if (!Number.isInteger(index) || index < 0) continue;
    const full = element.textContent ?? '';
    const start = element.contains(range.startContainer) ? textOffset(element, range.startContainer, range.startOffset) : 0;
    const end = element.contains(range.endContainer) ? textOffset(element, range.endContainer, range.endOffset) : full.length;
    if (end > start && full.slice(start, end).trim()) pieces.push({ element, index, start, end, text: full.slice(start, end) });
  }
  const first = pieces[0];
  if (!first) return null;

  const full = first.element.textContent ?? '';
  let { start, end } = first;
  while (start < end && /\s/.test(full[start]!)) start++;
  if (pieces.length === 1) while (end > start && /\s/.test(full[end - 1]!)) end--;
  else end = full.length;
  const quote = clampText(pieces.map((piece) => piece.text.trim()).join('\n'), TEXT_LIMITS.noteQuote);
  return { block: first.index, startOffset: start, endOffset: end, quote };
}

/**
 * Whether a note still points at the same words in a block's text: `text.slice(start, end)` and the quote start
 * alike (the quote may go on into the next blocks, or have been cut at the limit). When the agent rewrote the lesson,
 * the note simply isn't highlighted there.
 */
export function anchorMatches(blockText: string, note: { startOffset: number; endOffset: number; quote: string }): boolean {
  if (note.startOffset < 0 || note.endOffset <= note.startOffset || note.endOffset > blockText.length) return false;
  const slice = blockText.slice(note.startOffset, note.endOffset).trim();
  if (!slice) return false;
  return note.quote.startsWith(slice) || slice.startsWith(note.quote);
}

/**
 * A block's text as the DOM holds it (`LessonBody` renders list items side by side, with nothing between them). A
 * diagram has none a note could point at.
 */
export function blockDomText(block: LessonBlock): string {
  const join = (parts: LessonInline[]) => parts.map((part) => part.text).join('');
  if (block.kind === 'code') return block.code;
  if (block.kind === 'diagram') return '';
  if (block.kind === 'list') return block.items.map(join).join('');
  return join(block.parts);
}

/** For a lesson body, the highlighted ranges of each block: the notes whose anchor still matches, oldest first. */
export function blockMarks(
  body: string,
  notes: readonly { id: string; block: number; startOffset: number; endOffset: number; quote: string; createdAt: string }[],
): Map<number, MarkRange[]> {
  const blocks = parseLesson(body);
  const marks = new Map<number, MarkRange[]>();
  const ordered = [...notes].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  for (const note of ordered) {
    const block = blocks[note.block];
    if (!block || !anchorMatches(blockDomText(block), note)) continue;
    const list = marks.get(note.block) ?? [];
    list.push({ noteId: note.id, start: note.startOffset, end: note.endOffset });
    marks.set(note.block, list);
  }
  return marks;
}

/**
 * Splits a run of text that starts at `offset` in its block by the highlighted ranges. Where ranges overlap, the
 * later one (the newer note) wins, so overlapping notes merge into one highlight instead of nesting.
 */
export function splitByMarks(text: string, offset: number, ranges: readonly MarkRange[]): MarkSegment[] {
  if (!text) return [];
  const end = offset + text.length;
  const inside = ranges.filter((range) => range.start < end && range.end > offset);
  if (inside.length === 0) return [{ text, noteId: null }];
  const cuts = new Set([offset, end]);
  for (const range of inside) {
    cuts.add(Math.max(offset, range.start));
    cuts.add(Math.min(end, range.end));
  }
  const points = [...cuts].sort((a, b) => a - b);
  const segments: MarkSegment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const from = points[i]!;
    const to = points[i + 1]!;
    const owner = inside.findLast((range) => range.start <= from && range.end >= to);
    const piece = text.slice(from - offset, to - offset);
    const last = segments.at(-1);
    if (last && last.noteId === (owner?.noteId ?? null)) last.text += piece;
    else segments.push({ text: piece, noteId: owner?.noteId ?? null });
  }
  return segments;
}
