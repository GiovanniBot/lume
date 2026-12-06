import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { StableLabel } from './StableLabel';

interface CopyButtonProps {
  text: string;
  label?: string;
  variant?: 'default' | 'secondary';
  block?: boolean;
}

/** Copies `text` and says so for two seconds, keeping its width ("Copiado" takes the label's room). */
export function CopyButton({ text, label = 'Copiar', variant = 'secondary', block }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = window.setTimeout(() => setState('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
  }

  return (
    <Button
      variant={variant}
      className={block ? 'w-full' : undefined}
      icon={state === 'copied' ? <Check size={18} /> : <Copy size={18} />}
      onClick={() => void copy()}
    >
      <span aria-live="polite">
        {state === 'failed' ? 'Selecione e copie' : <StableLabel labels={[label, 'Copiado']} current={state === 'copied' ? 'Copiado' : label} />}
      </span>
    </Button>
  );
}
