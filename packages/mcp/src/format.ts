import { AREAS, masteryColor, type Area, type MasteryColor } from '@lume/core';
import type { AgentConcept, AgentContext, AgentQuestion } from './backend';

export const AREA_NAMES: Record<Area, string> = {
  js: 'JavaScript',
  ts: 'TypeScript',
  react: 'React',
  web: 'Web',
  git: 'Git',
  craft: 'Ofício',
};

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

function byArea<T extends { area: Area }>(items: readonly T[]): [Area, T[]][] {
  return AREAS.map((area) => [area, items.filter((item) => item.area === area)] as [Area, T[]]).filter(([, list]) => list.length > 0);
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
  out.push('');

  const studied = concepts.filter((concept) => concept.activeQuestions > 0 || concept.box !== null);
  const rest = concepts.filter((concept) => concept.activeQuestions === 0 && concept.box === null);
  out.push('## Conceitos em estudo');
  if (studied.length === 0) out.push('Nenhum ainda. Comece pelos fundamentos da área que a pessoa quer aprender.');
  for (const [area, list] of byArea(studied)) {
    out.push(`### ${AREA_NAMES[area]}`, ...list.map(conceptLine));
  }
  out.push('');

  if (rest.length > 0) {
    out.push('## Ainda sem perguntas (id: título)');
    for (const [area, list] of byArea(rest)) {
      out.push(`- ${AREA_NAMES[area]}: ${list.map((concept) => `${concept.id}: ${concept.title}${concept.personal ? ' [pessoal]' : ''}`).join('; ')}`);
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

/** `listar_conceitos`: the whole map, grouped by area. */
export function formatConcepts(concepts: readonly AgentConcept[], mode: 'cloud' | 'local'): string {
  const out = [`# Conceitos do Lume (${concepts.length})`, ''];
  if (mode === 'local') out.push(`> ${LOCAL_NOTE}`, '');
  for (const [area, list] of byArea(concepts)) {
    out.push(`## ${AREA_NAMES[area]} (área: ${area})`);
    for (const concept of list) {
      const prerequisites = concept.prerequisites.length ? ` Depois de: ${concept.prerequisites.join(', ')}.` : '';
      out.push(`${conceptLine(concept)}`, `  ${concept.summary}${prerequisites}`);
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
