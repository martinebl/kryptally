import type { CustomImporterConfig, DateFormatId } from '$lib/types';
import { DATE_FORMAT_IDS } from '$lib/types';
import type { Table } from '$lib/importers/custom/csv-table';
import { columnValues } from '$lib/importers/custom/csv-table';
import { parseDateWithFormats, readsDate } from '$lib/importers/custom/parse-date';

/** The sample's date cells that some format can read; a stray "n/a" shouldn't rule every format out. */
const readableDates = (config: CustomImporterConfig, table: Table): string[] => {
  const column = config.columns.date;
  if (!column) return [];
  return columnValues(table, column).filter((v) => v !== '' && DATE_FORMAT_IDS.some((f) => readsDate(v, f, config.timezone)));
};

const fitting = (config: CustomImporterConfig, dates: readonly string[]): DateFormatId[] =>
  dates.length === 0 ? [] : DATE_FORMAT_IDS.filter((f) => dates.every((d) => readsDate(d, f, config.timezone)));

/** Formats that read every readable date in the sample: the editor marks them with ✓. */
export const fittingDateFormats = (config: CustomImporterConfig, table: Table): DateFormatId[] =>
  fitting(config, readableDates(config, table));

/** Whether every format reads every date to the same instant; 07/03 is March or July depending on the format. */
const agree = (config: CustomImporterConfig, formats: readonly DateFormatId[], dates: readonly string[]): boolean =>
  dates.every((d) => new Set(formats.map((f) => parseDateWithFormats(d, [f], config.timezone).getTime())).size === 1);

const readByOneOf = (config: CustomImporterConfig, d: string): boolean =>
  config.dateFormats.some((f) => readsDate(d, f, config.timezone));

/** The first readable date in the sample that none of the selected formats reads. */
export const unreadDate = (config: CustomImporterConfig, table: Table): string | undefined =>
  readableDates(config, table).find((d) => !readByOneOf(config, d));

/**
 * Adds a format that reads the sample's dates when the selected ones can't read them all.
 * Only when the choice is safe: if the fitting formats disagree on a date (day or month
 * first), the user picks. Returns the same config when nothing changes.
 */
export const fitDateFormats = (config: CustomImporterConfig, table: Table): CustomImporterConfig => {
  const dates = readableDates(config, table);
  if (dates.every((d) => readByOneOf(config, d))) return config;
  const candidates = fitting(config, dates);
  return candidates.length > 0 && agree(config, candidates, dates)
    ? { ...config, dateFormats: [...config.dateFormats, candidates[0]] }
    : config;
};
