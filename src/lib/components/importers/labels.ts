import type { MatchMode, RowKind } from '$lib/types';
import type { ColumnRole, IssueSection, WorkedExample } from '$lib/importers/custom';

export const KIND_LABELS: Record<RowKind, string> = {
  buy: 'Buy',
  sell: 'Sell',
  'trade-out': 'Trade (outgoing side only)',
  'transfer-in': 'Transfer in',
  'transfer-out': 'Transfer out',
  'transfer-by-sign': 'Transfer (direction by sign)',
  staking: 'Staking income',
  mining: 'Mining income',
  airdrop: 'Airdrop',
  fee: 'Fee',
  ignore: 'Ignore the row',
};

/** Compact labels for badges. */
export const KIND_SHORT_LABELS: Record<RowKind, string> = {
  buy: 'Buy',
  sell: 'Sell',
  'trade-out': 'Trade out',
  'transfer-in': 'Transfer in',
  'transfer-out': 'Transfer out',
  'transfer-by-sign': 'Transfer ±',
  staking: 'Staking',
  mining: 'Mining',
  airdrop: 'Airdrop',
  fee: 'Fee',
  ignore: 'Ignored',
};

export type BadgeColor = 'default' | 'success' | 'danger' | 'purple' | 'blue' | 'amber' | 'muted';

/** Badge colour per kind; `undefined` is a value no rule matches. */
export const kindColor = (kind: RowKind | undefined): BadgeColor => {
  if (kind === undefined) return 'danger';
  if (kind === 'buy') return 'success';
  if (kind === 'sell' || kind === 'trade-out') return 'blue';
  if (kind === 'staking' || kind === 'mining' || kind === 'airdrop') return 'purple';
  if (kind === 'fee') return 'amber';
  if (kind === 'ignore') return 'muted';
  return 'default';
};

export const MATCH_LABELS: Record<MatchMode, string> = {
  equals: 'is',
  startsWith: 'starts with',
  contains: 'contains',
};

export const ROLE_LABELS: Record<ColumnRole, string> = {
  date: 'Date',
  asset: 'Asset',
  amount: 'Amount',
  type: 'Type',
  total: 'Total value',
  price: 'Unit price',
  fee: 'Fee',
  quoteCurrency: 'Quote currency',
  feeCurrency: 'Fee currency',
  txId: 'Transaction id',
  notes: 'Notes',
};

export const SECTION_IDS: Record<IssueSection, string> = {
  format: 'sec-format',
  columns: 'sec-columns',
  type: 'sec-type',
  currencies: 'sec-currencies',
};

export const SECTION_LABELS: Record<IssueSection, string> = {
  format: 'Format',
  columns: 'Columns',
  type: 'Type',
  currencies: 'Currencies',
};

export const DELIMITER_LABELS: Record<',' | ';' | '\t', string> = {
  ',': 'comma-separated',
  ';': 'semicolon-separated',
  '\t': 'tab-separated',
};

export const plural = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;

/** "Buy 0.0152 BTC for 930.86 EUR, fee 4.65 EUR". `automaticFee`: the fee currency is left to the default rule. */
export const describeExample = (e: WorkedExample, automaticFee: boolean): string => {
  const kind = KIND_SHORT_LABELS[e.kind];
  const leg = `${e.amount.toFixed()} ${e.asset}`;
  const fee = e.fee && e.feeAsset ? `, fee ${e.fee.toFixed()} ${e.feeAsset}` : '';
  if (e.reason === 'fee-without-quote') return `${kind} ${leg} with no quote currency${fee}${automaticFee ? ' (automatic: falls back to the asset)' : ''}`;
  const value = e.value && e.quote ? ` for ${e.value.toFixed()} ${e.quote}` : '';
  const trade = e.reason === 'crypto-quote' ? ', recorded as a crypto-to-crypto trade' : '';
  return `${kind} ${leg}${value}${fee}${trade}`;
};
