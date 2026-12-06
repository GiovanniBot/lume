import { useCallback, useId, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Notice } from '../../components/Status';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { readReminder } from '../../reminder/deviceReminder';
import { disableReminder, enableReminder, reminderPermission, type ReminderPermission } from '../../reminder/notifications';
import { useSubmit } from '../../lib/useSubmit';

interface ReminderToggleProps {
  /** The time in the form, `''` when none. */
  reminderTime: string;
  /** Saves the time before turning the reminder on, so the device copies the right one. */
  saveTime: () => Promise<void>;
}

/** "Avisar neste aparelho": a per-device switch, honest about what it can do without a push server. */
export function ReminderToggle({ reminderTime, saveTime }: ReminderToggleProps) {
  const store = useStore();
  const switchId = useId();
  const saved = useLoad(useCallback(() => readReminder(), []));
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<ReminderPermission>(reminderPermission);
  const { busy, error, run } = useSubmit();

  const on = enabled ?? (saved.status === 'ready' && saved.data.enabled && permission === 'granted');
  const blocked = permission === 'denied' || permission === 'unsupported';

  function toggle() {
    void run(async () => {
      if (on) {
        await disableReminder();
        setEnabled(false);
        return;
      }
      await saveTime();
      const result = await enableReminder(store);
      setPermission(result);
      setEnabled(result === 'granted');
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {/* The whole row is the label, so tapping the text toggles the switch too. */}
      <label htmlFor={switchId} className="flex min-h-12 cursor-pointer items-center justify-between gap-3 has-disabled:cursor-default">
        <span className="text-sm font-bold">Avisar neste aparelho</span>
        <Switch id={switchId} checked={on} disabled={busy || blocked || (!on && !reminderTime)} onCheckedChange={toggle} />
      </label>
      <p className="text-sm text-muted-foreground">{hintText(permission, on, reminderTime)}</p>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

function hintText(permission: ReminderPermission, on: boolean, reminderTime: string): string {
  if (permission === 'unsupported') return 'Este navegador não mostra avisos. No celular, instale o Lume para receber.';
  if (permission === 'denied') return 'Os avisos do Lume estão bloqueados neste navegador. Para ligar, libere nas configurações do site.';
  if (!on && !reminderTime) return 'Escolha um horário acima para ligar o aviso.';
  return (
    'Por enquanto, o aviso aparece quando o Lume está aberto (ou é aberto) depois desse horário, num dia com revisão ' +
    'pendente. No Android, com o Lume instalado, às vezes ele chega com o app fechado. Lembretes na hora exata chegam ' +
    'numa próxima versão.'
  );
}
