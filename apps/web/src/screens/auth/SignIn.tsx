import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { GoogleIcon } from '../../components/GoogleIcon';
import { Notice } from '../../components/Status';
import { TextField } from '../../components/TextField';
import type { CloudDataStore, LocalDataStore } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useSubmit } from '../../lib/useSubmit';
import { AuthLayout } from './AuthLayout';
import styles from './AuthLayout.module.css';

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
      <Card tone="glow">
        <Button block loading={busy} onClick={() => run(() => store.startLocalSession())}>
          Experimentar sem conta
        </Button>
        <p className={styles.note}>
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
        </>
      }
    >
      <Card>
        <form className={styles.form} onSubmit={submit}>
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
          <Button type="submit" block loading={busy}>
            Entrar
          </Button>
          <div className={styles.links}>
            <Link to="/recuperar-senha">Esqueci minha senha</Link>
          </div>
        </form>
        <div className={styles.divider}>ou</div>
        <Button variant="secondary" block icon={<GoogleIcon />} loading={google.busy} onClick={() => google.run(() => store.auth.signInWithGoogle())}>
          Continuar com Google
        </Button>
        {google.error && <Notice tone="error">{google.error}</Notice>}
      </Card>
    </AuthLayout>
  );
}
