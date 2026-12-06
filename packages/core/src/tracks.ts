import type { Track } from './types';

export interface TrackMeta {
  title: string;
  /** One line saying what the track teaches. */
  description: string;
  /** Name of a lucide icon; the web app maps it to the component. */
  icon: string;
}

/**
 * Title, one line and icon of each track: small and synchronous, unlike the chapters and concepts, which live
 * in `catalog/tracks/<track>.json` behind `@lume/core/catalog`.
 */
export const TRACK_META: Record<Track, TrackMeta> = {
  web: {
    title: 'Fundamentos da web',
    description: 'Como a web funciona e como escrever HTML semântico, acessível, rápido e seguro.',
    icon: 'Globe',
  },
  css: {
    title: 'CSS',
    description: 'Estilizar e montar layouts com CSS moderno: cascata, box model, flexbox, grid e responsividade.',
    icon: 'Paintbrush',
  },
  js: {
    title: 'JavaScript',
    description: 'Do primeiro console.log a promises, módulos e closures: a linguagem por trás de toda a web.',
    icon: 'Braces',
  },
  browser: {
    title: 'JavaScript no navegador',
    description:
      'Usar JavaScript para mexer na página, reagir ao usuário, falar com APIs e usar os recursos do navegador.',
    icon: 'AppWindow',
  },
  ts: {
    title: 'TypeScript',
    description:
      'Escrever JavaScript com tipos: modelar dados, pegar erros cedo e usar TypeScript no dia a dia com React.',
    icon: 'FileCode2',
  },
  react: {
    title: 'React',
    description: 'Como construir interfaces com React 19: componentes, state, hooks, dados, rotas e testes.',
    icon: 'Atom',
  },
  git: {
    title: 'Git e GitHub',
    description: 'Versionar código com Git e colaborar no GitHub, do primeiro commit aos pull requests em equipe.',
    icon: 'GitBranch',
  },
  tools: {
    title: 'Ferramentas',
    description:
      'As ferramentas do dia a dia: terminal, npm, Vite, lint, depuração, deploy, CI e IA usada com critério.',
    icon: 'Wrench',
  },
  testing: {
    title: 'Testes',
    description: 'Escrever testes automatizados com Vitest, Testing Library e Playwright para mudar o código sem medo.',
    icon: 'FlaskConical',
  },
  backend: {
    title: 'Back-end essencial',
    description: 'Como construir o lado do servidor: HTTP, APIs, Node, SQL, autenticação, segurança e dados.',
    icon: 'Server',
  },
  devops: {
    title: 'DevOps e infraestrutura',
    description:
      'Colocar a aplicação no ar e mantê-la de pé: Linux, servidores, AWS, monitoramento, CI/CD e infraestrutura como código.',
    icon: 'Cloud',
  },
  craft: {
    title: 'Ofício',
    description:
      'Os hábitos do dia a dia de quem programa: ler, nomear, depurar, revisar, planejar e seguir aprendendo.',
    icon: 'Hammer',
  },
  career: {
    title: 'Carreira',
    description: 'Como buscar uma vaga de dev, mostrar seu trabalho, passar pelas entrevistas e crescer no emprego.',
    icon: 'Briefcase',
  },
};
