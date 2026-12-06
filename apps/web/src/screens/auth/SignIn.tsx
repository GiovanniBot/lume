import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GoogleIcon } from '../../components/GoogleIcon';
import { Notice } from '../../components/Status';
import { TextField } from '../../components/TextField';
import type { CloudDataStore, LocalDataStore } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { afterSignIn } from '../../app/returnTo';
import { useSubmit } from '../../lib/useSubmit';
import { AuthLayout } from './AuthLayout';

const SUBTITLE = 'Revise programação alguns minutos por dia, com perguntas feitas para você pelo seu próprio agente de IA.';

export function SignIn() {
  const store = useStore();
  return store.mode === 'local' ? <LocalEntry store={store} /> : <CloudSignIn store={store} />;
}

/** Local mode has no accounts: one tap and the learner is in. */
function LocalEntry({ store }: { store: LocalDataStore }) {
  const { busy, error, run } = useSubmit();
  return (
    <AuthLayout
      title="Uma luz pequena para estudar todo dia"
      subtitle={SUBTITLE}
      footer="Modo local: este Lume ainda não está ligado a um servidor, então não há contas."
    >
      <Card tone="highlight">
        <Button className="w-full" loading={busy} onClick={() => run(() => store.startLocalSession())}>
          Experimentar sem conta
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Seus dados ficam só neste aparelho. Você pode exportar tudo quando quiser.
        </p>
        {error && <Notice tone="error">{error}</Notice>}
      </Card>
    </AuthLayout>
  );
}

function CloudSignIn({ store }: { store: CloudDataStore }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useSubmit();
  const google = useSubmit();
  // Google leaves the app, so the router state is lost: send it back to where the visitor was heading.
  const returnTo = afterSignIn(useLocation().state);

  function submit(event: FormEvent) {
    event.preventDefault();
    // On success the session listener redirects to the app.
    void run(() => store.auth.signIn(email.trim(), password));
  }

  return (
    <AuthLayout
      title="Que bom te ver"
      subtitle={SUBTITLE}
      footer={
        <>
          Ainda não tem conta? <Link to="/criar-conta">Criar conta</Link>
          <span className="mt-3 block text-xs">
            <a href="/privacidade/">Privacidade</a> · <a href="/termos/">Termos de uso</a>
          </span>
        </>
      }
    >
      <Card>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <TextField label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField
            label="Senha"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" className="w-full" loading={busy}>
            Entrar
          </Button>
          <div className="flex justify-center text-sm">
            <Link to="/recuperar-senha">Esqueci minha senha</Link>
          </div>
        </form>
        <div className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">ou</div>
        <Button variant="secondary" className="w-full" icon={<GoogleIcon />} loading={google.busy} onClick={() => google.run(() => store.auth.signInWithGoogle(returnTo))}>
          Continuar com Google
        </Button>
        {google.error && <Notice tone="error">{google.error}</Notice>}
      </Card>
    </AuthLayout>
  );
}
