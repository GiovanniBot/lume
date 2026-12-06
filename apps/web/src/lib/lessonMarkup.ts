import { diagramDescription } from '@lume/core';

/** A run of text inside a block: plain, `inline code` or **bold**. */
export type LessonInline = { kind: 'text'; text: string } | { kind: 'code'; text: string } | { kind: 'bold'; text: string };

/** A block of a lesson's body, in reading order. */
export type LessonBlock =
  | { kind: 'paragraph'; parts: LessonInline[] }
  | { kind: 'heading'; parts: LessonInline[] }
  | { kind: 'list'; items: LessonInline[][] }
  | { kind: 'code'; code: string; language: string | null }
  /** A ```mermaid block: drawn by `LessonDiagram`; `description` is its `accDescr` sentence (the caption). */
  | { kind: 'diagram'; source: string; description: string | null };

/** A fence opens or closes a code block: three backticks, then an optional language (```js). */
const FENCE = /^\s*```\s*([\w+-]*)\s*$/;
/** A subtitle line: `## Subtítulo` (one to four `#`, read the same way). */
const HEADING = /^\s{0,3}#{1,4}\s+(\S.*)$/;
/** A bullet: `- item` (or `* item`). */
const BULLET = /^\s{0,3}[-*]\s+(\S.*)$/;

/**
 * Reads the light markup an agent writes in a lesson: paragraphs split by blank lines, `## Subtítulo` lines,
 * fenced code blocks (```, optionally ```js; a ```mermaid block is a diagram), `- ` lists, `inline code` and
 * `**bold**`. Pure and forgiving: anything it does not know stays plain text in a paragraph, and nothing here ever
 * becomes HTML.
 */
export function parseLesson(body: string): LessonBlock[] {
  const blocks: LessonBlock[] = [];
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  let paragraph: string[] = [];
  let list: string[][] | null = null;

  const flushParagraph = () => {
    const text = paragraph.join('\n').trim();
    if (text) blocks.push({ kind: 'paragraph', parts: parseInline(text) });
    paragraph = [];
  };
  const flushList = () => {
    if (list && list.length > 0) blocks.push({ kind: 'list', items: list.map((item) => parseInline(item.join('\n').trim())) });
    list = null;
  };
  const flush = () => {
    flushParagraph();
    flushList();
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const fence = FENCE.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      index++;
      // A block never closed runs to the end of the text.
      while (index < lines.length && !FENCE.test(lines[index]!)) code.push(lines[index++]!);
      const language = fence[1] ? fence[1].toLowerCase() : null;
      const source = code.join('\n');
      if (language === 'mermaid') blocks.push({ kind: 'diagram', source, description: diagramDescription(source) });
      else blocks.push({ kind: 'code', code: source, language });
      continue;
    }
    if (line.trim() === '') {
      flush();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: 'heading', parts: parseInline(heading[1]!.replace(/\s+#+\s*$/, '').trim()) });
      continue;
    }
    const bullet = BULLET.exec(line);
    if (bullet) {
      flushParagraph();
      list ??= [];
      list.push([bullet[1]!]);
      continue;
    }
    // A line right under a bullet continues that item; anywhere else it belongs to the paragraph.
    const current: string[][] | null = list;
    if (current && current.length > 0) current[current.length - 1]!.push(line.trim());
    else paragraph.push(line);
  }
  flush();
  return blocks;
}

/** `inline code` first (nothing inside it is read), then **bold**; an unpaired marker stays as typed. */
export function parseInline(text: string): LessonInline[] {
  const parts: LessonInline[] = [];
  const pattern = /`([^`\n]+)`|\*\*(\S(?:[^*\n]*?\S)?)\*\*/g;
  let cursor = 0;
  const pushText = (value: string) => {
    if (!value) return;
    const last = parts.at(-1);
    if (last?.kind === 'text') last.text += value;
    else parts.push({ kind: 'text', text: value });
  };
  for (const match of text.matchAll(pattern)) {
    pushText(text.slice(cursor, match.index));
    if (match[1] !== undefined) parts.push({ kind: 'code', text: match[1] });
    else parts.push({ kind: 'bold', text: match[2]! });
    cursor = match.index + match[0].length;
  }
  pushText(text.slice(cursor));
  return parts;
}

/** The text of a block as the learner reads it, markers left out (for tests and, later, highlights and notes). */
export function blockText(block: LessonBlock): string {
  const join = (parts: LessonInline[]) => parts.map((part) => part.text).join('');
  if (block.kind === 'code') return block.code;
  if (block.kind === 'diagram') return block.description ?? '';
  if (block.kind === 'list') return block.items.map(join).join('\n');
  return join(block.parts);
}
