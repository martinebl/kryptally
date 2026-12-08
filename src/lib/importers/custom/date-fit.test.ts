import { describe, it, expect } from 'vitest';
import type { CustomImporterConfig } from '$lib/types';
import { emptyConfig } from '$lib/importers/custom/editor-helpers';
import { fitDateFormats as fitTable, fittingDateFormats as fittingIn } from '$lib/importers/custom/date-fit';
import { analyzeSample } from '$lib/importers/custom/sample-preview';

const config = (over: Partial<CustomImporterConfig> = {}): CustomImporterConfig => ({
  ...emptyConfig('d'),
  columns: { date: 'When', asset: 'Coin', amount: 'Qty' },
  requiredColumns: ['When', 'Coin', 'Qty'],
  ...over,
});

const fittingDateFormats = (c: CustomImporterConfig, sample: string) => fittingIn(c, analyzeSample(c, sample).table);
const fitDateFormats = (c: CustomImporterConfig, sample: string) => fitTable(c, analyzeSample(c, sample).table);

const csv = (...dates: string[]) => ['When,Coin,Qty', ...dates.map((d) => `${d},BTC,1`)].join('\n');

describe('fittingDateFormats', () => {
  it('lists the formats that read every date in the sample', () => {
    // 07/03 alone fits both orders; 19/11 rules out month-first.
    expect(fittingDateFormats(config(), csv('07/03/2024 10:15', '19/11/2024 08:02'))).toEqual(['DD/MM/YYYY HH:mm']);
  });

  it('ignores dates no format can read, so one bad row does not hide every match', () => {
    expect(fittingDateFormats(config(), csv('19/11/2024 08:02', 'n/a'))).toEqual(['DD/MM/YYYY HH:mm']);
  });

  it('is empty without a date column or dates', () => {
    expect(fittingDateFormats(config({ columns: { date: '', asset: 'Coin', amount: 'Qty' } }), csv('19/11/2024 08:02'))).toEqual([]);
    expect(fittingDateFormats(config(), csv())).toEqual([]);
  });
});

describe('fitDateFormats', () => {
  it('selects the one format that reads the sample when the selected ones do not', () => {
    expect(fitDateFormats(config(), csv('19/11/2024 08:02')).dateFormats).toEqual(['iso', 'DD/MM/YYYY HH:mm']);
  });

  it('keeps the selection when it already reads every date', () => {
    const c = config({ dateFormats: ['iso'] });
    expect(fitDateFormats(c, csv('2024-11-19T08:02:00Z'))).toBe(c);
  });

  it('picks the first fitting format when all of them read the dates the same way', () => {
    // Both the ISO and the space-separated format read this to the same instant.
    const fitted = fitDateFormats(config({ dateFormats: ['unix-s'] }), csv('2024-11-19 08:02:00'));
    expect(fitted.dateFormats).toHaveLength(2);
    expect(fitted.dateFormats[0]).toBe('unix-s');
  });

  it('leaves the choice to the user when the dates read differently per format (day or month first)', () => {
    const c = config();
    expect(fitDateFormats(c, csv('07/03/2024 10:15', '05/04/2024 11:00'))).toBe(c);
  });

  it('leaves the config alone when nothing reads the dates', () => {
    const c = config();
    expect(fitDateFormats(c, csv('yesterday'))).toBe(c);
  });
});
