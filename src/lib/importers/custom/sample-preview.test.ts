import { describe, it, expect } from 'vitest';
import type { CustomImporterConfig } from '$lib/types';
import { emptyConfig } from '$lib/importers/custom/editor-helpers';
import { addColumn } from '$lib/importers/custom/column-roles';
import {
  analyzeSample,
  datesReadBy,
  detectSample,
  previewRows,
  sampleTypeStats,
  sampleWarnings,
  summarizePreview,
  workedExamples,
} from '$lib/importers/custom/sample-preview';

const CSV = [
  'Account statement',
  'Date;Kind;Coin;Qty;Total;Cur;Fee;Ref',
  '2023-04-11 09:14:02;Buy;BTC;0,25;6100,50;EUR;3,10;R1',
  '2023-05-02 17:40:11;Withdrawal;BTC;0,1;;;0,0004;R2',
  '2023-05-20 08:00:00;Staking reward;ETH;0,003;;;0;R3',
  '2023-06-01 12:00:00;Buy;ETH;1,5;0,09;BTC;0;R4',
  '2023-06-02 12:00:00;Ignore me;ETH;1;;;;R5',
  'bad-date;Buy;BTC;1;10;EUR;0;R6',
].join('\n');

const config = (): CustomImporterConfig => ({
  ...emptyConfig('s'),
  name: 'Sample X',
  delimiter: ';',
  decimalSeparator: ',',
  dateFormats: ['YYYY-MM-DD HH:mm:ss'],
  requiredColumns: ['Date', 'Kind', 'Coin', 'Qty', 'Ref'],
  columns: { date: 'Date', type: 'Kind', asset: 'Coin', amount: 'Qty', total: 'Total', fee: 'Fee' },
  type: {
    mode: 'column',
    rules: [
      { match: 'equals', value: 'buy', kind: 'buy' },
      { match: 'equals', value: 'withdrawal', kind: 'transfer-out' },
      { match: 'equals', value: 'ignore me', kind: 'ignore' },
    ],
  },
  quoteCurrency: { mode: 'column', column: 'Cur' },
});

const rowsFor = (c: CustomImporterConfig) => previewRows(c, analyzeSample(c, CSV).table);

describe('analyzeSample', () => {
  it('finds the header row and its file line, ignoring the preamble', () => {
    const a = analyzeSample(config(), CSV);
    expect(a.headers).toEqual(['Date', 'Kind', 'Coin', 'Qty', 'Total', 'Cur', 'Fee', 'Ref']);
    expect(a.table.headerLine).toBe(1);
  });

  it('still finds the header when a required extra column is not in the sample', () => {
    const a = analyzeSample(addColumn(config(), 'Account'), CSV);
    expect(a.table.headers).toContain('Coin');
  });
});

describe('previewRows', () => {
  it('keeps every row, with failing and ignored rows in place and file line numbers', () => {
    const rows = rowsFor(config());
    expect(rows.map((r) => [r.line, r.outcome.status])).toEqual([
      [3, 'ok'], [4, 'ok'], [5, 'no-rule'], [6, 'ok'], [7, 'ignored'], [8, 'error'],
    ]);
    expect(rows[2].outcome).toEqual({ status: 'no-rule', value: 'Staking reward' });
    expect(rows[5].outcome).toMatchObject({ status: 'error', message: expect.stringMatching(/Unrecognized date "bad-date"/) });
  });

  it('maps rows with the engine', () => {
    const outcome = rowsFor(config())[0].outcome;
    expect(outcome.status === 'ok' && outcome.tx).toMatchObject({ type: 'buy', toAsset: 'BTC', fromAsset: 'EUR', feeAsset: 'EUR' });
  });
});

describe('summarizePreview', () => {
  it('counts transactions, ignored rows and the first failing line', () => {
    expect(summarizePreview(rowsFor(config()))).toMatchObject({ rows: 6, transactions: 3, ignored: 1, firstFailureLine: 5 });
  });
});

describe('workedExamples', () => {
  it('picks rows by what they show: a priced row, a fee without a quote, a crypto quote', () => {
    const examples = workedExamples(rowsFor(config()));
    expect(examples.map((e) => [e.line, e.reason])).toEqual([[3, 'priced'], [4, 'fee-without-quote'], [6, 'crypto-quote']]);
    expect(examples[0]).toMatchObject({ kind: 'buy', asset: 'BTC', quote: 'EUR', feeAsset: 'EUR' });
    expect(examples[0].amount.toFixed()).toBe('0.25');
    expect(examples[0].value?.toFixed()).toBe('6100.5');
    expect(examples[1]).toMatchObject({ kind: 'transfer-out', asset: 'BTC', quote: undefined, feeAsset: 'BTC' });
  });

  it('shows only the examples the sample has', () => {
    const noValues: CustomImporterConfig = { ...config(), columns: { ...config().columns, total: undefined, fee: undefined } };
    expect(workedExamples(rowsFor(noValues))).toEqual([]);
  });
});

describe('detectSample', () => {
  it('recognises a sample that has every required column', () => {
    expect(detectSample(config(), CSV)).toEqual({ recognised: true, missing: [] });
  });

  it('names the required columns the sample lacks', () => {
    expect(detectSample(addColumn(config(), 'Account'), CSV)).toEqual({ recognised: false, missing: ['Account'] });
  });
});

describe('datesReadBy', () => {
  it('lists the formats that read the dates in the sample', () => {
    const formats = datesReadBy(config(), analyzeSample(config(), CSV));
    expect(formats).toContain('YYYY-MM-DD HH:mm:ss');
    expect(formats).not.toContain('DD.MM.YYYY HH:mm');
  });
});

describe('sampleTypeStats', () => {
  it('counts the sample’s type values and what they resolve to', () => {
    const stats = sampleTypeStats(config(), analyzeSample(config(), CSV).table);
    expect(stats?.values.find((v) => v.value === 'Buy')).toMatchObject({ count: 3, kind: 'buy', firstLine: 3 });
  });

  it('is undefined when the type is fixed or its column is not in the sample', () => {
    const fixed: CustomImporterConfig = { ...config(), type: { mode: 'fixed', kind: 'buy' } };
    expect(sampleTypeStats(fixed, analyzeSample(fixed, CSV).table)).toBeUndefined();
    const elsewhere: CustomImporterConfig = { ...config(), columns: { ...config().columns, type: 'Side' } };
    expect(sampleTypeStats(elsewhere, analyzeSample(elsewhere, CSV).table)).toBeUndefined();
  });
});

describe('sampleWarnings', () => {
  const warningsFor = (c: CustomImporterConfig) => {
    const analysis = analyzeSample(c, CSV);
    return sampleWarnings(c, analysis).map((w) => `${w.sev} ${w.section}: ${w.message}`);
  };

  it('warns about a required column the sample lacks', () => {
    expect(warningsFor(addColumn(config(), 'Account'))).toContain(
      'warn columns: “Account” must be in every file, but your sample doesn’t have it, so files like this one won’t be recognised.',
    );
  });

  it('warns about a mapped column the sample lacks', () => {
    expect(warningsFor({ ...config(), columns: { ...config().columns, notes: 'Memo' } })).toContain(
      'warn columns: “Memo” isn’t in your sample, so its notes values will be blank.',
    );
  });

  it('warns about type values with no rule when the fallback stops the import', () => {
    expect(warningsFor(config())).toContain(
      'warn type: 1 type value in your sample has no rule (“Staking reward”). The import would stop at line 5.',
    );
    const withFallback: CustomImporterConfig = { ...config(), type: { ...config().type, fallback: 'ignore' } as CustomImporterConfig['type'] };
    expect(warningsFor(withFallback).filter((w) => w.startsWith('warn type'))).toEqual([]);
  });

  it('warns about the first row the format settings can’t read', () => {
    expect(warningsFor(config())).toContainEqual(
      expect.stringMatching(/^warn format: Line 8 can’t be read: Unrecognized date "bad-date".*\. The import would stop there\.$/),
    );
  });

  it('warns when the quote currency is inside the value but the sample’s values carry none', () => {
    const embedded: CustomImporterConfig = { ...config(), quoteCurrency: { mode: 'embedded' } };
    expect(warningsFor(embedded)).toContain(
      'warn currencies: The quote currency should be inside the total value, but your sample’s values have none (such as 6100,50), so they would be left out. Choose where the quote currency comes from.',
    );
    const withCode = CSV.replace('6100,50', '6100,50 EUR');
    expect(sampleWarnings(embedded, analyzeSample(embedded, withCode)).filter((w) => w.section === 'currencies')).toEqual([]);
  });

  it('warns when no selected date format reads the sample', () => {
    expect(warningsFor({ ...config(), dateFormats: ['DD.MM.YYYY HH:mm'] })).toContain(
      'warn format: The selected date formats can’t read some dates in your sample, such as 2023-04-11 09:14:02.',
    );
  });
});
