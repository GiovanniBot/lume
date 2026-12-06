# Como ligar o Lume ao Supabase

Este guia é para quando você quiser sair do modo local e ter contas, sincronização entre aparelhos e o
agente salvando perguntas direto na sua revisão. Leva uns 30 minutos. Não precisa saber Postgres: é
copiar, colar e clicar.

Você vai precisar de:

- uma conta no [Supabase](https://supabase.com) (dá para entrar com o GitHub);
- uma conta Google, só se quiser o botão "Entrar com Google";
- o projeto do Lume no seu computador, com `npm install` já rodado.

> **Duas chaves, cuidados diferentes.** A *anon key* (ou *publishable key*) é pública por natureza: vai no
> app e na configuração do agente, e quem protege os dados é o próprio banco. Já a *service_role key*
> (ou *secret key*) abre tudo: **nunca** copie ela para o Lume, para o `.env` nem para lugar nenhum.

## 1. Criar uma organização e um projeto só para o Lume

Uma organização separada mantém o Lume no plano gratuito sem misturar com outros projetos.

1. No painel do Supabase, clique no nome da organização no canto superior esquerdo e em
   **New organization**.
2. Nome: `Lume`. Tipo: **Personal**. Plano: **Free**. Clique em **Create organization**.
3. Dentro dela, clique em **New project**:
   - **Name:** `lume`
   - **Database password:** clique em **Generate a password** e guarde num gerenciador de senhas
     (o Lume não usa essa senha, mas você pode precisar dela um dia);
   - **Region:** `South America (São Paulo)`, a mais perto de quem está no Brasil.
4. Clique em **Create new project** e espere uns dois minutos até o painel ficar pronto.

## 2. Criar as tabelas (rodar as migrações)

As migrações são os arquivos `.sql` da pasta `supabase/migrations` do projeto. Elas criam tudo: tabelas,
regras de segurança, limites e as funções que o agente usa. A ordem importa.

1. No menu da esquerda, abra **SQL Editor**.
2. Clique em **New query**.
3. Abra no seu editor o primeiro arquivo, `supabase/migrations/20261205000001_schema.sql`, copie **todo** o
   conteúdo, cole no SQL Editor e clique em **Run**. Deve aparecer *Success. No rows returned*.
4. Repita, **na ordem do nome**, com os outros cinco arquivos:
   `…02_limits.sql`, `…03_access.sql`, `…04_agent_rpc.sql`, `…05_signup.sql`, `…06_seed_concepts.sql`.
   Use uma query nova (ou apague a anterior) para cada um.
5. Confira: em **Table Editor** devem aparecer as tabelas `profiles`, `concepts`, `questions`, `mastery`,
   `answers`, `journal`, `study_days` e `agent_tokens`. A tabela `concepts` já vem com 76 conceitos.

Se algum arquivo der erro, não rode os seguintes: leia a mensagem, confira se colou o arquivo inteiro e
se os anteriores rodaram. Num projeto novo dá para começar de novo em **Project Settings → General →
Delete project** e criar outro.

> Quem já usa a linha de comando pode trocar os passos acima por
> `npx supabase login`, `npx supabase link --project-ref SEU_REF` e `npx supabase db push`, na raiz do projeto.

## 3. Ligar o app ao projeto (as duas variáveis)

1. No Supabase, abra **Project Settings → API** (em projetos novos, **Project Settings → Data API**
   para a URL e **API Keys** para a chave).
2. Copie:
   - **Project URL**, algo como `https://abcdefghijkl.supabase.co`;
   - a **anon public key** (começa com `eyJ…`) ou, em projetos novos, a **publishable key** (começa com
     `sb_publishable_…`). Qualquer uma das duas serve.
3. No projeto do Lume, copie `apps/web/.env.example` para `apps/web/.env.local` e preencha:

   ```sh
   VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
   VITE_SUPABASE_ANON_KEY=cole-a-chave-aqui
   ```

4. Rode `npm run dev` de novo. A tela de entrada agora pede e-mail e senha: o app está no modo nuvem.

Quando publicar o app (Vercel, Netlify, Cloudflare Pages…), cadastre as mesmas duas variáveis nas
configurações do site de hospedagem.

## 4. Ativar o login por e-mail

1. Abra **Authentication → Sign In / Providers** (em alguns painéis, **Authentication → Providers**).
2. Em **Email**, deixe **Enable Email provider** ligado e **Confirm email** ligado: quem cria conta
   recebe um e-mail para confirmar.
3. Salve.

O plano gratuito manda poucos e-mails por hora. Para uso pessoal basta; se um dia precisar de mais,
configure um serviço de e-mail em **Authentication → Emails → SMTP Settings**.

## 5. Ativar "Entrar com Google" (opcional)

São duas metades: criar a credencial no Google e colar no Supabase.

**No Supabase, primeiro:** abra **Authentication → Sign In / Providers → Google** e copie o
**Callback URL (for OAuth)**. É algo como `https://abcdefghijkl.supabase.co/auth/v1/callback`.

**No Google Cloud:**

1. Entre em [console.cloud.google.com](https://console.cloud.google.com), clique no seletor de projetos
   no topo e em **New project**. Nome: `Lume`. Crie e selecione esse projeto.
2. Vá em **APIs & Services → OAuth consent screen** (ou **Google Auth Platform → Branding**):
   - tipo de usuário **External**;
   - nome do app `Lume`, seu e-mail como suporte e como contato do desenvolvedor;
   - salve. Enquanto o app estiver em teste, adicione em **Audience → Test users** os e-mails que
     vão usar o login (o seu, por exemplo).
3. Vá em **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - **Application type:** Web application;
   - **Name:** `Lume web`;
   - **Authorized JavaScript origins:** `http://localhost:5180` e, quando tiver, o endereço do app
     publicado (por exemplo `https://lume.seudominio.com`);
   - **Authorized redirect URIs:** cole o Callback URL que você copiou do Supabase.
4. Clique em **Create** e copie o **Client ID** e o **Client secret**.

**De volta ao Supabase:** em **Authentication → Sign In / Providers → Google**, ligue **Enable Sign in
with Google**, cole o Client ID e o Client secret e salve.

## 6. Dizer ao Supabase para onde voltar (URLs)

Depois do login com Google, da confirmação de e-mail ou do link de nova senha, o Supabase manda a pessoa
de volta para o app. Ele só aceita endereços cadastrados.

1. Abra **Authentication → URL Configuration**.
2. **Site URL:** o endereço principal do app. Enquanto só roda no seu computador, use
   `http://localhost:5180`; depois de publicar, troque pelo endereço publicado.
3. **Redirect URLs**, clique em **Add URL** para cada um:
   - `http://localhost:5180/**`
   - o endereço publicado com `/**` no fim, por exemplo `https://lume.seudominio.com/**`
4. Salve.

O app usa `/hoje` depois de entrar e `/nova-senha` no link de recuperar senha; o `/**` cobre os dois.

## 7. Testar

1. `npm run dev` e abra `http://localhost:5180`.
2. Crie uma conta com e-mail, confirme pelo e-mail e entre. Teste também o Google, se ativou.
3. Em **Agente**, crie uma chave do agente, informe a pasta do Lume e copie a configuração: ela já vem
   com a URL, a chave pública e a chave do agente preenchidas.
4. Rode `npm run build -w @lume/mcp` (uma vez), cole o comando no terminal e peça ao Claude:
   "me ensina closures do jeito que eu aprendo".
5. Quando ele criar perguntas, elas aparecem em **Hoje** na hora.

## Se algo der errado

- **"Não deu certo agora" ao entrar:** confira as duas variáveis do passo 3 e reinicie o `npm run dev`.
- **Google volta para uma página de erro:** o Callback URL no Google tem que ser exatamente o do
  Supabase, e o endereço do app tem que estar nas Redirect URLs do passo 6.
- **O agente diz que a chave não foi aceita:** ela foi revogada ou copiada pela metade. Crie outra em
  **Agente** e atualize a configuração.
- **Projeto pausado:** no plano gratuito, projetos sem uso por uma semana são pausados. Abra o painel e
  clique em **Restore project**; os dados continuam lá.
