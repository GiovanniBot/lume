import { masteryColor, type ConceptChange, type Day, type MasteryColor } from '@lume/core';
import { MASTERY_LABELS, relativeDay } from '../../lib/format';

/**
 * The right-hand label of a concept on the end screen: the colour change when there was one
 * ("Começando → Firmando"), otherwise when the concept comes back ("volta amanhã").
 */
export function changeLabel(change: ConceptChange, dueOn: Day | undefined, today: Day): { color: MasteryColor; label: string } {
  const before = masteryColor(1, change.from);
  const color = masteryColor(1, change.to);
  if (before !== color) return { color, label: `${MASTERY_LABELS[before]} → ${MASTERY_LABELS[color]}` };
  return { color, label: dueOn ? `volta ${relativeDay(dueOn, today)}` : MASTERY_LABELS[color] };
}
