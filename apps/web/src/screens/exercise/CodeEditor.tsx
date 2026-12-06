import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/** The same colours as the review's code block (index.css), so code looks the same everywhere in Lume. */
const highlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword, tags.operatorKeyword, tags.definitionKeyword, tags.bool, tags.null], color: '#f0a868' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: '#a8d58a' },
  { tag: [tags.number], color: '#c9a8ff' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#8f8780', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#ffd08a' },
  { tag: tags.invalid, color: '#eb5757' },
]);

const MONO = "'JetBrains Mono', ui-monospace, monospace";

const lumeTheme = EditorView.theme(
  {
    '&': {
      color: 'var(--foreground)',
      backgroundColor: 'var(--background)',
      fontSize: '0.875rem',
      height: '100%',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: MONO, lineHeight: '1.6', overflow: 'auto' },
    '.cm-content': { padding: '12px 0', caretColor: 'var(--primary)' },
    '.cm-line': { padding: '0 16px 0 8px' },
    '.cm-gutters': { backgroundColor: 'var(--background)', color: 'var(--placeholder)', border: 'none', paddingLeft: '8px' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--muted-foreground)' },
    '.cm-activeLine': { backgroundColor: 'rgb(255 255 255 / 0.03)' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--primary)', borderLeftWidth: '2px' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgb(255 179 71 / 0.22)',
    },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { backgroundColor: 'rgb(255 179 71 / 0.18)', outline: 'none' },
    '.cm-placeholder': { color: 'var(--placeholder)' },
    '.cm-tooltip': { backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' },
    '.cm-tooltip-autocomplete > ul': { fontFamily: MONO, maxHeight: '12rem' },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--accent)', color: 'var(--foreground)' },
  },
  { dark: true },
);

interface CodeEditorProps {
  /** The code when the editor mounts. Later changes come from the learner; remount (`key`) to replace it. */
  initialCode: string;
  onChange: (code: string) => void;
  /** Ctrl/Cmd+Enter. */
  onRun: () => void;
  label: string;
  className?: string;
}

/**
 * The exercise editor: CodeMirror 6 with JavaScript, line numbers, two-space indents and Lume's code colours.
 * Tab indents; Escape then Tab leaves the editor (CodeMirror's own rule), so the keyboard is never trapped.
 */
export function CodeEditor({ initialCode, onChange, onRun, label, className }: CodeEditorProps) {
  const parent = useRef<HTMLDivElement>(null);
  // The editor is built once; the latest callbacks are read through refs.
  const callbacks = useRef({ onChange, onRun });
  useEffect(() => {
    callbacks.current = { onChange, onRun };
  });

  useEffect(() => {
    if (!parent.current) return;
    const view = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: initialCode,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          autocompletion(),
          indentUnit.of('  '),
          EditorState.tabSize.of(2),
          javascript(),
          syntaxHighlighting(highlightStyle),
          lumeTheme,
          placeholder('// escreva seu código aqui'),
          EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
          keymap.of([
            {
              key: 'Mod-Enter',
              preventDefault: true,
              run: () => {
                callbacks.current.onRun();
                return true;
              },
            },
            ...closeBracketsKeymap,
            ...completionKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            indentWithTab,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) callbacks.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    return () => view.destroy();
    // initialCode only seeds the editor (see the prop's note).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label]);

  return <div ref={parent} className={cn('min-h-0 overflow-hidden', className)} />;
}
