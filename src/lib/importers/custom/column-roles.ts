import type { ColumnMapping, CustomImporterConfig, RowTypeConfig } from '$lib/types';

/**
 * The editor's view of a config: each column in the file has roles, and
 * `requiredColumns` is always the core-mapped columns plus ticked extras.
 * Every edit here is a pure `config → config` function that keeps that true.
 */
export type ColumnRole = keyof ColumnMapping | 'quoteCurrency' | 'feeCurrency';

export const COLUMN_ROLES: readonly ColumnRole[] = [
  'date', 'asset', 'amount', 'type', 'total', 'price', 'fee', 'quoteCurrency', 'feeCurrency', 'txId', 'notes',
];

/** Mapping keys that must be strings (never undefined) in `ColumnMapping`. */
const MANDATORY_KEYS: ReadonlySet<ColumnRole> = new Set(['date', 'asset', 'amount']);

const blankToUndefined = (s: string | undefined): string | undefined => (s && s.trim() !== '' ? s : undefined);

const unique = (xs: readonly string[]): string[] => [...new Set(xs)];

export const columnForRole = (c: CustomImporterConfig, role: ColumnRole): string | undefined => {
  if (role === 'quoteCurrency') return c.quoteCurrency?.mode === 'column' ? blankToUndefined(c.quoteCurrency.column) : undefined;
  if (role === 'feeCurrency') return c.feeCurrency?.mode === 'column' ? blankToUndefined(c.feeCurrency.column) : undefined;
  return blankToUndefined(c.columns[role]);
};

export const rolesForColumn = (c: CustomImporterConfig, column: string): ColumnRole[] =>
  COLUMN_ROLES.filter((role) => columnForRole(c, role) === column);

/** Roles whose column every file must have: the row can't be read without them. */
export const coreRoles = (c: CustomImporterConfig): ColumnRole[] =>
  ['date', 'asset', 'amount', ...(c.type.mode === 'column' ? ['type' as const] : [])];

export const coreColumns = (c: CustomImporterConfig): string[] =>
  unique(coreRoles(c).map((role) => columnForRole(c, role)).filter((col): col is string => col !== undefined));

/** Required columns the user ticked, beyond the core ones. */
export const extraColumns = (c: CustomImporterConfig): string[] => {
  const core = new Set(coreColumns(c));
  return c.requiredColumns.filter((col) => !core.has(col));
};

const withExtras = (c: CustomImporterConfig, extras: readonly string[]): CustomImporterConfig => ({
  ...c,
  requiredColumns: unique([...coreColumns(c), ...extras]),
});

/** Re-derives `requiredColumns` after an edit: the new core plus the extras from before it. */
const afterEdit = (before: CustomImporterConfig, after: CustomImporterConfig): CustomImporterConfig =>
  withExtras(after, extraColumns(before));

/** Makes a loaded config obey the invariant (a hand-written one may leave a core column out). */
export const normalizeRequired = (c: CustomImporterConfig): CustomImporterConfig => {
  const core = new Set(coreColumns(c));
  return { ...c, requiredColumns: unique([...c.requiredColumns, ...[...core].filter((col) => !c.requiredColumns.includes(col))]) };
};

const assign = (c: CustomImporterConfig, role: ColumnRole, column: string | undefined): CustomImporterConfig => {
  if (role === 'quoteCurrency') return { ...c, quoteCurrency: { mode: 'column', column: column ?? '' } };
  if (role === 'feeCurrency') return { ...c, feeCurrency: { mode: 'column', column: column ?? '' } };
  if (column === undefined && !MANDATORY_KEYS.has(role)) {
    const { [role]: _removed, ...rest } = c.columns;
    return { ...c, columns: rest as ColumnMapping };
  }
  return { ...c, columns: { ...c.columns, [role]: column ?? '' } };
};

const unassignFrom = (c: CustomImporterConfig, role: ColumnRole, column: string): CustomImporterConfig =>
  columnForRole(c, role) === column ? assign(c, role, undefined) : c;

/**
 * Gives `column` the role `role` (taking it from whichever column had it),
 * after removing `replacing` from it. `role: null` only removes.
 */
export const setRole = (
  c: CustomImporterConfig,
  column: string,
  role: ColumnRole | null,
  replacing?: ColumnRole,
): CustomImporterConfig => {
  const cleared = replacing ? unassignFrom(c, replacing, column) : c;
  return afterEdit(c, role ? assign(cleared, role, column) : cleared);
};

/** Replaces the type source; the type column is locked only while the type comes from it. */
export const setTypeConfig = (c: CustomImporterConfig, type: RowTypeConfig): CustomImporterConfig => afterEdit(c, { ...c, type });

export const setTypeMode = (c: CustomImporterConfig, mode: RowTypeConfig['mode']): CustomImporterConfig =>
  c.type.mode === mode
    ? c
    : setTypeConfig(c, mode === 'fixed' ? { mode: 'fixed', kind: 'buy' } : { mode: 'column', rules: [] });

/** Ticks or unticks a non-core column as identifying the format. Core columns stay required. */
export const toggleRequired = (c: CustomImporterConfig, column: string): CustomImporterConfig => {
  if (coreColumns(c).includes(column)) return c;
  const extras = extraColumns(c);
  return withExtras(c, extras.includes(column) ? extras.filter((x) => x !== column) : [...extras, column]);
};

/** Adds a column by its exact header name, as a required extra. */
export const addColumn = (c: CustomImporterConfig, name: string): CustomImporterConfig => {
  const column = name.trim();
  return column === '' ? c : withExtras(c, unique([...extraColumns(c), column]));
};

/** Drops every role a column has and its required mark. */
export const removeColumn = (c: CustomImporterConfig, column: string): CustomImporterConfig => {
  const unmapped = rolesForColumn(c, column).reduce((acc, role) => assign(acc, role, undefined), c);
  return withExtras(unmapped, extraColumns(c).filter((x) => x !== column));
};

/** Points every use of `from` at `to` instead. */
export const renameColumn = (c: CustomImporterConfig, from: string, to: string): CustomImporterConfig => {
  const moved = rolesForColumn(c, from).reduce((acc, role) => assign(acc, role, to), c);
  return withExtras(moved, unique(extraColumns(c).map((x) => (x === from ? to : x))));
};

/** Columns a config names: mapped ones, then required ones. Lists a saved importer's columns without a sample. */
export const knownColumns = (c: CustomImporterConfig): string[] =>
  unique([
    ...COLUMN_ROLES.map((role) => columnForRole(c, role)).filter((col): col is string => col !== undefined),
    ...c.requiredColumns,
  ]);

export interface ColumnRow {
  name: string;
  roles: ColumnRole[];
  /** Holds a core role, so it is always required. */
  locked: boolean;
  required: boolean;
  /** Whether the loaded sample has this column; undefined without a sample. */
  inSample: boolean | undefined;
}

/** One row per column: the sample's headers, then listed columns, then anything else the config names. */
export const columnRows = (
  c: CustomImporterConfig,
  sampleHeaders: readonly string[],
  listed: readonly string[],
): ColumnRow[] => {
  const core = new Set(coreColumns(c));
  const inSample = new Set(sampleHeaders);
  const hasSample = sampleHeaders.length > 0;
  return unique([...sampleHeaders, ...listed, ...knownColumns(c)]).map((name) => ({
    name,
    roles: rolesForColumn(c, name),
    locked: core.has(name),
    required: c.requiredColumns.includes(name),
    inSample: hasSample ? inSample.has(name) : undefined,
  }));
};

/** A sample header that starts with the column's first word, as a likely fix for a typo or renamed header. */
export const suggestHeader = (column: string, sampleHeaders: readonly string[]): string | undefined => {
  const firstWord = column.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return firstWord === ''
    ? undefined
    : sampleHeaders.find((h) => h !== column && h.toLowerCase().startsWith(firstWord));
};
