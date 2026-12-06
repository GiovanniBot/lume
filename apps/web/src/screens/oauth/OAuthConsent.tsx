import { Check, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loading, Notice } from '../../components/Status';
import { UserFacingError, type CloudDataStore, type OAuthRequest } from '../../data/DataStore';
import { useSession, useStore } from '../../data/storeContext';
import { useSubmit } from '../../lib/useSubmit';
import { AuthLayout } from '../auth/AuthLayout';
import { CONSENT_CAN, CONSENT_CANNOT, CONSENT_EXPIRED, authorizationIdFrom, clientLabel, redirectHost } from './consent';

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; request: OAuthRequest };

/** Leaves the app for the OAuth client (a full page load, not a route change). */
function leaveTo(url: string) {
  window.location.assign(url);
}

/**
 * `/oauth/consentir`: an app (ChatGPT, Claude, …) asks to act on the learner's Lume. Supabase's OAuth server
 * sends the learner here with `?authorization_id=…`; allowing or refusing sends them back to the app.
 */
export function OAuthConsent() {
  const store = useStore() as CloudDataStore;
  const { search } = useLocation();
  const authorizationId = authorizationIdFrom(search);
  const [state, setState] = useState<LoadState>(() =>
    authorizationId ? { status: 'loading' } : { status: 'error', message: CONSENT_EXPIRED },
  );

  useEffect(() => {
    if (!authorizationId) return;
    let active = true;
    store.oauth.getAuthorization(authorizationId).then(
      (result) => {
        if (!active) return;
        // Allowed before: go straight back to the app.
        if (result.kind === 'redirect') leaveTo(result.url);
        else setState({ status: 'ready', request: result.request });
      },
      (error: unknown) => {
        if (active) setState({ status: 'error', message: error instanceof UserFacingError ? error.message : CONSENT_EXPIRED });
      },
    );
    return () => {
      active = false;
    };
  }, [store, authorizationId]);

  if (state.status === 'loading') return <Loading label="Abrindo o pedido de acesso…" />;
  if (state.status === 'error') {
    return (
      <AuthLayout title="Não deu para continuar">
        <Card>
          <Notice tone="error">{state.message}</Notice>
        </Card>
      </AuthLayout>
    );
  }
  return <ConsentCard store={store} request={state.request} />;
}

function ConsentCard({ store, request }: { store: CloudDataStore; request: OAuthRequest }) {
  const session = useSession();
  const approve = useSubmit();
  const deny = useSubmit();
  // Between the answer and the page actually leaving, both buttons stay put.
  const [leaving, setLeaving] = useState<'approve' | 'deny' | null>(null);
  const host = redirectHost(request.redirectUri);
  const email = session.status === 'signedIn' ? session.user.email : null;
  const error = approve.error ?? deny.error;

  function decide(choice: 'approve' | 'deny') {
    const submit = choice === 'approve' ? approve : deny;
    void submit.run(async () => {
      const url = await (choice === 'approve' ? store.oauth.approve(request.authorizationId) : store.oauth.deny(request.authorizationId));
      setLeaving(choice);
      leaveTo(url);
    });
  }

  const busy = approve.busy || deny.busy || leaving !== null;

  return (
    <AuthLayout
      title={`${clientLabel(request.clientName)} quer acessar o seu Lume`}
      footer={email ? `Você está na conta ${email}.` : undefined}
    >
      <Card>
        <h2>Com o seu acesso, ele vai poder:</h2>
        <ul className="flex flex-col gap-3">
          {CONSENT_CAN.map((item) => (
            <li key={item} className="flex gap-3">
              <span className="grid size-6 flex-none place-items-center rounded-full bg-primary/15 text-primary" aria-hidden>
                <Check size={16} />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="flex gap-3 border-t border-border pt-3 text-muted-foreground">
          <ShieldCheck size={24} className="flex-none text-success" aria-hidden />
          <span>{CONSENT_CANNOT}</span>
        </p>
        {host && <p className="text-sm text-muted-foreground">Você volta para {host} depois.</p>}
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-col gap-3">
          <Button className="w-full" loading={approve.busy || leaving === 'approve'} disabled={busy} onClick={() => decide('approve')}>
            Permitir
          </Button>
          <Button
            variant="secondary"
            className="w-full"
            loading={deny.busy || leaving === 'deny'}
            disabled={busy}
            onClick={() => decide('deny')}
          >
            Recusar
          </Button>
        </div>
      </Card>
    </AuthLayout>
  );
}
