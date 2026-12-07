import { describe, it, expect } from 'vitest';
import type { TypeRule } from '$lib/types';
import { firstMatchingRule, guessKind, ruleForValue, typeValueStats } from '$lib/importers/custom/type-rules';

const rule = (match: TypeRule['match'], value: string, kind: TypeRule['kind']): TypeRule => ({ match, value, kind });

describe('firstMatchingRule', () => {
  const rules = [rule('startsWith', 'buy', 'buy'), rule('equals', 'buy now', 'sell'), rule('contains', 'fee', 'fee')];

  it('returns the index of the first rule that matches, trimmed and case-insensitive', () => {
    expect(firstMatchingRule(rules, '  BUY now ')).toBe(0);
    expect(firstMatchingRule(rules, 'Network Fee')).toBe(2);
  });

  it('returns -1 when nothing matches', () => {
    expect(firstMatchingRule(rules, 'Deposit')).toBe(-1);
  });
});

describe('guessKind', () => {
  it.each([
    ['Withdrawal fee', 'fee'], ['Network Fee', 'fee'], ['Staking reward', 'staking'], ['Rewards income', 'staking'],
    ['Interest', 'staking'], ['Airdrop', 'airdrop'], ['Signup bonus', 'airdrop'], ['Mining payout', 'mining'],
    ['Buy', 'buy'], ['Market sell', 'sell'], ['Crypto deposit', 'transfer-in'], ['Receive', 'transfer-in'],
    ['Withdrawal', 'transfer-out'], ['Send', 'transfer-out'], ['Something odd', 'transfer-by-sign'],
  ])('guesses %s → %s', (value, kind) => {
    expect(guessKind(value)).toBe(kind);
  });
});

describe('ruleForValue', () => {
  it('builds a trimmed, lower-cased equals rule with a guessed kind', () => {
    expect(ruleForValue('  Staking Reward ')).toEqual({ match: 'equals', value: 'staking reward', kind: 'staking' });
  });
});

describe('typeValueStats', () => {
  const values = ['Buy', 'Sell', ' Buy', 'Deposit', 'Odd', 'Odd', ''];

  it('counts each distinct value, its first line, and what it resolves to', () => {
    const stats = typeValueStats(values, [rule('equals', 'buy', 'buy'), rule('equals', 'sell', 'sell')], undefined, 2);
    expect(stats.values).toEqual([
      { value: 'Buy', count: 2, firstLine: 2, ruleIndex: 0, kind: 'buy' },
      { value: 'Sell', count: 1, firstLine: 3, ruleIndex: 1, kind: 'sell' },
      { value: 'Deposit', count: 1, firstLine: 5, ruleIndex: -1, kind: undefined },
      { value: 'Odd', count: 2, firstLine: 6, ruleIndex: -1, kind: undefined },
      { value: '', count: 1, firstLine: 8, ruleIndex: -1, kind: undefined },
    ]);
  });

  it('counts how many rows each rule catches first, so a shadowed rule shows 0', () => {
    const rules = [rule('contains', 'e', 'transfer-in'), rule('equals', 'sell', 'sell')];
    expect(typeValueStats(values, rules, undefined, 2).ruleHits).toEqual([2, 0]);
  });

  it('resolves unmatched values to the fallback', () => {
    const stats = typeValueStats(['Odd'], [], 'ignore', 2);
    expect(stats.values[0]).toMatchObject({ ruleIndex: -1, kind: 'ignore' });
  });
});
