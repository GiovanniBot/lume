import { Monitor, Moon, Sun } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { setMascotMotion, useMascotMotionSetting } from '../../components/mascot/mascotMotion';
import { setAppearance, useAppearance, type Appearance } from '../../lib/appearance';
import { useMediaQuery } from '../../lib/useMediaQuery';

const APPEARANCES: { id: Appearance; label: string; icon: ReactNode }[] = [
  { id: 'system', label: 'Sistema', icon: <Monitor size={18} aria-hidden /> },
  { id: 'light', label: 'Claro', icon: <Sun size={18} aria-hidden /> },
  { id: 'dark', label: 'Escuro', icon: <Moon size={18} aria-hidden /> },
];

/** "Aparência" in Configurações: the theme and the mascot's animations, kept only on this device, applied at once. */
export function DeviceCard() {
  const appearance = useAppearance();
  return (
    <Card>
      <h2>Aparência</h2>
      <div className="flex flex-col gap-2" role="group" aria-labelledby="appearance-label">
        <span id="appearance-label" className="text-sm font-bold">
          Tema
        </span>
        <div className="grid grid-cols-3 gap-2">
          {APPEARANCES.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={appearance === id}
              onClick={() => setAppearance(id)}
              className={cn(
                'flex min-h-11 items-center justify-center gap-2 rounded-lg border px-2 py-2 text-sm font-bold transition-[border-color,background-color] duration-200 ease-lume',
                appearance === id
                  ? 'border-primary bg-accent text-foreground shadow-glow-select'
                  : 'border-input/50 bg-card text-muted-foreground hover:border-input hover:text-foreground',
              )}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {appearance === 'system' ? 'Segue o modo claro ou escuro do seu aparelho.' : 'Vale só para este aparelho.'}
        </p>
      </div>
      <MascotMotionToggle />
    </Card>
  );
}

/** "Animações do mascote": the global pause. Reduced motion on the device keeps them off. */
function MascotMotionToggle() {
  const switchId = useId();
  const on = useMascotMotionSetting();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={switchId} className="flex min-h-12 cursor-pointer items-center justify-between gap-3 has-disabled:cursor-default">
        <span className="text-sm font-bold">Animações do mascote</span>
        <Switch id={switchId} checked={on && !reduced} disabled={reduced} onCheckedChange={(checked) => setMascotMotion(checked)} />
      </label>
      <p className="text-sm text-muted-foreground">
        {reduced
          ? 'Desligadas: seu aparelho pede menos movimento.'
          : on
            ? 'O Lume reage às suas respostas. Desligue para ver o mascote sempre parado.'
            : 'O mascote fica parado em todas as telas.'}
      </p>
    </div>
  );
}
