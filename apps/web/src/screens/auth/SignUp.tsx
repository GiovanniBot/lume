import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GoogleIcon } from '../../components/GoogleIcon';
import { Notice } from '../../components/Status';
import { TextField } from '../../components/TextField';
import type { CloudDataStore } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useSubmit } from '../../lib/useSubmit';
import { AuthLayout } from './AuthLayout';

const MIN_PASSWORD = 8;

export function SignUp() {
  // The route is wrapped in <CloudOnly>, so the store is always the Supabase one here.
  const store = useStore() as CloudDataStore;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, error, run } = useSubmit();
  const google = useSubmit();

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const { needsConfirmation } = await store.auth.signUp(email.trim(), password, name.trim());
      if (needsConfirmation) setSentTo(email.trim());
    });
  }

  if (sentTo) {
    return (
      <AuthLayout title="Confira seu e-mail" subtitle={`Enviamos um link para ${sentTo}. Abra a mensagem para ativar sua conta.`}>
        <div className="flex justify-center text-sm">
          <Link to="/entrar">Voltar para entrar</Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Criar sua conta"
      subtitle="Com uma conta, suas perguntas e seu progresso ficam salvos e o seu agente consegue criar perguntas para você."
      footer={
        <>
          Já tem conta? <Link to="/entrar">Entrar</Link>
        </>
      }
    >
      <Card>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <TextField label="Como quer ser chamado?" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField
            label="Senha"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            hint={`Pelo menos ${MIN_PASSWORD} caracteres.`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" className="w-full" loading={busy}>
            Criar conta
          </Button>
        </form>
        <div className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">ou</div>
        <Button variant="secondary" className="w-full" icon={<GoogleIcon />} loading={google.busy} onClick={() => google.run(() => store.auth.signInWithGoogle())}>
          Continuar com Google
        </Button>
        {google.error && <Notice tone="error">{google.error}</Notice>}
      </Card>
    </AuthLayout>
  );
}
