# Lume — curriculum map

Goal: teach. The map lays out everything worth learning to build real web software with JavaScript, from the
first variable to a working full-stack app, so each person can see where they are and what comes next.
Lume never ranks or labels the learner (no "junior", no scores against other people): colours show only what
*this* person has consolidated. The catalog is the same for everyone; the questions adapt to each learner.

## Structure

`track` (trilha) → `chapter` (capítulo, ordered) → `concept` (conceito, ordered).

- Every track has **its own map**. The Mapa tab opens on the list of tracks; a track opens its map.
- A concept is one idea that can be explained in a few minutes and tested with a few questions
  (e.g. "Optional chaining", not "Operators"). When in doubt, split.
- Titles and one-sentence summaries in Brazilian Portuguese; technical terms keep their English name
  (`closure`, `props`, `flexbox`). Ids are English kebab-case slugs, prefixed by the track id.
- `prerequisites` point to concepts that must come first (same or another track).
- Each concept has a `depth`, describing the concept, never the person: `foundation` (other ideas build on it),
  `essential` (used all the time in real code), `deep` (goes further: internals, edge cases, advanced patterns).
  The map shows it subtly; the agent uses it to choose what to teach next.
- **The learner chooses what to study.** On first use (after sign-up / "Experimentar sem conta") a short,
  skippable onboarding step asks "O que você quer estudar?" with the tracks as selectable cards (none
  preselected) and, above them, "Caminhos prontos": ready-made presets that replace the choice in one tap —
  "Começando do zero" (`web`, `css`, `js`) and "Full-stack" (`web`, `css`, `js`, `browser`, `ts`, `react`, `git`,
  `tools`, `backend`, `devops`, after the roadmap.sh Full Stack roadmap). The choice can be changed any time
  (Perfil → "O que estudar", and from the Mapa track list), with the same presets. Selected tracks come first in the
  Mapa and are what the agent focuses on; unselected tracks stay visible and explorable, never hidden or locked.
  Stored in `profiles.study_tracks text[]` (and in LocalStore), exposed to the agent in `ler_contexto`.
- Personal concepts (created by the learner's agent) belong to a track and appear in a last chapter
  "Seus conceitos" of that track.

## Tracks and chapters

Target sizes are minimums. References used to build the lists: javascript.info (table of contents),
learnjavascript.online, learntypescript.online, react-tutorial.app, react.dev/learn, the TypeScript Handbook,
the MDN Curriculum, roadmap.sh skills lists.

### 1. `web` — Fundamentos da web (≥ 40)
Como a internet funciona · Navegador e DevTools · HTML: estrutura do documento · HTML semântico ·
Texto, links e imagens · Listas e tabelas · Formulários em HTML · Acessibilidade · SEO e metadados ·
Desempenho básico · Segurança básica na web

### 2. `css` — CSS (≥ 50)
Como o CSS funciona (seletores, cascata, especificidade, herança) · Box model · Unidades e valores ·
Cores e tipografia · Display e posicionamento · Flexbox · Grid · Design responsivo · Variáveis e funções ·
Pseudo-classes e pseudo-elementos · Transições e animações · Organização e arquitetura de CSS ·
Tailwind e utilitários · Design systems (componentes, tokens, documentação, bibliotecas, Storybook)

### 3. `js` — JavaScript (≥ 120)
Primeiros passos · Variáveis e tipos · Operadores e comparações · Conversão de tipos · Strings · Números ·
Condicionais · Laços · Funções · Arrow functions · Escopo · Arrays · Métodos de array · Reduce · Objetos ·
Arrays de objetos · Desestruturação, spread e rest · Optional chaining e nullish coalescing ·
Valor e referência, imutabilidade · Closures · `this` · Classes · Protótipos e herança · Map e Set ·
Datas · JSON · Tratamento de erros · Callbacks · Promises · Async/await · Event loop · Módulos ·
Iteradores e geradores · Expressões regulares · Recursão · Programação funcional · Legado (`var`, hoisting) ·
JavaScript moderno (ECMAScript)

### 4. `browser` — JavaScript no navegador (≥ 45)
O DOM · Selecionar elementos · Criar e alterar elementos · Classes e estilos · Eventos ·
Propagação e delegação · Formulários e validação · Teclado, mouse e ponteiro · Fetch e APIs ·
Trabalhando com APIs reais · Dados em tempo real no navegador (EventSource, WebSocket, fetch em fluxo) ·
Armazenamento (localStorage, cookies, IndexedDB) · Temporizadores · Window, URL e histórico ·
Carregamento de scripts · Web APIs úteis (Intersection Observer, clipboard…) ·
PWA e Service Workers (manifest, estratégias de cache, offline, push) · Web Components

### 5. `ts` — TypeScript (≥ 55)
Por que TypeScript · Configuração (tsconfig, strict) · Tipos primitivos e anotações · Inferência ·
Arrays e tuplas · Objetos, type alias e interfaces · Campos opcionais e readonly · Union e literal types ·
Narrowing · Discriminated unions · Funções (parâmetros, retorno, void, overload) · Generics ·
Utility types (Partial, Pick, Omit, Record…) · keyof, typeof e indexed access · Mapped e conditional types ·
any, unknown e never · Classes e OOP · Módulos e arquivos de declaração · Tipos do DOM ·
Tipos com Promises e fetch · Enums e alternativas · Sistema de tipos estrutural · Migrar de JS para TS ·
TypeScript com React

### 6. `react` — React (≥ 70)
Por que React · JSX · Componentes · Props · Renderização condicional · Listas e keys · Eventos · State ·
Imutabilidade no state (arrays e objetos) · Formulários · Levantar o state · Regras dos hooks ·
useEffect · Ciclo de vida e limpeza · useRef · useMemo e useCallback · Hooks próprios · Context ·
useReducer · Como o React renderiza (virtual DOM, reconciliação) · Desempenho · Busca de dados ·
TanStack Query · GraphQL no front-end (visão geral) · React Router · Estilização em React ·
Acessibilidade em React · Erros e Suspense · Lazy loading · Estrutura de projeto ·
Server Components e Next.js (visão geral) · Formas de renderizar (CSR, SSR, SSG, ISR, Astro) ·
Testes de componentes · Outros frameworks (Vue, Angular, Svelte, Solid) ·
Além do navegador (React Native, Flutter, Ionic, Electron, Tauri)

### 7. `git` — Git e GitHub (≥ 30)
Por que versionar · Primeiros commits · Status, diff e log · Branches · Merge e conflitos · Rebase ·
Desfazer (restore, reset, revert, stash) · Remotos (clone, push, pull, fetch) · Pull requests e code review ·
Boas mensagens de commit · .gitignore · Fluxos de trabalho em equipe · GitHub no dia a dia (issues, Actions,
GitLab)

### 8. `tools` — Ferramentas (≥ 30)
Terminal · Node.js e npm · package.json e versionamento semântico · Bundlers e Vite (esbuild, SWC, Rollup) ·
ESLint e Prettier (e Biome) · Variáveis de ambiente · Depuração (debugger, breakpoints) ·
DevTools a fundo (network, performance) · Deploy e hospedagem · CI/CD básico ·
Usar IA para programar com critério (tokens e contexto, revisão, MCP e skills, escolher ferramentas)

### 9. `testing` — Testes (≥ 25)
Por que testar · Anatomia de um teste · Testes unitários com Vitest · Matchers e asserções ·
Mocks e spies · Testar código assíncrono · Testing Library · Testes de integração e E2E (Playwright) ·
O que testar e o que não testar · TDD na prática

### 10. `backend` — Back-end essencial (≥ 50)
Cliente e servidor · HTTP a fundo (métodos, status, headers) · APIs REST ·
Outros estilos de API (GraphQL, gRPC, SOAP, OpenAPI) · Node.js no servidor ·
Um servidor com Express/Fastify · Rotas, middlewares e validação · Bancos relacionais e SQL ·
SELECT, filtros e ordenação · JOINs · Modelagem de dados · INSERT, UPDATE, DELETE e transações ·
ORMs (Prisma) · Bancos NoSQL (documentos, chave-valor, colunas, grafos, séries temporais) ·
Autenticação e sessões (Basic, chaves de API, JWT, OAuth, OpenID Connect, SSO, SAML) · Autorização ·
Segurança (OWASP básico, funções de hash, salt, servidor) · CORS · Multi-tenant e isolamento de dados ·
Cache e desempenho · Escalar bancos de dados (falhas, consultas lentas, réplicas, sharding, CAP) ·
Redis (tipos, TTL, cache, sessões, rate limiting, Pub/Sub) · Webhooks e filas (message brokers,
RabbitMQ, Kafka) · Tempo real (polling, SSE, WebSockets) · Busca (full-text, Elasticsearch) ·
Arquitetura de sistemas (monólito, microsserviços, serverless, Twelve-Factor) ·
Resiliência e escala (load balancer, timeouts, backoff, circuit breaker, degradação) ·
IA no back-end (APIs de LLM, streaming, tool calling, embeddings, RAG, MCP)

### 11. `devops` — DevOps e infraestrutura (≥ 50)
Linux para servidores · Deploy em um servidor (VPS; Nginx, Caddy e Apache) ·
Contêineres com Docker (imagens, Dockerfile, volumes, Compose, registries) · AWS básico (IAM, EC2,
Security Groups, VPC, S3, Route 53, SES, custos) · Monitoramento (logs, métricas, health check, uptime, Monit,
instrumentação, tracing, OpenTelemetry) · CI/CD de deploy com GitHub Actions · Automação com Ansible ·
Infraestrutura como código com Terraform · Orquestração (Kubernetes, visão geral)

With `devops`, the map covers the roadmap.sh Full Stack roadmap; its "checkpoint" nodes are projects, not
concepts, so they are not in the catalog. Together with `web`, `css`, `browser`, `react`, `tools` and `backend`
it also covers the topics of the roadmap.sh Front-end and Back-end roadmaps. A topic that is another specialty
(Kubernetes, React Native, Kafka, SAML…) gets a short overview chapter, mostly `deep` concepts: what it is, what
it is for and when to choose it, not a course.

### 12. `craft` — Ofício (≥ 40)
Ler código dos outros · Dar bons nomes · Funções pequenas e puras · Separação de responsabilidades ·
Ler mensagens de erro · Depurar com método · Refatorar com segurança · Code review · Documentar ·
Pedir ajuda bem · Estimar e quebrar tarefas · Trabalhar em equipe (ágil, kanban) ·
Explicar escolhas técnicas · Estruturas de dados essenciais · Complexidade (Big O) na prática ·
Aprender a aprender (documentação, prática deliberada)

### 13. `career` — Carreira (≥ 30)
Como funciona um processo seletivo · Currículo de dev · Portfólio e projetos próprios · GitHub como vitrine ·
LinkedIn e rede de contatos · Entrevista comportamental · Entrevista técnica (como pensar em voz alta) ·
Perguntas clássicas de JavaScript · Perguntas clássicas de React · Desafios de código ao vivo ·
Take-home e projetos de teste · Primeiros meses no trabalho · Feedback e crescimento

The career track helps the person get and keep a job; it is about preparing, never about rating them.
