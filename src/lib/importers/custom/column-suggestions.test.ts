import { describe, it, expect } from 'vitest';
import type { CustomImporterConfig } from '$lib/types';
import { BUILTIN_CONFIGS } from '$lib/importers/builtin';
import { emptyConfig } from '$lib/importers/custom/editor-helpers';
import { columnForRole, COLUMN_ROLES, coreColumns, setRole } from '$lib/importers/custom/column-roles';
import { applySuggestions, guessRole, suggestHeader, suggestRoles } from '$lib/importers/custom/column-suggestions';

const blank = (): CustomImporterConfig => emptyConfig('x');

const asMap = (c: CustomImporterConfig, headers: string[]) =>
  Object.fromEntries(suggestRoles(c, headers).map((s) => [s.column, s.role]));

describe('guessRole', () => {
  // Guesses that worked before the matching was reworked: they must keep working.
  it.each([
    ['Date', 'date'], ['Timestamp', 'date'], ['created_at', 'date'], ['Created At', 'date'], ['Operation Date', 'date'],
    ['Time (UTC)', 'date'], ['UTC_Time', 'date'], ['Executed At', 'date'], ['Date (UTC)', 'date'],
    ['Type', 'type'], ['Side', 'type'], ['Transaction Type', 'type'], ['Order Type', 'type'], ['Operation', 'type'],
    ['Asset', 'asset'], ['Coin', 'asset'], ['Symbol', 'asset'], ['Currency', 'asset'], ['Currency Ticker', 'asset'],
    ['size unit', 'asset'], ['Base Asset', 'asset'], ['Token', 'asset'],
    ['Amount', 'amount'], ['Quantity', 'amount'], ['Qty', 'amount'], ['Quantity Transacted', 'amount'], ['size', 'amount'],
    ['Net Amount', 'amount'], ['Crypto Amount', 'amount'], ['Amount (EUR)', 'amount'], ['Volume', 'amount'],
    ['Price', 'price'], ['Unit Price', 'price'], ['Price at Transaction', 'price'], ['Rate', 'price'], ['Price (EUR)', 'price'],
    ['Total', 'total'], ['Total (inclusive of fees and/or spread)', 'total'], ['Value', 'total'], ['Subtotal', 'total'],
    ['Countervalue at Operation Date', 'total'], ['Countervalue at CSV Export', 'total'], ['Proceeds', 'total'], ['Cost', 'total'],
    ['Fee', 'fee'], ['Fees', 'fee'], ['Fees and/or Spread', 'fee'], ['Operation Fees', 'fee'], ['Commission', 'fee'],
    ['Fee Amount', 'fee'], ['Network Fee', 'fee'],
    ['Price Currency', 'quoteCurrency'], ['Quote Asset', 'quoteCurrency'], ['Quote', 'quoteCurrency'], ['Fiat Currency', 'quoteCurrency'],
    ['price/fee/total unit', 'quoteCurrency'], ['Countervalue Ticker', 'quoteCurrency'],
    ['Fee Currency', 'feeCurrency'], ['Fee Asset', 'feeCurrency'],
    ['TxID', 'txId'], ['Transaction ID', 'txId'], ['trade id', 'txId'], ['Order ID', 'txId'], ['ID', 'txId'],
    ['Operation Hash', 'txId'], ['Transaction Hash', 'txId'], ['Reference', 'txId'],
    ['Notes', 'notes'], ['Note', 'notes'], ['Comment', 'notes'], ['Description', 'notes'], ['Memo', 'notes'],
  ])('guesses %s → %s', (header, role) => {
    expect(guessRole(header)).toBe(role);
  });

  // Guesses that used to be wrong or missing.
  it.each([
    // "executed"/"filled" only mean a date when the header is about a time.
    ['Executed Price', 'price'], ['Filled Qty', 'amount'], ['Filled Amount', 'amount'], ['Filled At', 'date'], ['Settled On', 'date'],
    // What a header ends with names the thing; what it starts with may only qualify it.
    ['Value Date', 'date'], ['Trade Time', 'date'], ['Total Fee', 'fee'], ['Total Fees', 'fee'],
    ['Coin Amount', 'amount'], ['Token Amount', 'amount'], ['Avg. Price', 'price'], ['Average Price', 'price'],
    ['Commission Asset', 'feeCurrency'], ['Commission Currency', 'feeCurrency'],
    // Text in brackets only qualifies the name (a unit, a time zone, a note).
    ['Total (incl. fees)', 'total'], ['Fee (EUR)', 'fee'], ['Amount (BTC)', 'amount'], ['Value (EUR)', 'total'],
    // camelCase headers from API-style exports.
    ['createdAt', 'date'], ['tradeTime', 'date'], ['orderId', 'txId'], ['feeCurrency', 'feeCurrency'], ['quoteAsset', 'quoteCurrency'],
    ['baseAsset', 'asset'], ['executedQty', 'amount'],
  ])('guesses %s → %s', (header, role) => {
    expect(guessRole(header)).toBe(role);
  });

  it('leaves headers it has no idea about alone', () => {
    ['Status', 'Account Name', 'Account ID', 'portfolio', 'Pair', 'Market', 'Product', 'Label', 'Balance'].forEach((h) => {
      expect([h, guessRole(h)]).toEqual([h, undefined]);
    });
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

  it('prefers a header that is exactly the keyword over one that only ends with it', () => {
    expect(asMap(blank(), ['Value Date', 'Date'])).toEqual({ Date: 'date' });
    expect(asMap(blank(), ['Total Fee', 'Fee'])).toEqual({ Fee: 'fee' });
    expect(asMap(blank(), ['Avg. Price', 'Price'])).toEqual({ Price: 'price' });
    expect(asMap(blank(), ['Coin Amount', 'Amount'])).toEqual({ Amount: 'amount' });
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

describe('suggestHeader', () => {
  it('offers an unused sample header whose name suggests the missing column’s role', () => {
    const c = setRole(blank(), 'Quantity', 'amount');
    expect(suggestHeader(c, 'Quantity', ['Date', 'Qty'])).toBe('Qty');
  });

  it('prefers the role over a shared first word ("Fee Asset", not "Fee", for a fee currency)', () => {
    const c = setRole(blank(), 'Fee Currency', 'feeCurrency');
    expect(suggestHeader(c, 'Fee Currency', ['Fee', 'Fee Asset'])).toBe('Fee Asset');
  });

  it('falls back to a header that starts with the same first word', () => {
    expect(suggestHeader(blank(), 'Account ID', ['Date', 'Account'])).toBe('Account');
    expect(suggestHeader(blank(), 'Ref', ['Date'])).toBeUndefined();
  });

  it('never offers a header that already has a role', () => {
    const c = setRole(setRole(blank(), 'Quantity', 'amount'), 'Qty', 'notes');
    expect(suggestHeader(c, 'Quantity', ['Qty'])).toBeUndefined();
  });
});
