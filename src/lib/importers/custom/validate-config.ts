import type { CustomImporterConfig, FeeCurrencySource, QuoteCurrencySource } from '$lib/types';
import { DATE_FORMAT_IDS, MATCH_MODES, ROW_KINDS } from '$lib/types';
import { PREPROCESSORS } from '$lib/preprocessors';
import { ROLE_LABELS } from '$lib/importers/custom/column-roles';

/** The editor section an issue belongs to. */
export type IssueSection = 'format' | 'columns' | 'type' | 'currencies';

export interface ConfigIssue {
  /** Errors block saving; warnings never do. */
  sev: 'error' | 'warn';
  /** For errors: `missing` = not filled in yet, `invalid` = filled in but wrong. */
  kind?: 'missing' | 'invalid';
  section: IssueSection;
  /** The form field to mark, when the issue is about one. */
  field?: 'name';
  message: string;
}

const missing = (section: IssueSection, message: string): ConfigIssue => ({ sev: 'error', kind: 'missing', section, message });
const invalid = (section: IssueSection, message: string): ConfigIssue => ({ sev: 'error', kind: 'invalid', section, message });

const isBlank = (s: string | undefined): boolean => (s ?? '').trim() === '';

const checkSchema = (c: CustomImporterConfig): ConfigIssue[] =>
  c.schemaVersion === 1 ? [] : [invalid('format', `Unsupported schema version ${c.schemaVersion}.`)];

const checkName = (c: CustomImporterConfig, takenNames: readonly string[]): ConfigIssue[] => {
  if (isBlank(c.name)) return [{ ...missing('format', 'Give the importer a name.'), field: 'name' }];
  const name = c.name.trim();
  const taken = takenNames.some((n) => n.trim().toLowerCase() === name.toLowerCase());
  return taken ? [{ ...invalid('format', `“${name}” is already the name of another importer. Choose another name.`), field: 'name' }] : [];
};

const checkHeader = (c: CustomImporterConfig): ConfigIssue[] =>
  c.header.mode === 'skip' && !(Number.isInteger(c.header.rows) && c.header.rows >= 0)
    ? [invalid('format', 'Rows to skip must be a whole number, 0 or more.')]
    : [];

const CORE_COLUMNS = [
  ['date', 'Date'],
  ['asset', 'Asset'],
  ['amount', 'Amount'],
] as const;

const checkColumns = (c: CustomImporterConfig): ConfigIssue[] => {
  const unmapped = CORE_COLUMNS.filter(([key]) => isBlank(c.columns[key])).map(([, label]) =>
    missing('columns', `Choose the column that holds the ${label.toLowerCase()}.`),
  );
  // Core columns are read on every row, so a file without them can't parse.
  // The editor keeps them required; this catches hand-written configs.
  const notRequired = [
    ...CORE_COLUMNS.map(([key, label]) => [c.columns[key], label] as const),
    ...(c.type.mode === 'column' ? [[c.columns.type, 'Type'] as const] : []),
  ]
    .filter(([column]) => !isBlank(column) && !c.requiredColumns.includes(column!))
    .map(([column, label]) => invalid('columns', `${label} column “${column}” must be in every file: add it to the required columns.`));
  return [...unmapped, ...notRequired];
};

const checkDates = (c: CustomImporterConfig): ConfigIssue[] => [
  ...(c.dateFormats.length === 0 ? [missing('format', 'Pick at least one date format.')] : []),
  ...c.dateFormats.filter((f) => !DATE_FORMAT_IDS.includes(f)).map((f) => invalid('format', `Unknown date format “${f}”.`)),
];

const checkType = (c: CustomImporterConfig): ConfigIssue[] => {
  if (c.type.mode === 'fixed') {
    return ROW_KINDS.includes(c.type.kind) ? [] : [invalid('type', `Unknown transaction type “${c.type.kind}”.`)];
  }
  const { rules, fallback } = c.type;
  return [
    ...(isBlank(c.columns.type)
      ? [missing('type', 'Choose the column that holds the transaction type: give it the role “Type” in Columns.')]
      : []),
    ...(rules.length === 0 && !fallback
      ? [missing('type', 'Add at least one rule, or choose what happens when no rule matches.')]
      : []),
    ...(rules.some((rule) => isBlank(rule.value)) ? [missing('type', 'Every rule needs a value to match.')] : []),
    ...rules.flatMap((rule, i) => [
      ...(MATCH_MODES.includes(rule.match) ? [] : [invalid('type', `Rule ${i + 1} has an unknown match mode.`)]),
      ...(ROW_KINDS.includes(rule.kind) ? [] : [invalid('type', `Rule ${i + 1} has an unknown transaction type.`)]),
    ]),
    ...(fallback && !ROW_KINDS.includes(fallback) ? [invalid('type', `Unknown fallback type “${fallback}”.`)] : []),
  ];
};

const checkCurrencySource = (
  role: 'quoteCurrency' | 'feeCurrency',
  source: QuoteCurrencySource | FeeCurrencySource | undefined,
): ConfigIssue[] => {
  const label = ROLE_LABELS[role].toLowerCase();
  if (source?.mode === 'fixed' && isBlank(source.value)) {
    return [missing('currencies', `Enter the ${label} code, for example EUR.`)];
  }
  if (source?.mode === 'column' && isBlank(source.column)) {
    return [missing('currencies', `Give one column the role “${ROLE_LABELS[role]}”, or choose another source.`)];
  }
  return [];
};

const checkCurrencies = (c: CustomImporterConfig): ConfigIssue[] => {
  const valueColumn = !isBlank(c.columns.total) ? ROLE_LABELS.total : !isBlank(c.columns.price) ? ROLE_LABELS.price : undefined;
  return [
    ...(!c.quoteCurrency && valueColumn
      ? [missing('currencies', `${valueColumn} is mapped, so Kryptally needs its currency. Choose where the quote currency comes from.`)]
      : []),
    ...checkCurrencySource('quoteCurrency', c.quoteCurrency),
    ...checkCurrencySource('feeCurrency', c.feeCurrency),
  ];
};

const checkPreprocessors = (c: CustomImporterConfig): ConfigIssue[] =>
  c.preprocessors.filter((id) => !PREPROCESSORS[id]).map((id) => invalid('currencies', `Unknown import option “${id}”.`));

/** Problems that make a config unusable, each tagged with its section; empty means it can be saved. */
export function validateConfig(config: CustomImporterConfig, takenNames: readonly string[]): ConfigIssue[] {
  return [
    ...checkSchema(config),
    ...checkName(config, takenNames),
    ...checkHeader(config),
    ...checkDates(config),
    ...checkColumns(config),
    ...checkType(config),
    ...checkCurrencies(config),
    ...checkPreprocessors(config),
  ];
}
