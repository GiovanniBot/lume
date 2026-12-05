import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Notice } from '../../components/Status';
import { TextField } from '../../components/TextField';
import type { CloudDataStore } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useSubmit } from '../../lib/useSubmit';
import { AuthLayout } from './AuthLayout';
import styles from './AuthLayout.module.css';

export function ResetPassword() {
  const store = useStore() as CloudDataStore;
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useSubmit();

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await store.auth.sendPasswordReset(email.trim());
      setSent(true);
    });
  }

  return (
    <AuthLayout
      title="Esqueceu a senha?"
      subtitle="Acontece. Diga seu e-mail e mandamos um link para você criar uma senha nova."
      footer={<Link to="/entrar">Voltar para entrar</Link>}
    >
      <Card>
        {sent ? (
          <Notice tone="success">Se houver uma conta com esse e-mail, o link chega em instantes.</Notice>
        ) : (
          <form className={styles.form} onSubmit={submit}>
            <TextField label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            {error && <Notice tone="error">{error}</Notice>}
            <Button type="submit" block loading={busy}>
              Enviar link
            </Button>
          </form>
        )}
      </Card>
    </AuthLayout>
  );
}
