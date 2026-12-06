import { EXERCISE_STOCK_TARGET, TRACKS, TRACK_META, masteryColor, type Depth, type ExerciseSummary, type MasteryColor, type Track } from '@lume/core';
import { chapterTitle } from '@lume/core/catalog';
import type { AgentConcept, AgentContext, AgentExercise, AgentQuestion } from './backend';

/** `JavaScript (js)`: the title the learner sees plus the id the tools take. */
export const trackLabel = (track: Track) => `${TRACK_META[track].title} (${track})`;

const DEPTH_NAMES: Record<Depth, string> = { foundation: 'base', essential: 'essencial', deep: 'aprofundamento' };

const COLOR_NAMES: Record<MasteryColor, string> = {
  grey: 'cinza (sem perguntas)',
  red: 'vermelho (começando)',
  yellow: 'amarelo (firmando)',
  green: 'verde (dominado)',
};

const KIND_NAMES = { insight: 'entendimento', difficulty: 'dificuldade', analogy: 'analogia', session: 'sessão' } as const;

const LOCAL_NOTE =
  'Modo local: as perguntas vão para um arquivo de pacote que a pessoa importa no app (Agente → Importar pacote). ' +
  'Os resultados das revisões ficam só no app, então aqui não aparecem acertos, erros nem cores.';

const conceptColor = (concept: AgentConcept) => masteryColor(concept.activeQuestions, concept.box ?? undefined);

function conceptLine(concept: AgentConcept): string {
  const parts = [COLOR_NAMES[conceptColor(concept)]];
  if (concept.box !== null) parts.push(`caixa ${concept.box}`);
  parts.push(`${concept.activeQuestions} ${concept.activeQuestions === 1 ? 'pergunta' : 'perguntas'}`);
  if (concept.correctCount || concept.wrongCount) parts.push(`${concept.correctCount} acertos / ${concept.wrongCount} erros`);
  if (concept.dueOn) parts.push(`próxima revisão ${concept.dueOn}`);
  const personal = concept.personal ? ' [pessoal]' : '';
  return `- ${concept.id} · ${concept.title}${personal}: ${parts.join(', ')}`;
}

const inStudy = (concept: AgentConcept) => concept.activeQuestions > 0 || concept.box !== null;

const shortLine = (concept: AgentConcept) => `${concept.id}: ${concept.title}${concept.personal ? ' [pessoal]' : ''}`;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Groups by track, in map order, skipping empty tracks. */
function byTrack<T extends { track: Track }>(items: readonly T[]): [Track, T[]][] {
  return TRACKS.map((track) => [track, items.filter((item) => item.track === track)] as [Track, T[]]).filter(
    ([, list]) => list.length > 0,
  );
}

/** Groups by chapter in the order chapters first appear (concepts come sorted by position, personal last). */
function byChapter<T extends { chapter: string }>(items: readonly T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const list = groups.get(item.chapter);
    if (list) list.push(item);
    else groups.set(item.chapter, [item]);
  }
  return [...groups];
}

function studyTracksText(studyTracks: readonly Track[] | null): string {
  if (studyTracks === null) return '(ainda não escolheu; o app pergunta no primeiro uso)';
  if (studyTracks.length === 0) return '(nenhuma)';
  return studyTracks.map(trackLabel).join(', ');
}

/** `ler_contexto`: everything the agent needs before teaching, as readable Markdown. */
export function formatContext(context: AgentContext, mode: 'cloud' | 'local'): string {
  const { profile, concepts, recentMistakes, journal, limits } = context;
  const out: string[] = ['# Contexto da pessoa no Lume', ''];
  if (mode === 'local') out.push(`> ${LOCAL_NOTE}`, '');

  out.push('## Perfil');
  out.push(`- Nome: ${profile.displayName || '(não informado)'}`);
  out.push(`- Meta diária: ${profile.dailyGoal} conceitos`);
  out.push(`- Fuso horário: ${profile.timezone}`);
  out.push(`- Como aprende: ${profile.learningProfile || '(ainda nada anotado; use atualizar_perfil quando souber)'}`);
  out.push(`- Interesses: ${profile.interests.length ? profile.interests.join(', ') : '(nenhum anotado)'}`);
  out.push(`- Trilhas escolhidas: ${studyTracksText(profile.studyTracks)}`);
  out.push('');

  const chosen = new Set(profile.studyTracks ?? []);
  const studied = concepts.filter(inStudy);
  const rest = concepts.filter((concept) => !inStudy(concept));
  out.push('## Conceitos em estudo');
  if (studied.length === 0) {
    out.push('Nenhum ainda. Comece pelos conceitos de base do primeiro capítulo das trilhas que a pessoa escolheu.');
  }
  for (const [track, list] of byTrack(studied)) {
    out.push(`### ${trackLabel(track)}`);
    for (const [chapter, chapterList] of byChapter(list)) {
      out.push(`#### ${chapterTitle(track, chapter)}`, ...chapterList.map(conceptLine));
    }
  }
  out.push('');

  if (rest.length > 0) {
    const restByTrack = byTrack(rest);
    const detailed = restByTrack.filter(([track]) => chosen.has(track));
    const others = restByTrack.filter(([track]) => !chosen.has(track));
    out.push('## Ainda sem perguntas');
    if (detailed.length > 0) out.push('Nas trilhas escolhidas, por capítulo, em ordem (id: título):');
    for (const [track, list] of detailed) {
      out.push(`### ${trackLabel(track)}`);
      for (const [chapter, chapterList] of byChapter(list)) {
        out.push(`- ${chapterTitle(track, chapter)}: ${chapterList.map(shortLine).join('; ')}`);
      }
    }
    if (others.length > 0) {
      out.push(detailed.length > 0 ? '### Outras trilhas' : '### Trilhas');
      for (const [track, list] of others) {
        out.push(
          `- ${trackLabel(track)}: ${plural(list.length, 'conceito', 'conceitos')} — use listar_conceitos com trilha "${track}" para ver`,
        );
      }
    }
    out.push('');
  }

  out.push('## Últimos erros (a alternativa escolhida mostra a confusão)');
  if (mode === 'local') out.push('Não disponível no modo local.');
  else if (recentMistakes.length === 0) out.push('Nenhum erro recente.');
  for (const mistake of recentMistakes) {
    out.push(
      `- [${mistake.conceptId}] ${mistake.answeredAt.slice(0, 10)} · "${mistake.prompt}" · certa: "${mistake.correctAnswer}" · escolheu: "${mistake.chosenAnswer}"`,
    );
  }
  out.push('');

  out.push('## Diário recente');
  if (journal.length === 0) out.push('Nada anotado ainda.');
  for (const entry of journal) {
    const words = entry.learnerWords ? ' (palavras da pessoa)' : '';
    const concept = entry.conceptId ? ` [${entry.conceptId}]` : '';
    out.push(`- ${entry.createdAt.slice(0, 10)} ${KIND_NAMES[entry.kind]}${concept}${words}: ${entry.text}`);
  }
  out.push('');

  const exercises = context.exercises ?? [];
  out.push('## Exercícios de código');
  if (mode === 'local') {
    out.push('Modo local: os resultados ficam só no app; aqui aparece só quantos exercícios cada conceito tem.');
    const total = exercises.reduce((sum, summary) => sum + summary.total, 0);
    out.push(`- Exercícios no pacote: ${total} (meta: ${EXERCISE_STOCK_TARGET} em aberto; quais já foram resolvidos só o app sabe)`);
  } else if (context.exercises) {
    // A server that predates exercises cannot create them, so the stock line only shows when it reports them.
    // The agent only acts when the learner talks to it, so it keeps a few ready ahead of time.
    const open = exercises.reduce((sum, summary) => sum + summary.attempted + summary.notStarted, 0);
    const missing = EXERCISE_STOCK_TARGET - open;
    out.push(
      `- Exercícios em aberto: ${open} (meta: ${EXERCISE_STOCK_TARGET})` +
        (missing > 0 ? ` — crie ${missing} com criar_exercicio, nos conceitos que a pessoa estuda agora e no próximo da trilha.` : ''),
    );
  }
  if (exercises.length === 0) out.push('Nenhum ainda. Crie com criar_exercicio quando a pessoa quiser praticar escrevendo código.');
  else if (mode === 'cloud') {
    out.push(
      '- Se a pessoa disser que travou "no exercício que está fazendo", chame listar_exercicios: é o não resolvido com a execução mais recente (ou, se nenhum rodou, o que tem código salvo). Ajude a partir do código e do último resultado dela, sem entregar a solução.',
    );
  } else {
    out.push(
      '- Modo local: você não vê o código dela. Se ela pedir ajuda num exercício, peça para colar o texto do botão "Copiar texto para o agente", na Ajuda do tutor do exercício.',
    );
  }
  for (const summary of exercises) {
    const title = concepts.find((concept) => concept.id === summary.conceptId)?.title;
    out.push(`- ${summary.conceptId}${title ? ` · ${title}` : ''}: ${exerciseSummaryText(summary, mode)}`);
  }
  out.push('');

  const active = concepts.reduce((sum, concept) => sum + concept.activeQuestions, 0);
  const personal = concepts.filter((concept) => concept.personal).length;
  const activeExercises = exercises.reduce((sum, summary) => sum + summary.total, 0);
  out.push('## Limites');
  out.push(`- Perguntas ativas: ${active} de ${limits.activeQuestionsPerUser} (no máximo ${limits.activeQuestionsPerConcept} por conceito)`);
  if (mode === 'cloud') out.push(`- Perguntas criadas por hora: no máximo ${limits.questionsCreatedPerHour}`);
  if (limits.activeExercisesPerUser !== undefined) {
    out.push(
      `- Exercícios ativos: ${activeExercises} de ${limits.activeExercisesPerUser} (no máximo ${limits.activeExercisesPerConcept} por conceito)` +
        (mode === 'cloud' ? `; criados por dia: no máximo ${limits.exercisesCreatedPerDay}` : ''),
    );
  }
  out.push(`- Conceitos pessoais: ${personal} de ${limits.personalConceptsPerUser}`);
  out.push(`- Anotações no diário por dia: no máximo ${limits.journalEntriesPerDay}`);
  return out.join('\n');
}

/** `3 exercícios: 1 resolvido, 1 em andamento, 1 não começado; última execução 1/2 testes`. */
function exerciseSummaryText(summary: ExerciseSummary, mode: 'cloud' | 'local'): string {
  const head = plural(summary.total, 'exercício', 'exercícios');
  if (mode === 'local') return head;
  const parts = [
    plural(summary.solved, 'resolvido', 'resolvidos'),
    `${summary.attempted} em andamento`,
    plural(summary.notStarted, 'não começado', 'não começados'),
  ];
  const last = summary.lastTotal ? `; última execução ${summary.lastPassed}/${summary.lastTotal} testes` : '';
  return `${head}: ${parts.join(', ')}${last}`;
}

/** The learner's code can be long; the agent gets the start of it. */
const MAX_CODE_SHOWN = 1500;

/** `2026-12-06 14:32 UTC`: enough for the agent to tell which run is the latest. */
const runTime = (iso: string) => `${iso.slice(0, 16).replace('T', ' ')} UTC`;

function exerciseState(exercise: AgentExercise): string {
  const runs = plural(exercise.attempts, 'execução', 'execuções');
  const when = exercise.lastRunAt ? ` em ${runTime(exercise.lastRunAt)}` : '';
  const last = exercise.lastTotal ? `, última: ${exercise.lastPassed}/${exercise.lastTotal} testes passando${when}` : '';
  if (exercise.passedAt) return `resolvido em ${exercise.passedAt.slice(0, 10)} (${runs}${last})`;
  if (exercise.attempts > 0 || exercise.code !== null) return `em andamento (${runs}${last})`;
  return 'ainda não começou';
}

/**
 * The exercise the learner means by "the exercise I'm doing": the unsolved one run most recently, or, when none
 * was run, the unsolved one with saved code (the newest of those). `null` when nothing is in progress.
 */
export function currentExercise(exercises: readonly AgentExercise[]): AgentExercise | null {
  const unsolved = exercises.filter((exercise) => !exercise.passedAt);
  const latest = (list: AgentExercise[], key: 'lastRunAt' | 'createdAt') =>
    list.reduce<AgentExercise | null>((best, exercise) => (!best || (exercise[key] ?? '') > (best[key] ?? '') ? exercise : best), null);
  return latest(unsolved.filter((exercise) => exercise.lastRunAt), 'lastRunAt') ?? latest(unsolved.filter((exercise) => exercise.code !== null), 'createdAt');
}

/** `listar_exercicios`: each exercise in full (so the agent does not repeat itself) and how the learner did. */
export function formatExercises(conceptId: string | undefined, exercises: readonly AgentExercise[], mode: 'cloud' | 'local'): string {
  const scope = conceptId ? ` em ${conceptId}` : '';
  if (exercises.length === 0) return `Nenhum exercício ativo${scope}.`;
  const out = [`# ${plural(exercises.length, 'exercício ativo', 'exercícios ativos')}${scope}`, ''];
  if (mode === 'local') out.push('> Modo local: os resultados ficam só no app, então aqui não aparece como a pessoa foi.', '');
  const current = mode === 'cloud' ? currentExercise(exercises) : null;
  if (current) {
    out.push(
      `> Se a pessoa disser que travou "no exercício que está fazendo", é este: **${current.title}** (id ${current.id}), o não resolvido que ela mexeu por último.`,
      '',
    );
  }
  for (const [index, exercise] of exercises.entries()) {
    out.push(`## ${index + 1}. ${exercise.title} · id ${exercise.id}`);
    out.push(`Conceito: ${exercise.conceptId}`);
    if (mode === 'cloud') out.push(`Situação: ${exerciseState(exercise)}`);
    out.push(`Enunciado: ${exercise.prompt}`);
    if (exercise.starterCode.trim()) out.push('Código inicial:', '```js', exercise.starterCode, '```');
    out.push(`Testes (${exercise.tests.length}):`);
    for (const test of exercise.tests) out.push(`- ${test.name}: \`${test.code.replace(/\s*\n\s*/g, ' ')}\``);
    if (exercise.hints.length) out.push(`Dicas: ${exercise.hints.map((hint) => `"${hint}"`).join(' | ')}`);
    if (mode === 'cloud' && exercise.code !== null && !exercise.passedAt) {
      const code = exercise.code.length > MAX_CODE_SHOWN ? `${exercise.code.slice(0, MAX_CODE_SHOWN)}\n// … (cortado)` : exercise.code;
      out.push('Último código da pessoa (para entender onde travou; não corrija por ela):', '```js', code, '```');
    }
    out.push('');
  }
  return out.join('\n').trimEnd();
}

export interface ConceptFilter {
  track?: Track | undefined;
  chapter?: string | undefined;
}

/**
 * `listar_conceitos`. Without a track, an overview (tracks and chapters with counts), since the full map has
 * over a thousand concepts; with a track (and optionally a chapter), every concept with summary, depth and
 * prerequisites.
 */
export function formatConcepts(concepts: readonly AgentConcept[], mode: 'cloud' | 'local', filter: ConceptFilter = {}): string {
  const note = mode === 'local' ? [`> ${LOCAL_NOTE}`, ''] : [];
  const { track, chapter } = filter;

  if (!track) {
    const out = [`# Mapa do Lume: ${plural(concepts.length, 'conceito', 'conceitos')} em trilhas e capítulos`, '', ...note];
    for (const [trackId, list] of byTrack(concepts)) {
      const studied = list.filter(inStudy).length;
      out.push(`## ${trackLabel(trackId)} · ${plural(list.length, 'conceito', 'conceitos')}, ${studied} em estudo`);
      for (const [chapterId, chapterList] of byChapter(list)) {
        out.push(`- ${chapterId}: ${chapterTitle(trackId, chapterId)} (${chapterList.length})`);
      }
      out.push('');
    }
    out.push(
      'Para ver id, resumo, profundidade e pré-requisitos de cada conceito, chame listar_conceitos com trilha (ex.: "js") e, se quiser, capitulo (ex.: o id de um capítulo acima).',
    );
    return out.join('\n');
  }

  const inTrack = concepts.filter((concept) => concept.track === track);
  const selected = chapter ? inTrack.filter((concept) => concept.chapter === chapter) : inTrack;
  const scope = chapter ? `${trackLabel(track)} › ${chapterTitle(track, chapter)}` : trackLabel(track);
  const out = [`# ${scope}: ${plural(selected.length, 'conceito', 'conceitos')}`, '', ...note];
  if (selected.length === 0) out.push('Nenhum conceito aqui ainda.');
  for (const [chapterId, chapterList] of byChapter(selected)) {
    out.push(`## ${chapterTitle(track, chapterId)} (capítulo: ${chapterId})`);
    for (const concept of chapterList) {
      const depth = concept.depth ? `[${DEPTH_NAMES[concept.depth]}] ` : '';
      const prerequisites = concept.prerequisites.length ? ` Depois de: ${concept.prerequisites.join(', ')}.` : '';
      out.push(conceptLine(concept), `  ${depth}${concept.summary}${prerequisites}`);
    }
    out.push('');
  }
  return out.join('\n').trimEnd();
}

/** `listar_perguntas`: full questions, so the agent can avoid repeats and pick what to retire. */
export function formatQuestions(conceptId: string, questions: readonly AgentQuestion[]): string {
  if (questions.length === 0) return `Nenhuma pergunta ativa em ${conceptId}.`;
  const out = [`# ${questions.length} ${questions.length === 1 ? 'pergunta ativa' : 'perguntas ativas'} em ${conceptId}`, ''];
  for (const [index, question] of questions.entries()) {
    out.push(`## ${index + 1}. id ${question.id}`);
    out.push(`Enunciado: ${question.prompt}`);
    if (question.code) out.push('```', question.code, '```');
    out.push(`Certa: ${question.correctAnswer}`);
    out.push(`Erradas: ${question.wrongAnswers.map((answer) => `"${answer}"`).join(' | ')}`);
    out.push(`Explicação: ${question.explanation}`, '');
  }
  return out.join('\n').trimEnd();
}
