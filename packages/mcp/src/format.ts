import { TRACKS, TRACK_META, masteryColor, type Depth, type MasteryColor, type Track } from '@lume/core';
import { chapterTitle } from '@lume/core/catalog';
import type { AgentConcept, AgentContext, AgentQuestion } from './backend';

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

  const active = concepts.reduce((sum, concept) => sum + concept.activeQuestions, 0);
  const personal = concepts.filter((concept) => concept.personal).length;
  out.push('## Limites');
  out.push(`- Perguntas ativas: ${active} de ${limits.activeQuestionsPerUser} (no máximo ${limits.activeQuestionsPerConcept} por conceito)`);
  if (mode === 'cloud') out.push(`- Perguntas criadas por hora: no máximo ${limits.questionsCreatedPerHour}`);
  out.push(`- Conceitos pessoais: ${personal} de ${limits.personalConceptsPerUser}`);
  out.push(`- Anotações no diário por dia: no máximo ${limits.journalEntriesPerDay}`);
  return out.join('\n');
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
