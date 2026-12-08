import { describe, it, expect } from 'vitest';
import { emptyConfig, duplicateConfig, guessDelimiter } from '$lib/importers/custom/editor-helpers';
import type { CustomImporterConfig } from '$lib/types';

describe('emptyConfig', () => {
  it('creates a fresh draft with the given id and sensible defaults', () => {
    const c = emptyConfig('id-1');
    expect(c).toMatchObject({
      schemaVersion: 1, id: 'id-1', name: '', header: { mode: 'auto' }, delimiter: ',',
      decimalSeparator: '.', dateFormats: ['iso'], type: { mode: 'column', rules: [] }, preprocessors: [],
      // Most exports write the currency next to the number ("0.002 EUR").
      quoteCurrency: { mode: 'embedded' },
    });
  });
});

describe('duplicateConfig', () => {
  it('copies a config under a new id and a free "(copy)" name', () => {
    const source: CustomImporterConfig = { ...emptyConfig('src'), name: 'Ledger', columns: { date: 'D', asset: 'A', amount: 'Q' } };
    const copy = duplicateConfig(source, 'new-id', ['Ledger', 'Ledger (copy)']);
    expect(copy).toMatchObject({ id: 'new-id', name: 'Ledger (copy 2)', columns: { date: 'D', asset: 'A', amount: 'Q' } });
    expect(copy.columns).not.toBe(source.columns);
  });
});

describe('guessDelimiter', () => {
  it('picks the delimiter that splits lines into the most fields', () => {
    expect(guessDelimiter('Statement\nDate;Kind;Coin;Qty\n01.02.2022;Buy;BTC;1,5')).toBe(';');
    expect(guessDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(guessDelimiter('a\tb\tc\n1\t2,5\t3')).toBe('\t');
  });

  it('defaults to comma for single-column input', () => {
    expect(guessDelimiter('justone')).toBe(',');
  });
});
