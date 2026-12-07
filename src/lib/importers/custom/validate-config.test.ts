import { describe, it, expect } from 'vitest';
import { validateConfig } from '$lib/importers/custom/validate-config';
import type { CustomImporterConfig } from '$lib/types';

const valid = (): CustomImporterConfig => ({
  schemaVersion: 1,
  id: 'abc',
  name: 'My Exchange',
  header: { mode: 'skip', rows: 1 },
  requiredColumns: ['Date', 'Type', 'Asset', 'Amount'],
  delimiter: ';',
  decimalSeparator: ',',
  dateFormats: ['DD.MM.YYYY HH:mm'],
  timezone: 'local',
  columns: { date: 'Date', type: 'Type', asset: 'Asset', amount: 'Amount', total: 'Total' },
  type: { mode: 'column', rules: [{ match: 'equals', value: 'Buy', kind: 'buy' }] },
  quoteCurrency: { mode: 'fixed', value: 'EUR' },
  preprocessors: [],
});

/** The issues as `kind section: message` strings, for compact assertions. */
const issues = (config: CustomImporterConfig, taken: string[] = []) =>
  validateConfig(config, taken).map((i) => `${i.kind} ${i.section}: ${i.message}`);

describe('validateConfig', () => {
  it('accepts a valid config', () => {
    expect(validateConfig(valid(), [])).toEqual([]);
  });

  it('tags every result as an error', () => {
    expect(validateConfig({ ...valid(), name: '' }, []).every((i) => i.sev === 'error')).toBe(true);
  });

  it('reports a missing name', () => {
    expect(issues({ ...valid(), name: '  ' })).toContain('missing format: Give the importer a name.');
  });

  it('reports a name already in use, case-insensitively, as invalid', () => {
    expect(issues(valid(), ['my exchange'])).toContain(
      'invalid format: “My Exchange” is already the name of another importer. Choose another name.',
    );
  });

  it('reports unmapped date, asset and amount columns as missing', () => {
    expect(issues({ ...valid(), columns: { ...valid().columns, date: '', asset: '', amount: '' } })).toEqual(
      expect.arrayContaining([
        'missing columns: Choose the column that holds the date.',
        'missing columns: Choose the column that holds the asset.',
        'missing columns: Choose the column that holds the amount.',
      ]),
    );
  });

  it('reports a core column left out of the required columns (hand-written configs)', () => {
    expect(issues({ ...valid(), requiredColumns: ['Date', 'Type', 'Asset'] })).toContain(
      'invalid columns: Amount column “Amount” must be in every file: add it to the required columns.',
    );
  });

  it('reports a bad skip count as invalid', () => {
    expect(issues({ ...valid(), header: { mode: 'skip', rows: -1 } })).toContain('invalid format: Rows to skip must be a whole number, 0 or more.');
    expect(issues({ ...valid(), header: { mode: 'skip', rows: 1.5 } })).toContain('invalid format: Rows to skip must be a whole number, 0 or more.');
  });

  it('reports a missing date format', () => {
    expect(issues({ ...valid(), dateFormats: [] })).toContain('missing format: Pick at least one date format.');
  });

  it('reports a missing type column and an empty rule value', () => {
    expect(
      issues({
        ...valid(),
        columns: { ...valid().columns, type: undefined },
        type: { mode: 'column', rules: [{ match: 'equals', value: '', kind: 'buy' }] },
      }),
    ).toEqual(
      expect.arrayContaining([
        'missing type: Choose the column that holds the transaction type: give it the role “Type” in Columns.',
        'missing type: Every rule needs a value to match.',
      ]),
    );
  });

  it('reports no rules and no fallback', () => {
    expect(issues({ ...valid(), type: { mode: 'column', rules: [] } })).toContain(
      'missing type: Add at least one rule, or choose what happens when no rule matches.',
    );
  });

  it('reports a quote currency needed for a mapped value column', () => {
    expect(issues({ ...valid(), quoteCurrency: undefined })).toContain(
      'missing currencies: Total value is mapped, so Kryptally needs its currency. Choose where the quote currency comes from.',
    );
  });

  it('reports a fixed currency without a code and a column source without a column', () => {
    expect(issues({ ...valid(), quoteCurrency: { mode: 'fixed', value: ' ' }, feeCurrency: { mode: 'column', column: '' } })).toEqual(
      expect.arrayContaining([
        'missing currencies: Enter the quote currency code, for example EUR.',
        'missing currencies: Give one column the role “Fee currency”, or choose another source.',
      ]),
    );
  });

  it('reports unknown preprocessors and schema versions as invalid', () => {
    expect(issues({ ...valid(), preprocessors: ['nope'] })).toContain('invalid currencies: Unknown import option “nope”.');
    expect(issues({ ...valid(), schemaVersion: 2 as unknown as 1 })).toContain('invalid format: Unsupported schema version 2.');
  });
});
