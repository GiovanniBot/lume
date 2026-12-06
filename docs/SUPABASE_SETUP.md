# Como ligar o Lume ao Supabase

Este guia é para quando você quiser sair do modo local e ter contas, sincronização entre aparelhos e o
agente salvando perguntas direto na sua revisão. Leva uns 30 minutos. Não precisa saber Postgres: é
copiar, colar e clicar.

Você vai precisar de:

- uma conta no [Supabase](https://supabase.com) (dá para entrar com o GitHub);
- uma conta Google, só se quiser o botão "Entrar com Google";
- o projeto do Lume no seu computador, com `npm install` já rodado.

> **Sem projeto hospedado?** Dá para rodar o Supabase no seu computador (precisa do Docker): veja
> "Full experience on your own computer" no [`README.md`](../README.md#full-experience-on-your-own-computer).
> Este guia é para o projeto hospedado.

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
4. Repita, **na ordem do nome**, com todos os outros arquivos da pasta:
   `…02_limits.sql`, `…03_access.sql`, `…04_agent_rpc.sql`, `…05_signup.sql`, `…06_seed_concepts.sql` e os
   seguintes (`20261206…`, `20261207…`). Use uma query nova (ou apague a anterior) para cada um.
5. Confira: em **Table Editor** devem aparecer as tabelas `profiles`, `concepts`, `questions`, `mastery`,
   `answers`, `journal`, `study_days` e `agent_tokens`. A tabela `concepts` já vem com o catálogo inteiro (mais de mil conceitos).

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

O app usa `/hoje` depois de entrar, `/nova-senha` no link de recuperar senha e `/oauth/consentir` quando um
agente pede acesso; o `/**` cobre todos.

## 7. Publicar o servidor MCP (o endereço que o ChatGPT e o Claude usam)

O ChatGPT e o Claude só conversam com servidores MCP **remotos**: um endereço público, com login por OAuth.
No Lume esse servidor é a Edge Function `mcp`, e o login é o próprio Supabase fazendo papel de servidor
OAuth 2.1. O endereço fica assim:

```
https://abcdefghijkl.supabase.co/functions/v1/mcp
```

### 7.1 Chaves de assinatura assimétricas (JWT signing keys)

O servidor confere cada token com as chaves públicas do projeto (JWKS). Isso só funciona com chaves
assimétricas.

1. Abra **Project Settings → JWT Keys** (em alguns painéis, **Authentication → Signing Keys**).
2. Se o projeto ainda usa o *Legacy JWT secret*, clique em **Migrate JWT secret** e depois em **Rotate keys**
   para passar a assinar com a chave nova (ECC ou RSA). Sessões abertas continuam valendo até expirar.

### 7.2 Ligar o servidor OAuth do Supabase

1. Abra **Authentication → OAuth Server** e ligue **Enable the Supabase OAuth Server**.
2. **Site URL** é a do passo 6. Em **Authorization Path**, coloque `/oauth/consentir`: é a tela do Lume
   onde a pessoa vê quem pediu acesso e toca em **Permitir** ou **Recusar**.
3. Salve.

O arquivo `supabase/config.toml` traz a mesma configuração para quem usa a linha de comando
(`[auth.oauth_server]`).

### 7.3 Registro dinâmico de clientes (uma decisão sua)

Para o ChatGPT e o Claude se cadastrarem sozinhos como clientes do Lume, o Supabase precisa aceitar
**registro dinâmico de clientes** (*Allow Dynamic OAuth Apps* na mesma tela). Sem isso, eles não conseguem
conectar pelo endereço.

- **O risco:** com o registro dinâmico ligado, qualquer pessoa pode registrar um "app" no seu projeto.
  Registrar não dá acesso a nada: cada pessoa ainda precisa entrar na própria conta e tocar em **Permitir**
  na tela de consentimento, e o app só age como aquela pessoa, dentro dos limites do banco.
- **O cuidado:** de vez em quando, confira a lista em **Authentication → OAuth Apps** e apague o que não
  reconhecer.
- **Hoje está desligado** (`allow_dynamic_registration = false` no `config.toml`) até você decidir. Enquanto
  estiver desligado, dá para cadastrar um cliente à mão em **Authentication → OAuth Apps**, ou usar o
  caminho de chave do agente (abaixo).

### 7.4 Publicar a função

1. Instale a CLI do Supabase: `npm i -g supabase` (ou `scoop install supabase`, ou
   `winget install Supabase.CLI`, no Windows).
2. Na raiz do projeto:

   ```sh
   supabase login
   supabase link --project-ref SEU_REF
   supabase functions deploy mcp --no-verify-jwt
   ```

   O `--no-verify-jwt` (também em `[functions.mcp]` no `config.toml`) é necessário: a própria função confere
   os tokens, e a descoberta do OAuth e o primeiro "401, faça login" precisam chegar até ela sem token.
3. Não há segredos para cadastrar: o Supabase já entrega `SUPABASE_URL` e `SUPABASE_ANON_KEY` para a função.
   Opcionais, em **Edge Functions → Secrets**: `MCP_RESOURCE_URL` (se o endereço público for outro, por
   exemplo um domínio próprio) e `MCP_AUTH_ISSUER` (se o emissor do OAuth não for `…/auth/v1`).

O código da função é gerado a partir de `packages/mcp`: depois de mudar algo em `packages/mcp/src`, rode
`npm run build:edge -w @lume/mcp` antes de publicar (um teste avisa quando o arquivo gerado está velho).

### 7.5 Conferir

- Abra `https://SEU_REF.supabase.co/functions/v1/mcp/.well-known/oauth-protected-resource` no navegador:
  deve aparecer um JSON com `"resource_name": "Lume"`.
- Em **Configurações › Seu agente**, o endereço aparece no topo, com o passo a passo para cada agente.

### Agentes sem OAuth: chave do agente

Agentes que aceitam MCP remoto mas não fazem OAuth usam o mesmo endereço com uma **chave do agente**
(criada em **Configurações › Seu agente → "Seu agente não aceita entrar com conta?"**) no cabeçalho `Authorization: Bearer lume_…`. A chave vale só para o
agente, aparece uma vez e pode ser revogada a qualquer momento.

## 8. Testar

1. `npm run dev` e abra `http://localhost:5180`.
2. Crie uma conta com e-mail, confirme pelo e-mail e entre. Teste também o Google, se ativou.
3. Em **Configurações › Seu agente** (ou no passo "Conecte o seu agente", logo depois de escolher a trilha), copie o endereço do Lume e siga os passos do seu agente (ChatGPT, Claude ou Claude
   Code). Ao conectar, ele abre a tela de consentimento do Lume: entre e toque em **Permitir**.
4. Peça ao agente: "me ensina closures do jeito que eu aprendo".
5. Quando ele criar perguntas, elas aparecem em **Hoje** na hora.

Para usar o servidor no seu computador em vez do endereço, abra **Configurações › Seu agente**, crie uma chave
em "Seu agente não aceita entrar com conta?", rode `npm run build -w @lume/mcp` (uma vez) e cole o comando no terminal.

## Se algo der errado

- **"Não deu certo agora" ao entrar:** confira as duas variáveis do passo 3 e reinicie o `npm run dev`.
- **Google volta para uma página de erro:** o Callback URL no Google tem que ser exatamente o do
  Supabase, e o endereço do app tem que estar nas Redirect URLs do passo 6.
- **O agente diz que a chave não foi aceita:** ela foi revogada ou copiada pela metade. Crie outra em
  **Configurações › Seu agente** e atualize a configuração.
- **O ChatGPT ou o Claude não conseguem conectar pelo endereço:** confira o passo 7 inteiro, em especial o
  registro dinâmico de clientes (7.3) e se a função foi publicada com `--no-verify-jwt`.
- **"Esse pedido expirou ou já foi usado":** o pedido de acesso vale por pouco tempo. Volte ao agente e
  conecte de novo.
- **Projeto pausado:** no plano gratuito, projetos sem uso por uma semana são pausados. Abra o painel e
  clique em **Restore project**; os dados continuam lá.
