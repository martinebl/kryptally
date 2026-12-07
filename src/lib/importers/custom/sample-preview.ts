import type BigNumber from 'bignumber.js';
import type { CustomImporterConfig, DateFormatId, RowKind, Transaction } from '$lib/types';
import { DATE_FORMAT_IDS } from '$lib/types';
import { isIsoFiat } from '$lib/converters/fiat-currencies';
import type { Table } from '$lib/importers/custom/csv-table';
import { readHeaders, readTable } from '$lib/importers/custom/csv-table';
import { createCustomImporter } from '$lib/importers/custom/create-custom-importer';
import { mapRow, resolveRowKind } from '$lib/importers/custom/row-to-transaction';
import { readsDate } from '$lib/importers/custom/parse-date';
import type { ColumnRole } from '$lib/importers/custom/column-roles';
import { COLUMN_ROLES, columnForRole, coreColumns } from '$lib/importers/custom/column-roles';
import { typeValueStats } from '$lib/importers/custom/type-rules';
import type { ConfigIssue } from '$lib/importers/custom/validate-config';

/** A loaded sample as the editor sees it. Only ever held in memory. */
export interface SampleAnalysis {
  /** The sample's header row, found without the draft's extra columns so a missing one can't hide it. */
  headers: string[];
  /** Rows read at the header the core columns locate. */
  table: Table;
}

export const analyzeSample = (config: CustomImporterConfig, csv: string): SampleAnalysis => {
  const headers = readHeaders(csv, { ...config, requiredColumns: [] });
  const locators = coreColumns(config).filter((c) => headers.includes(c));
  return { headers, table: readTable(csv, { ...config, requiredColumns: locators }) };
};

/** 1-based file line of data row `index`. */
const fileLine = (table: Table, index: number): number => table.headerLine + index + 2;

export type RowOutcome =
  | { status: 'ok'; kind: Exclude<RowKind, 'ignore'>; tx: Transaction }
  | { status: 'ignored' }
  /** No rule matches the type value and there is no fallback: the import stops here. */
  | { status: 'no-rule'; value: string }
  | { status: 'error'; message: string };

export interface PreviewRow {
  line: number;
  outcome: RowOutcome;
}

const errorMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const outcomeFor = (config: CustomImporterConfig, row: Record<string, string>, index: number): RowOutcome => {
  const kind = resolveRowKind(config, row);
  if (kind === undefined) return { status: 'no-rule', value: (row[config.columns.type ?? ''] ?? '').trim() };
  if (kind === 'ignore') return { status: 'ignored' };
  try {
    const tx = mapRow(config, row, index);
    return tx ? { status: 'ok', kind, tx } : { status: 'ignored' };
  } catch (e) {
    return { status: 'error', message: errorMessage(e) };
  }
};

/** Every row of the sample mapped with the engine; a failing row stays in place with its reason. */
export const previewRows = (config: CustomImporterConfig, table: Table): PreviewRow[] =>
  table.rows.map((row, i) => ({ line: fileLine(table, i), outcome: outcomeFor(config, row, i) }));

export interface PreviewSummary {
  rows: number;
  transactions: number;
  ignored: number;
  /** Where a real import would stop, if anywhere. */
  firstFailureLine: number | undefined;
}

export const summarizePreview = (rows: readonly PreviewRow[]): PreviewSummary => ({
  rows: rows.length,
  transactions: rows.filter((r) => r.outcome.status === 'ok').length,
  ignored: rows.filter((r) => r.outcome.status === 'ignored').length,
  firstFailureLine: rows.find((r) => r.outcome.status === 'no-rule' || r.outcome.status === 'error')?.line,
});

export interface WorkedExample {
  line: number;
  /** What the example demonstrates. */
  reason: 'priced' | 'fee-without-quote' | 'crypto-quote';
  kind: Exclude<RowKind, 'ignore'>;
  asset: string;
  amount: BigNumber;
  value?: BigNumber;
  quote?: string;
  fee?: BigNumber;
  feeAsset?: string;
}

/** The row's own asset leg: the received side for inbound rows, else the sent side. */
const assetLeg = (kind: RowKind, tx: Transaction) => {
  const inbound = ['buy', 'transfer-in', 'staking', 'mining', 'airdrop'].includes(kind) || (kind === 'transfer-by-sign' && !tx.fromAsset);
  return inbound ? { asset: tx.toAsset, amount: tx.toAmount } : { asset: tx.fromAsset, amount: tx.fromAmount };
};

const toExample = (line: number, reason: WorkedExample['reason'], kind: Exclude<RowKind, 'ignore'>, tx: Transaction): WorkedExample => {
  const { asset, amount } = assetLeg(kind, tx);
  return {
    line, reason, kind, asset: asset ?? '', amount: amount!,
    value: tx.fiatValue, quote: tx.fiatCurrency, fee: tx.feeAmount, feeAsset: tx.feeAsset,
  };
};

const EXAMPLE_PICKS: readonly [WorkedExample['reason'], (tx: Transaction, asset: string | undefined) => boolean][] = [
  ['priced', (tx) => tx.fiatValue !== undefined && tx.fiatCurrency !== undefined],
  ['fee-without-quote', (tx, asset) => tx.feeAmount !== undefined && tx.fiatCurrency === undefined && tx.feeAsset === asset],
  ['crypto-quote', (tx) => tx.type === 'trade' && tx.fiatCurrency !== undefined && !isIsoFiat(tx.fiatCurrency)],
];

/** Sample rows that show how the currency settings read real data, picked by what they show. */
export const workedExamples = (rows: readonly PreviewRow[]): WorkedExample[] => {
  const mapped = rows.flatMap((r) => (r.outcome.status === 'ok' ? [{ line: r.line, kind: r.outcome.kind, tx: r.outcome.tx }] : []));
  return EXAMPLE_PICKS.flatMap(([reason, pick]) => {
    const found = mapped.find(({ kind, tx }) => pick(tx, assetLeg(kind, tx).asset));
    return found ? [toExample(found.line, reason, found.kind, found.tx)] : [];
  });
};

export interface Detection {
  recognised: boolean;
  /** Required columns the sample lacks. */
  missing: string[];
}

/** Whether the Import page would pick this importer for the sample. */
export const detectSample = (config: CustomImporterConfig, csv: string): Detection => {
  const recognised = createCustomImporter(config).detect(csv);
  const headers = readHeaders(csv, { ...config, requiredColumns: [] });
  return { recognised, missing: recognised ? [] : config.requiredColumns.filter((c) => !headers.includes(c)) };
};

const firstDateValue = (config: CustomImporterConfig, table: Table): string | undefined =>
  table.rows.map((r) => (r[config.columns.date] ?? '').trim()).find((v) => v !== '');

/** Date formats that read the first date in the sample. */
export const datesReadBy = (config: CustomImporterConfig, analysis: SampleAnalysis): DateFormatId[] => {
  const raw = firstDateValue(config, analysis.table);
  return raw === undefined ? [] : DATE_FORMAT_IDS.filter((f) => readsDate(raw, f, config.timezone));
};

const ROLE_NOUNS: Record<ColumnRole, string> = {
  date: 'date', asset: 'asset', amount: 'amount', type: 'type', total: 'total value', price: 'unit price', fee: 'fee',
  quoteCurrency: 'quote currency', feeCurrency: 'fee currency', txId: 'transaction id', notes: 'notes',
};

const warn = (section: ConfigIssue['section'], message: string): ConfigIssue => ({ sev: 'warn', section, message });

const columnWarnings = (config: CustomImporterConfig, headers: readonly string[]): ConfigIssue[] => {
  const absent = (c: string) => !headers.includes(c);
  const required = config.requiredColumns.filter(absent).map((c) =>
    warn('columns', `“${c}” must be in every file, but your sample doesn’t have it, so files like this one won’t be recognised.`),
  );
  const mapped = COLUMN_ROLES.flatMap((role) => {
    const c = columnForRole(config, role);
    return c && absent(c) && !config.requiredColumns.includes(c)
      ? [warn('columns', `“${c}” isn’t in your sample, so its ${ROLE_NOUNS[role]} values will be blank.`)]
      : [];
  });
  return [...required, ...mapped];
};

const typeWarnings = (config: CustomImporterConfig, table: Table): ConfigIssue[] => {
  const column = config.columns.type;
  if (config.type.mode !== 'column' || !column || !table.headers.includes(column)) return [];
  const { rules, fallback } = config.type;
  const stats = typeValueStats(table.rows.map((r) => r[column] ?? ''), rules, fallback, fileLine(table, 0));
  const unmatched = stats.values.filter((v) => v.kind === undefined);
  if (unmatched.length === 0) return [];
  const n = unmatched.length;
  const firstLine = Math.min(...unmatched.map((v) => v.firstLine));
  const list = unmatched.map((v) => `“${v.value}”`).join(', ');
  return [warn('type', `${n} type value${n > 1 ? 's' : ''} in your sample ${n > 1 ? 'have' : 'has'} no rule (${list}). The import would stop at line ${firstLine}.`)];
};

const dateWarnings = (config: CustomImporterConfig, analysis: SampleAnalysis): ConfigIssue[] => {
  const raw = firstDateValue(config, analysis.table);
  if (raw === undefined || config.dateFormats.length === 0) return [];
  const reads = datesReadBy(config, analysis);
  return config.dateFormats.some((f) => reads.includes(f))
    ? []
    : [warn('format', `None of the selected date formats can read the dates in your sample, such as ${raw}.`)];
};

/** A row that can't be read (a date or number the format settings don't fit). Type mismatches are reported separately. */
const rowWarnings = (config: CustomImporterConfig, table: Table): ConfigIssue[] => {
  const failed = previewRows(config, table).find((r) => r.outcome.status === 'error');
  return failed?.outcome.status === 'error'
    ? [warn('format', `Line ${failed.line} can’t be read: ${failed.outcome.message}. The import would stop there.`)]
    : [];
};

/** Things that look wrong against the loaded sample. They never block saving: other files may differ. */
export const sampleWarnings = (config: CustomImporterConfig, analysis: SampleAnalysis): ConfigIssue[] => [
  ...dateWarnings(config, analysis),
  ...rowWarnings(config, analysis.table),
  ...columnWarnings(config, analysis.headers),
  ...typeWarnings(config, analysis.table),
];
