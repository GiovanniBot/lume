import {
  EXERCISE_STOCK_TARGET,
  PATH_STOCK_TARGET,
  TRACKS,
  TRACK_META,
  masteryColor,
  type Depth,
  type ExerciseSummary,
  type MasteryColor,
  type PathConceptSummary,
  type Track,
} from '@lume/core';
import { chapterTitle } from '@lume/core/catalog';
import type { AgentConcept, AgentContext, AgentExercise, AgentLesson, AgentNote, AgentQuestion, AgentReinforcement } from './backend';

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
      `- [${mistake.conceptId}] ${mistake.answeredAt.slice(0, 10)} · "${mistake.prompt}" · certa: "${mistake.correctAnswer}" · ` +
        (mistake.dontKnow ? 'disse que não sabe' : `escolheu: "${mistake.chosenAnswer}"`),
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

  out.push(...notesSection(context, mode));

  out.push(...pathSection(context, mode), '');
  out.push(...reinforcementSection(context, mode), '');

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
  if (limits.activeLessonsPerUser !== undefined) {
    const activeLessons = (context.path ?? []).filter((step) => step.hasLesson).length;
    out.push(
      `- Lições ativas: ${activeLessons} de ${limits.activeLessonsPerUser} (uma por conceito)` +
        (mode === 'cloud' ? `; criadas por dia: no máximo ${limits.lessonsCreatedPerDay}` : ''),
    );
  }
  out.push(`- Conceitos pessoais: ${personal} de ${limits.personalConceptsPerUser}`);
  out.push(`- Anotações no diário por dia: no máximo ${limits.journalEntriesPerDay}`);
  return out.join('\n');
}

/** A path concept with something left to do: its lesson unread or an exercise unsolved. */
const pending = (step: PathConceptSummary) => (step.hasLesson && !step.lessonRead) || step.exercisesSolved < step.exercises;

/**
 * The concepts to prepare next on the path: in the chosen tracks, in map order, the first ones not on the path yet
 * and not mastered (green) whose prerequisites in the same track are on the path, being studied or picked before.
 * The same rule the app uses for the track map's "próximo passo", applied a few times in a row.
 */
export function nextPathConcepts(
  concepts: readonly AgentConcept[],
  studyTracks: readonly Track[] | null,
  path: readonly PathConceptSummary[],
  count: number,
): AgentConcept[] {
  const chosen = new Set(studyTracks ?? []);
  const started = new Set(path.map((step) => step.conceptId));
  for (const concept of concepts) if (inStudy(concept)) started.add(concept.id);
  const trackOf = new Map(concepts.map((concept) => [concept.id, concept.track]));
  const candidates = concepts.filter(
    (concept) => chosen.has(concept.track) && !path.some((step) => step.conceptId === concept.id) && conceptColor(concept) !== 'green',
  );
  const picked: AgentConcept[] = [];
  while (picked.length < count) {
    const next = candidates.find(
      (concept) =>
        !picked.includes(concept) &&
        concept.prerequisites.every((id) => trackOf.get(id) !== concept.track || started.has(id)),
    );
    if (!next) break;
    picked.push(next);
    started.add(next.id);
  }
  return picked;
}

/** `## Caminho`: how much of the path is ready ahead, what to prepare next and which pairs are incomplete. */
function pathSection(context: AgentContext, mode: 'cloud' | 'local'): string[] {
  const out = ['## Caminho'];
  const { path } = context;
  if (!path) {
    // A server that predates lessons cannot create them.
    out.push('Este Lume ainda não tem lições (servidor antigo): o caminho fica só com os exercícios de código.');
    return out;
  }
  const title = (id: string) => {
    const concept = context.concepts.find((item) => item.id === id);
    return concept ? `${id} · ${concept.title}` : id;
  };

  let ahead: number;
  if (mode === 'local') {
    out.push('Modo local: o que a pessoa já leu ou resolveu fica só no app; aqui conta tudo o que está no pacote.');
    ahead = path.length;
    out.push(`- Conceitos no caminho do pacote: ${path.length} (meta: ${PATH_STOCK_TARGET} à frente)`);
  } else {
    const open = path.filter(pending);
    ahead = open.length;
    const unread = path.filter((step) => step.hasLesson && !step.lessonRead).length;
    const unsolved = path.reduce((sum, step) => sum + step.exercises - step.exercisesSolved, 0);
    out.push(
      `- Prontos e ainda não feitos: ${plural(unread + unsolved, 'passo', 'passos')} (${plural(unread, 'lição não lida', 'lições não lidas')}, ` +
        `${plural(unsolved, 'exercício não resolvido', 'exercícios não resolvidos')}) em ${plural(ahead, 'conceito', 'conceitos')} à frente (meta: ${PATH_STOCK_TARGET} conceitos à frente)`,
    );
  }

  if (path.length === 0) {
    out.push('- O caminho está vazio. Comece pelo primeiro conceito das trilhas escolhidas: uma lição com criar_licao e, logo depois, um exercício do mesmo conceito com criar_exercicio.');
  } else {
    out.push(`- Último conceito do caminho: ${title(path[path.length - 1]!.conceptId)}`);
  }

  const missing = PATH_STOCK_TARGET - ahead;
  if (missing > 0) {
    const next = nextPathConcepts(context.concepts, context.profile.studyTracks, path, missing);
    if (next.length > 0) {
      out.push(
        `- Prepare ${plural(next.length, 'conceito', 'conceitos')}, nesta ordem (lição com criar_licao, depois exercício com criar_exercicio): ` +
          next.map((concept) => `${concept.id} · ${concept.title}`).join('; '),
      );
    } else if (!context.profile.studyTracks?.length) {
      out.push('- Para preparar mais, pergunte o que a pessoa quer estudar (trilhas escolhidas).');
    }
  }

  const withoutExercise = path.filter((step) => step.hasLesson && step.exercises === 0);
  const withoutLesson = path.filter((step) => !step.hasLesson && step.exercises > 0);
  if (withoutExercise.length > 0) {
    out.push(`- Lição sem exercício (crie um com criar_exercicio): ${withoutExercise.map((step) => step.conceptId).join(', ')}`);
  }
  if (withoutLesson.length > 0) {
    out.push(`- Exercício sem lição (crie a base com criar_licao): ${withoutLesson.map((step) => step.conceptId).join(', ')}`);
  }
  return out;
}

/** Cuts a text to `max` characters, marking the cut with "…". */
const cut = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat;
};

function noteLine(note: AgentNote, concepts: readonly AgentConcept[]): string {
  const title = concepts.find((concept) => concept.id === note.conceptId)?.title;
  const base = note.lessonTitle ? ` (base "${cut(note.lessonTitle, 60)}")` : '';
  return `- ${note.createdAt.slice(0, 10)} ${note.conceptId}${title ? ` · ${title}` : ''}${base}: trecho "${cut(note.quote, 100)}" · comentário: "${cut(note.comment, 200)}"`;
}

/**
 * `## Anotações da pessoa`: the passages of the bases the learner kept with a comment, in their own words (what
 * caught their attention or confused them). Left out for a server that predates notes.
 */
function notesSection(context: AgentContext, mode: 'cloud' | 'local'): string[] {
  if (mode === 'cloud' && !context.notes) return [];
  const out = ['## Anotações da pessoa (trechos das bases com o comentário dela)'];
  if (mode === 'local') out.push('Não disponível no modo local: as anotações ficam só no app.');
  else if (context.notes!.length === 0) out.push('Nenhuma anotação com comentário ainda.');
  else out.push(...context.notes!.map((note) => noteLine(note, context.concepts)));
  out.push('');
  return out;
}

/** A wrong option can be long; the context shows its start (the full one is in "Últimos erros"). */
const MAX_OPTION_SHOWN = 60;
const shortOption = (text: string) => (text.length > MAX_OPTION_SHOWN ? `${text.slice(0, MAX_OPTION_SHOWN)}…` : text);

function reinforcementLine(item: AgentReinforcement, concepts: readonly AgentConcept[]): string {
  const title = concepts.find((concept) => concept.id === item.conceptId)?.title;
  const errors = item.wrongCount > 0 ? plural(item.wrongCount, 'erro em 14 dias', 'erros em 14 dias') : 'errou a última resposta';
  const dontKnow = item.dontKnowCount ? ` (${plural(item.dontKnowCount, 'vez não sabia', 'vezes não sabia')})` : '';
  const chosen = item.topWrongAnswers.length ? `; escolheu: ${item.topWrongAnswers.map((answer) => `"${shortOption(answer)}"`).join(', ')}` : '';
  let lesson = '; sem lição';
  if (item.lessonCreatedAt) {
    const kind = item.lessonReason === 'reinforcement' ? 'de reforço' : 'do caminho';
    lesson =
      Date.parse(item.lessonCreatedAt) < Date.parse(item.lastWrongAt)
        ? `; lição ${kind} de antes do último erro (não resolveu: reescreva por outro ângulo)`
        : `; lição ${kind} depois do último erro`;
  }
  const exercises = `; ${plural(item.openExercises, 'exercício em aberto', 'exercícios em aberto')}`;
  return `- ${item.conceptId}${title ? ` · ${title}` : ''}: ${errors}${dontKnow}${chosen}${lesson}${exercises}`;
}

/**
 * `## Reforço`: concepts the learner keeps getting wrong, so the agent turns errors into a base and exercises that
 * climb step by step, instead of the same question again.
 */
function reinforcementSection(context: AgentContext, mode: 'cloud' | 'local'): string[] {
  const out = ['## Reforço (onde a pessoa está errando)'];
  if (mode === 'local') {
    out.push('Não disponível no modo local: as respostas das revisões ficam só no app.');
    return out;
  }
  if (!context.reinforcement) {
    out.push('Este Lume ainda não resume os erros por conceito (servidor antigo); veja os últimos erros.');
    return out;
  }
  if (context.reinforcement.length === 0) {
    out.push('Nenhum conceito pedindo reforço agora.');
    return out;
  }
  out.push(
    'Para cada um: uma lição curta com criar_licao (motivo "reforco") mirando essa confusão, 1 ou 2 exercícios que sobem aos poucos, ' +
      'perguntas novas por outros ângulos, e aposente a pergunta que a pessoa já viu várias vezes.',
  );
  out.push(...context.reinforcement.map((item) => reinforcementLine(item, context.concepts)));
  return out;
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

/** `listar_licoes`: each lesson with its state; the text only when one concept was asked for. */
export function formatLessons(conceptId: string | undefined, lessons: readonly AgentLesson[], mode: 'cloud' | 'local'): string {
  const scope = conceptId ? ` em ${conceptId}` : '';
  if (lessons.length === 0) return `Nenhuma lição ativa${scope}.`;
  const out = [`# ${plural(lessons.length, 'lição ativa', 'lições ativas')}${scope}`, ''];
  if (mode === 'local') out.push('> Modo local: se a pessoa já leu fica só no app.', '');
  for (const [index, lesson] of lessons.entries()) {
    const created = lesson.createdAt ? `criada em ${lesson.createdAt.slice(0, 10)}` : null;
    const read = mode === 'cloud' ? (lesson.readAt ? `lida em ${lesson.readAt.slice(0, 10)}` : 'ainda não lida') : null;
    const reason = lesson.reason === 'reinforcement' ? 'motivo: reforço' : 'motivo: caminho';
    const parts = [`Conceito: ${lesson.conceptId}`, reason, created, read, `${lesson.bodyLength} caracteres`].filter(Boolean);
    out.push(`## ${index + 1}. ${lesson.title} · id ${lesson.id}`, parts.join(' · '));
    if (lesson.body !== null) out.push('', lesson.body);
    out.push('');
  }
  if (!conceptId) out.push('Para ler o texto de uma lição, chame listar_licoes com o conceito.');
  return out.join('\n').trimEnd();
}
