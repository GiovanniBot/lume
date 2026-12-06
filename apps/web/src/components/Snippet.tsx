import { CopyButton } from './CopyButton';
import styles from './Snippet.module.css';

/** Text to paste somewhere else: monospace, scrolls sideways, with a copy button. */
/** `wrap`: one long line (a command) breaks to fit instead of scrolling. */
export function Snippet({ text, label, wrap = false }: { text: string; label: string; wrap?: boolean }) {
  return (
    <div className={styles.snippet}>
      <pre className={styles.code} data-wrap={wrap || undefined} tabIndex={0} aria-label={label}>
        <code>{text}</code>
      </pre>
      <CopyButton text={text} />
    </div>
  );
}
