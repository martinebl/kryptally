import { describe, it, expect } from 'vitest';
import type { CustomImporterConfig } from '$lib/types';
import { BUILTIN_CONFIGS } from '$lib/importers/builtin';
import { emptyConfig } from '$lib/importers/custom/editor-helpers';
import { columnForRole, COLUMN_ROLES, coreColumns, setRole } from '$lib/importers/custom/column-roles';
import { applySuggestions, guessRole, suggestRoles } from '$lib/importers/custom/column-suggestions';

const blank = (): CustomImporterConfig => emptyConfig('x');

const asMap = (c: CustomImporterConfig, headers: string[]) =>
  Object.fromEntries(suggestRoles(c, headers).map((s) => [s.column, s.role]));

describe('guessRole', () => {
  it.each([
    ['Date', 'date'], ['Timestamp', 'date'], ['created_at', 'date'], ['Operation Date', 'date'], ['Time (UTC)', 'date'], ['Executed At', 'date'],
    ['Type', 'type'], ['Side', 'type'], ['Transaction Type', 'type'],
    ['Asset', 'asset'], ['Coin', 'asset'], ['Symbol', 'asset'], ['Currency', 'asset'], ['Currency Ticker', 'asset'], ['size unit', 'asset'],
    ['Amount', 'amount'], ['Quantity', 'amount'], ['Qty', 'amount'], ['Quantity Transacted', 'amount'], ['size', 'amount'],
    ['Price', 'price'], ['Unit Price', 'price'], ['Price at Transaction', 'price'], ['Rate', 'price'],
    ['Total', 'total'], ['Total (inclusive of fees and/or spread)', 'total'], ['Value', 'total'], ['Countervalue at Operation Date', 'total'],
    ['Fee', 'fee'], ['Fees and/or Spread', 'fee'], ['Operation Fees', 'fee'], ['Commission', 'fee'],
    ['Price Currency', 'quoteCurrency'], ['Quote Asset', 'quoteCurrency'], ['price/fee/total unit', 'quoteCurrency'], ['Countervalue Ticker', 'quoteCurrency'],
    ['Fee Currency', 'feeCurrency'], ['Fee Asset', 'feeCurrency'],
    ['TxID', 'txId'], ['Transaction ID', 'txId'], ['trade id', 'txId'], ['Operation Hash', 'txId'],
    ['Notes', 'notes'], ['Description', 'notes'],
  ])('guesses %s → %s', (header, role) => {
    expect(guessRole(header)).toBe(role);
  });

  it('leaves headers it has no idea about alone', () => {
    expect(guessRole('Status')).toBeUndefined();
    expect(guessRole('Account Name')).toBeUndefined();
    expect(guessRole('portfolio')).toBeUndefined();
  });
});

describe('suggestRoles', () => {
  it('suggests a role per recognisable header, in header order', () => {
    expect(suggestRoles(blank(), ['Date', 'Status', 'Coin', 'Quantity', 'Price'])).toEqual([
      { column: 'Date', role: 'date' },
      { column: 'Coin', role: 'asset' },
      { column: 'Quantity', role: 'amount' },
      { column: 'Price', role: 'price' },
    ]);
  });

  it('gives each role to its best header only (Total beats Subtotal)', () => {
    expect(asMap(blank(), ['Subtotal', 'Total (incl. fees)'])).toEqual({ 'Total (incl. fees)': 'total' });
  });

  it('breaks ties by header order', () => {
    expect(asMap(blank(), ['Countervalue at Operation Date', 'Countervalue at Export'])).toEqual({
      'Countervalue at Operation Date': 'total',
    });
  });

  it('skips columns that already have a role and roles that already have a column', () => {
    const c = setRole(blank(), 'Qty', 'amount');
    expect(asMap(c, ['Qty', 'Quantity', 'Date'])).toEqual({ Date: 'date' });
  });

  it('suggests no type column while the type is fixed', () => {
    const c: CustomImporterConfig = { ...blank(), type: { mode: 'fixed', kind: 'buy' } };
    expect(asMap(c, ['Type', 'Date'])).toEqual({ Date: 'date' });
  });

  it('never overrides a quote or fee currency the user chose', () => {
    const c: CustomImporterConfig = { ...blank(), quoteCurrency: { mode: 'fixed', value: 'EUR' }, feeCurrency: { mode: 'quote' } };
    expect(asMap(c, ['Price Currency', 'Fee Currency'])).toEqual({});
  });

  it('suggests a quote currency column over the default of reading it from the value', () => {
    expect(blank().quoteCurrency).toEqual({ mode: 'embedded' });
    expect(asMap(blank(), ['Price Currency'])).toEqual({ 'Price Currency': 'quoteCurrency' });
  });

  it.each(BUILTIN_CONFIGS.map((c) => [c.name, c] as const))('recovers the %s built-in mapping from its headers', (_, builtin) => {
    const headers = [...new Set([...builtin.requiredColumns, ...COLUMN_ROLES.map((r) => columnForRole(builtin, r)).filter((x) => x !== undefined)])];
    const applied = applySuggestions(blank(), suggestRoles(blank(), headers));
    // Every column the built-in maps; Ledger reuses its hash column as notes, and a column gets one suggestion.
    const guessable = COLUMN_ROLES.filter((r) => columnForRole(builtin, r) !== undefined)
      .filter((r) => !(r === 'notes' && builtin.columns.notes === builtin.columns.txId));
    guessable.forEach((role) => {
      expect([role, columnForRole(applied, role)]).toEqual([role, columnForRole(builtin, role)]);
    });
  });
});

describe('applySuggestions', () => {
  it('assigns every suggestion and keeps the core columns required', () => {
    const c = applySuggestions(blank(), suggestRoles(blank(), ['Date', 'Coin', 'Quantity', 'Type', 'Fee']));
    expect(c.columns).toEqual({ date: 'Date', asset: 'Coin', amount: 'Quantity', type: 'Type', fee: 'Fee' });
    expect(c.requiredColumns).toEqual(coreColumns(c));
  });
});
