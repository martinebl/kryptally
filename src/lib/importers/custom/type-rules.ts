import type { RowKind, TypeRule } from '$lib/types';

const normalize = (value: string): string => value.trim().toLowerCase();

/** Type-column matching: trimmed and case-insensitive on both sides. */
export const ruleMatches = (rule: TypeRule, value: string): boolean => {
  const v = normalize(value);
  const target = normalize(rule.value);
  if (rule.match === 'equals') return v === target;
  if (rule.match === 'startsWith') return v.startsWith(target);
  return v.includes(target);
};

/** Index of the rule that decides a value (first match wins), or -1. */
export const firstMatchingRule = (rules: readonly TypeRule[], value: string): number =>
  rules.findIndex((rule) => ruleMatches(rule, value));

/** Ordered: the first entry whose pattern matches wins, so "Withdrawal fee" is a fee, not a withdrawal. */
const KIND_KEYWORDS: readonly [RowKind, RegExp][] = [
  ['fee', /fee/],
  ['staking', /stak|reward|interest/],
  ['airdrop', /airdrop|bonus/],
  ['mining', /mining/],
  ['buy', /buy/],
  ['sell', /sell/],
  ['transfer-in', /deposit|receive/],
  ['transfer-out', /withdraw|send/],
];

/** Best-effort kind for a type value, so the user only fixes the odd ones. */
export const guessKind = (value: string): RowKind =>
  KIND_KEYWORDS.find(([, pattern]) => pattern.test(value.toLowerCase()))?.[0] ?? 'transfer-by-sign';

/**
 * An `equals` rule for a value no rule matches yet. Appending it can't change
 * any other value's result, so it needs no placement logic.
 */
export const ruleForValue = (value: string): TypeRule => ({ match: 'equals', value: normalize(value), kind: guessKind(value) });

export interface TypeValueStat {
  /** Trimmed value as it appears in the file. */
  value: string;
  count: number;
  /** File line of the first row with this value. */
  firstLine: number;
  /** The rule that decides it, or -1 when it falls through. */
  ruleIndex: number;
  /** What it resolves to: the rule's kind, else the fallback; undefined stops the import. */
  kind: RowKind | undefined;
}

export interface TypeStats {
  values: TypeValueStat[];
  /** Rows each rule catches first; 0 means the rule is shadowed or useless for this sample. */
  ruleHits: number[];
}

/** How the type column's values in a sample resolve, given the rules and fallback. */
export const typeValueStats = (
  cells: readonly string[],
  rules: readonly TypeRule[],
  fallback: RowKind | undefined,
  firstLine: number,
): TypeStats => {
  const byValue = cells.reduce((acc, raw, i) => {
    const value = raw.trim();
    const seen = acc.get(value);
    if (seen) seen.count += 1;
    else {
      const ruleIndex = firstMatchingRule(rules, value);
      acc.set(value, { value, count: 1, firstLine: firstLine + i, ruleIndex, kind: ruleIndex >= 0 ? rules[ruleIndex].kind : fallback });
    }
    return acc;
  }, new Map<string, TypeValueStat>());
  const values = [...byValue.values()];
  const ruleHits = rules.map((_, i) => values.filter((v) => v.ruleIndex === i).reduce((n, v) => n + v.count, 0));
  return { values, ruleHits };
};
