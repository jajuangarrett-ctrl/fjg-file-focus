export const DEFAULT_ANSWER_MODEL = 'gpt-6.3-astra';
export const DEFAULT_FIND_MODEL = DEFAULT_ANSWER_MODEL;
export const LEGACY_FIND_MODEL = 'gpt-5.6-terra';
export const FIND_PROFILE_VERSION = 1;
export const DEFAULT_FIND_REASONING = 'high';
export const DEFAULT_ANSWER_REASONING = 'high';
export const ANSWER_REASONING_OPTIONS = ['default', 'low', 'medium', 'high'] as const;
export type AnswerReasoning = typeof ANSWER_REASONING_OPTIONS[number];

export function resolveReasoning(value: unknown, defaultValue: AnswerReasoning): AnswerReasoning {
  return (ANSWER_REASONING_OPTIONS as readonly unknown[]).includes(value) ? value as AnswerReasoning : defaultValue;
}

export function resolveAnswerBackend(model: unknown, effort: unknown): { model: string; reasoning: AnswerReasoning } {
  return {
    model: typeof model === 'string' && model.trim() ? model.trim() : DEFAULT_ANSWER_MODEL,
    reasoning: resolveReasoning(effort, DEFAULT_ANSWER_REASONING),
  };
}

export function resolveFindBackend(model: unknown, effort: unknown, version: unknown): { model: string; reasoning: AnswerReasoning } {
  const selected = typeof model === 'string' && model.trim() ? model.trim() : undefined;
  const legacyStock = version !== FIND_PROFILE_VERSION && selected === LEGACY_FIND_MODEL;
  if (!selected || legacyStock) return { model: DEFAULT_FIND_MODEL, reasoning: DEFAULT_FIND_REASONING };
  return {
    model: selected,
    reasoning: resolveReasoning(effort, selected === DEFAULT_FIND_MODEL ? DEFAULT_FIND_REASONING : 'default'),
  };
}
