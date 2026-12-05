import { highlight } from '../lib/highlight';
import styles from './CodeBlock.module.css';

/** A code snippet in JetBrains Mono, lightly coloured, scrolling sideways instead of wrapping. */
export function CodeBlock({ code }: { code: string }) {
  return (
    <pre className={styles.block} tabIndex={0} aria-label="Código">
      <code>
        {highlight(code).map((token, index) =>
          token.kind === 'plain' ? token.text : (
            <span key={index} className={styles[token.kind]}>
              {token.text}
            </span>
          ),
        )}
      </code>
    </pre>
  );
}
