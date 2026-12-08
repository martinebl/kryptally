import type { CustomImporterConfig } from '$lib/types';

/** A blank draft for the importer editor. */
export const emptyConfig = (id: string): CustomImporterConfig => ({
  schemaVersion: 1,
  id,
  name: '',
  header: { mode: 'auto' },
  requiredColumns: [],
  delimiter: ',',
  decimalSeparator: '.',
  dateFormats: ['iso'],
  timezone: 'utc',
  columns: { date: '', asset: '', amount: '' },
  type: { mode: 'column', rules: [] },
  // Most exports write the currency next to the number ("0.002 EUR"); a plain number gets a warning.
  quoteCurrency: { mode: 'embedded' },
  preprocessors: [],
});

const DELIMITER_CANDIDATES: readonly CustomImporterConfig['delimiter'][] = [',', ';', '\t'];

const SNIFF_LINES = 25;

/** Picks the delimiter that yields the widest line among the first few (header rows are wide, preambles narrow). */
export const guessDelimiter = (csv: string): CustomImporterConfig['delimiter'] => {
  const lines = csv.split(/\r?\n/).slice(0, SNIFF_LINES);
  const widest = (d: string) => Math.max(0, ...lines.map((l) => l.split(d).length));
  return DELIMITER_CANDIDATES.reduce((best, d) => (widest(d) > widest(best) ? d : best));
};

const freeName = (base: string, takenNames: readonly string[]): string => {
  const taken = new Set(takenNames.map((n) => n.toLowerCase()));
  const candidates = [`${base} (copy)`, ...Array.from({ length: 98 }, (_, i) => `${base} (copy ${i + 2})`)];
  return candidates.find((c) => !taken.has(c.toLowerCase())) ?? `${base} (copy ${Date.now()})`;
};

/** Deep-copies a config (e.g. a built-in) into an editable user config. */
export const duplicateConfig = (
  source: CustomImporterConfig,
  id: string,
  takenNames: readonly string[],
): CustomImporterConfig => ({
  ...structuredClone(source),
  id,
  name: freeName(source.name, takenNames),
});
