// @vitest-environment jsdom
import { TEXT_LIMITS } from '@lume/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { anchorFromRange, anchorMatches, blockDomText, blockMarks, splitByMarks } from './lessonSelection';
import { parseLesson } from './lessonMarkup';

/** A body shaped like `LessonBody`'s output: blocks with `data-block`, inline code and bold inside them. */
function mount(html: string): HTMLElement {
  document.body.innerHTML = `<p id="outside">fora</p><div id="body">${html}</div>`;
  return document.getElementById('body')!;
}

/** The `nth` text node under `element` (in order). */
function textNode(element: Node, nth = 0): Text {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  for (let i = 0; i < nth; i++) node = walker.nextNode();
  return node as Text;
}

function range(startNode: Node, startOffset: number, endNode: Node, endOffset: number): Range {
  const r = document.createRange();
  r.setStart(startNode, startOffset);
  r.setEnd(endNode, endOffset);
  return r;
}

let root: HTMLElement;

beforeEach(() => {
  root = mount(
    '<p data-block="0">Uma <code>closure</code> lembra <strong>as variáveis</strong> de onde nasceu.</p>' +
      '<h2 data-block="1">Para que serve</h2>' +
      '<ul data-block="2"><li>contadores</li><li>memória</li></ul>',
  );
});

describe('anchorFromRange', () => {
  it('measures offsets across inline code and bold inside one block', () => {
    const block = root.querySelector('[data-block="0"]')!;
    // From "closure" (inside <code>) to "as" (inside <strong>).
    const anchor = anchorFromRange(root, range(textNode(block, 1), 0, textNode(block, 3), 2));
    expect(anchor).toEqual({ block: 0, startOffset: 4, endOffset: 21, quote: 'closure lembra as' });
    expect(block.textContent!.slice(4, 21)).toBe('closure lembra as');
  });

  it('leaves surrounding spaces out', () => {
    const block = root.querySelector('[data-block="0"]')!;
    const anchor = anchorFromRange(root, range(textNode(block, 2), 0, textNode(block, 2), 8));
    expect(anchor).toEqual({ block: 0, startOffset: 12, endOffset: 18, quote: 'lembra' });
  });

  it('anchors a passage across blocks to the first one, to its end, keeping all the text', () => {
    const first = root.querySelector('[data-block="0"]')!;
    const list = root.querySelector('[data-block="2"]')!;
    const anchor = anchorFromRange(root, range(textNode(first, 4), 4, textNode(list, 0), 5));
    const text = first.textContent!;
    expect(anchor).toEqual({ block: 0, startOffset: text.indexOf('onde'), endOffset: text.length, quote: 'onde nasceu.\nPara que serve\nconta' });
  });

  it('starts at the next block when the selection begins on blank space at the end of one', () => {
    const heading = root.querySelector('[data-block="1"]')!;
    const anchor = anchorFromRange(root, range(root, 1, textNode(heading), 4));
    expect(anchor).toEqual({ block: 1, startOffset: 0, endOffset: 4, quote: 'Para' });
  });

  it('ignores collapsed, blank and outside selections', () => {
    const block = root.querySelector('[data-block="0"]')!;
    expect(anchorFromRange(root, range(textNode(block), 1, textNode(block), 1))).toBeNull();
    expect(anchorFromRange(root, range(textNode(block, 2), 0, textNode(block, 2), 1))).toBeNull();
    const outside = document.getElementById('outside')!;
    expect(anchorFromRange(root, range(textNode(outside), 0, textNode(block), 3))).toBeNull();
  });

  it(`cuts the quote at ${TEXT_LIMITS.noteQuote} characters`, () => {
    root = mount(`<p data-block="0">${'a'.repeat(1500)}</p>`);
    const block = root.querySelector('[data-block="0"]')!;
    const anchor = anchorFromRange(root, range(textNode(block), 0, textNode(block), 1500))!;
    expect(anchor.quote).toHaveLength(TEXT_LIMITS.noteQuote);
    expect(anchor.endOffset).toBe(1500);
    expect(anchorMatches(block.textContent!, anchor)).toBe(true);
  });
});

describe('anchorMatches', () => {
  it('matches the same words, also when the quote goes on into the next blocks', () => {
    expect(anchorMatches('Uma closure lembra', { startOffset: 4, endOffset: 11, quote: 'closure' })).toBe(true);
    expect(anchorMatches('Uma closure lembra', { startOffset: 4, endOffset: 18, quote: 'closure lembra\nmais texto' })).toBe(true);
  });

  it('does not match a rewritten text or a range past its end', () => {
    expect(anchorMatches('Uma função lembra', { startOffset: 4, endOffset: 11, quote: 'closure' })).toBe(false);
    expect(anchorMatches('Uma', { startOffset: 4, endOffset: 11, quote: 'closure' })).toBe(false);
    expect(anchorMatches('Uma closure', { startOffset: 4, endOffset: 4, quote: 'closure' })).toBe(false);
  });
});

describe('highlights', () => {
  const body = 'Uma `closure` lembra **as variáveis**.\n\n- contadores\n- memória';

  it('reads each block as the DOM holds it', () => {
    const blocks = parseLesson(body);
    expect(blocks.map(blockDomText)).toEqual(['Uma closure lembra as variáveis.', 'contadoresmemória']);
  });

  it('keeps only notes that still match, oldest first', () => {
    const marks = blockMarks(body, [
      { id: 'b', block: 0, startOffset: 4, endOffset: 11, quote: 'closure', createdAt: '2026-12-02' },
      { id: 'a', block: 1, startOffset: 0, endOffset: 10, quote: 'contadores', createdAt: '2026-12-01' },
      { id: 'old', block: 0, startOffset: 0, endOffset: 3, quote: 'Outra', createdAt: '2026-12-03' },
      { id: 'gone', block: 7, startOffset: 0, endOffset: 3, quote: 'Uma', createdAt: '2026-12-03' },
    ]);
    expect(Object.fromEntries(marks)).toEqual({
      0: [{ noteId: 'b', start: 4, end: 11 }],
      1: [{ noteId: 'a', start: 0, end: 10 }],
    });
  });

  it('splits a run by the marks; where they overlap, the newer one wins', () => {
    const ranges = [
      { noteId: 'old', start: 2, end: 8 },
      { noteId: 'new', start: 6, end: 12 },
    ];
    // The run "closure lembra" starts at 4 in its block.
    expect(splitByMarks('closure lembra', 4, ranges)).toEqual([
      { text: 'cl', noteId: 'old' },
      { text: 'osure ', noteId: 'new' },
      { text: 'lembra', noteId: null },
    ]);
    expect(splitByMarks('fora', 40, ranges)).toEqual([{ text: 'fora', noteId: null }]);
    expect(splitByMarks('', 0, ranges)).toEqual([]);
  });
});
