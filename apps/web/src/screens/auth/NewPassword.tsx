import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loading, Notice } from '../../components/Status';
import { TextField } from '../../components/TextField';
import type { CloudDataStore } from '../../data/DataStore';
import { useSession, useStore } from '../../data/storeContext';
import { useSubmit } from '../../lib/useSubmit';
import { AuthLayout } from './AuthLayout';

const MIN_PASSWORD = 8;

/** Opened from the reset e-mail: Supabase signs the learner in, and here they pick the new password. */
export function NewPassword() {
  const store = useStore() as CloudDataStore;
  const session = useSession();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const { busy, error, run } = useSubmit();

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'signedOut') {
    return (
      <AuthLayout title="Esse link não vale mais" subtitle="Links de nova senha expiram depois de um tempo. Peça outro, é rapidinho.">
        <div className="flex justify-center text-sm">
          <Link to="/recuperar-senha">Pedir um novo link</Link>
        </div>
      </AuthLayout>
    );
  }

  const mismatch = confirmation.length > 0 && confirmation !== password;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mismatch) return;
    void run(async () => {
      await store.auth.updatePassword(password);
      navigate('/hoje', { replace: true });
    });
  }

  return (
    <AuthLayout title="Crie uma senha nova">
      <Card>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <TextField
            label="Senha nova"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            hint={`Pelo menos ${MIN_PASSWORD} caracteres.`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <TextField
            label="Repita a senha"
            type="password"
            autoComplete="new-password"
            required
            error={mismatch ? 'As senhas estão diferentes.' : null}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" className="w-full" loading={busy} disabled={mismatch}>
            Salvar senha
          </Button>
        </form>
      </Card>
    </AuthLayout>
  );
}
