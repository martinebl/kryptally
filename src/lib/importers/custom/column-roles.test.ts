import { describe, it, expect } from 'vitest';
import type { CustomImporterConfig } from '$lib/types';
import { BUILTIN_CONFIGS } from '$lib/importers/builtin';
import { emptyConfig } from '$lib/importers/custom/editor-helpers';
import {
  addColumn,
  columnForRole,
  columnRows,
  coreColumns,
  knownColumns,
  normalizeRequired,
  removeColumn,
  renameColumn,
  rolesForColumn,
  setRole,
  setTypeMode,
  suggestHeader,
  toggleRequired,
} from '$lib/importers/custom/column-roles';

const base = (): CustomImporterConfig => ({
  ...emptyConfig('x'),
  name: 'X',
  columns: { date: 'When', asset: 'Coin', amount: 'Qty', type: 'Kind', total: 'Total' },
  requiredColumns: ['When', 'Coin', 'Qty', 'Kind', 'Ref'],
  quoteCurrency: { mode: 'column', column: 'Cur' },
});

const asSet = (xs: readonly string[]) => [...new Set(xs)].sort();

describe('roles', () => {
  it('reads mapped columns, including the quote and fee currency columns', () => {
    const c = base();
    expect(columnForRole(c, 'date')).toBe('When');
    expect(columnForRole(c, 'quoteCurrency')).toBe('Cur');
    expect(columnForRole(c, 'feeCurrency')).toBeUndefined();
    expect(rolesForColumn(c, 'Cur')).toEqual(['quoteCurrency']);
  });

  it('lists every role a shared column has (Ledger maps txId and notes to one column)', () => {
    const ledger = BUILTIN_CONFIGS.find((c) => c.id === 'ledger')!;
    expect(rolesForColumn(ledger, 'Operation Hash')).toEqual(['txId', 'notes']);
  });

  it('treats the type column as core only when the type comes from a column', () => {
    expect(coreColumns(base())).toEqual(['When', 'Coin', 'Qty', 'Kind']);
    expect(coreColumns({ ...base(), type: { mode: 'fixed', kind: 'buy' } })).toEqual(['When', 'Coin', 'Qty']);
  });
});

describe('setRole', () => {
  it('moves a role to another column and moves the required lock with it', () => {
    const c = setRole(base(), 'Coin2', 'asset');
    expect(c.columns.asset).toBe('Coin2');
    expect(asSet(c.requiredColumns)).toEqual(asSet(['When', 'Coin2', 'Qty', 'Kind', 'Ref']));
  });

  it('replaces the given role on a column', () => {
    const c = setRole(base(), 'Total', 'price', 'total');
    expect(c.columns.total).toBeUndefined();
    expect(c.columns.price).toBe('Total');
  });

  it('unmaps a role and unlocks its column', () => {
    const c = setRole(base(), 'When', null, 'date');
    expect(c.columns.date).toBe('');
    expect(c.requiredColumns).not.toContain('When');
  });

  it('keeps ticked extras when roles change', () => {
    expect(setRole(base(), 'Ref', 'txId').requiredColumns).toContain('Ref');
  });

  it('sets the quote and fee currency sources to column mode', () => {
    const c = setRole(setRole(base(), 'Fee cur', 'feeCurrency'), 'Cur2', 'quoteCurrency');
    expect(c.quoteCurrency).toEqual({ mode: 'column', column: 'Cur2' });
    expect(c.feeCurrency).toEqual({ mode: 'column', column: 'Fee cur' });
  });

  it('leaves a column-mode quote source without a column when its column is unmapped', () => {
    expect(setRole(base(), 'Cur', null, 'quoteCurrency').quoteCurrency).toEqual({ mode: 'column', column: '' });
  });
});

describe('setTypeMode', () => {
  it('unlocks the type column for a fixed type and locks it again for rules', () => {
    const fixed = setTypeMode(base(), 'fixed');
    expect(fixed.type).toEqual({ mode: 'fixed', kind: 'buy' });
    expect(fixed.requiredColumns).not.toContain('Kind');
    expect(setTypeMode(fixed, 'column').requiredColumns).toContain('Kind');
  });
});

describe('extras', () => {
  it('toggles a non-core column in and out of the required columns', () => {
    expect(toggleRequired(base(), 'Ref').requiredColumns).not.toContain('Ref');
    expect(toggleRequired(base(), 'Total').requiredColumns).toContain('Total');
  });

  it('never unrequires a core column', () => {
    expect(toggleRequired(base(), 'When').requiredColumns).toContain('When');
  });

  it('adds a column as a required extra', () => {
    expect(addColumn(base(), ' Account ').requiredColumns).toContain('Account');
  });

  it('removes a column: its roles and its required mark', () => {
    const c = removeColumn(base(), 'Kind');
    expect(c.columns.type).toBeUndefined();
    expect(c.requiredColumns).not.toContain('Kind');
  });

  it('renames a column everywhere it is used, without duplicates', () => {
    const c = renameColumn(base(), 'Cur', 'Ref');
    expect(c.quoteCurrency).toEqual({ mode: 'column', column: 'Ref' });
    expect(renameColumn(base(), 'Kind', 'Ref').requiredColumns.filter((x) => x === 'Ref')).toHaveLength(1);
  });
});

describe('normalizeRequired', () => {
  it('adds core columns to the required columns', () => {
    expect(asSet(normalizeRequired({ ...base(), requiredColumns: ['Ref'] }).requiredColumns))
      .toEqual(asSet(['When', 'Coin', 'Qty', 'Kind', 'Ref']));
  });

  it.each(BUILTIN_CONFIGS.map((c) => [c.name, c] as const))('round-trips the built-in %s config unchanged', (_, config) => {
    const loaded = normalizeRequired(structuredClone(config));
    expect({ ...loaded, requiredColumns: asSet(loaded.requiredColumns) })
      .toEqual({ ...config, requiredColumns: asSet(config.requiredColumns) });
  });
});

describe('columnRows', () => {
  it('lists sample headers first, then other known columns, with their roles and marks', () => {
    const rows = columnRows(base(), ['When', 'Coin', 'Qty', 'Kind', 'Total', 'Note'], ['Ref']);
    expect(rows.map((r) => r.name)).toEqual(['When', 'Coin', 'Qty', 'Kind', 'Total', 'Note', 'Ref', 'Cur']);
    expect(rows[0]).toEqual({ name: 'When', roles: ['date'], locked: true, required: true, inSample: true });
    expect(rows[5]).toEqual({ name: 'Note', roles: [], locked: false, required: false, inSample: true });
    expect(rows[6]).toEqual({ name: 'Ref', roles: [], locked: false, required: true, inSample: false });
  });

  it('marks nothing as missing when there is no sample', () => {
    expect(columnRows(base(), [], knownColumns(base())).every((r) => r.inSample === undefined)).toBe(true);
  });
});

describe('suggestHeader', () => {
  it('suggests a sample header that starts with the same first word', () => {
    expect(suggestHeader('Account ID', ['Date', 'Account'])).toBe('Account');
    expect(suggestHeader('Ref', ['Date'])).toBeUndefined();
  });
});
