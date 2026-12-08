import { test, expect, type Page } from '@playwright/test';

/**
 * End-to-end coverage for user-defined CSV importers: build one in the
 * Importers editor from a sample file, then use it on the Import page.
 *
 * Every row carries a value in the tax currency (DKK for Denmark), so the
 * import needs no market prices. Price APIs are aborted so the test fails
 * rather than silently going to the network if that ever changes.
 */

const IMPORTER_NAME = 'Fjord Exchange';

// Semicolon-delimited, to exercise delimiter sniffing.
const CSV = [
  'Executed At;Side;Coin;Qty;Total',
  '2021-03-09T08:41:17Z;BUY;BTC;0.0412;7315.80',
  '2022-11-23T19:05:42Z;BUY;ETH;1.37;12907.55',
  '2023-06-14T12:30:03Z;SELL;BTC;0.0150;3998.10',
].join('\n');

const csvFile = (name: string) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(CSV) });

const nav = (page: Page) => page.locator('header nav');

test('creates a custom importer and imports a file with it', async ({ page }) => {
  await page.route(/api\.coingecko\.com|api\.frankfurter\.(app|dev)/, (route) => route.abort());

  // ── 1. Pick a country (enables Import) ────────────────────────────────
  await page.goto('/');
  await page.locator('select').first().selectOption('DK');
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page.getByRole('heading', { name: 'Import transactions' })).toBeVisible();

  // ── 2. Build the importer from a sample file ──────────────────────────
  await nav(page).getByRole('button', { name: 'Importers' }).click();
  await page.getByRole('button', { name: 'New importer' }).click();
  await expect(page.getByRole('heading', { name: 'New importer' })).toBeVisible();

  await page.getByLabel('Sample file').setInputFiles(csvFile('sample.csv'));
  await expect(page.getByRole('radio', { name: 'Semicolon ;' })).toBeChecked();

  await page.locator('#importer-name').fill(IMPORTER_NAME);
  // Every column's role is guessed from its name.
  await page.getByRole('button', { name: 'Use 5 suggested roles' }).click();
  const role = (column: string) => page.getByRole('combobox', { name: `Role of ${column}` });
  await expect(role('Executed At')).toHaveValue('date');
  await expect(role('Side')).toHaveValue('type');
  await expect(role('Coin')).toHaveValue('asset');
  await expect(role('Qty')).toHaveValue('amount');
  await expect(role('Total')).toHaveValue('total');
  await expect(page.getByText('Recognised by 4 columns:')).toBeVisible();

  // Both type values are unmatched until rules are added for them.
  await page.getByRole('button', { name: 'Add rules for 2 unmatched values' }).click();
  await expect(page.getByRole('textbox', { name: /Value for rule/ })).toHaveCount(2);

  await page.getByRole('radiogroup', { name: 'Quote currency' }).getByRole('radio', { name: 'Same for every row' }).click();
  await page.locator('#quote-value').fill('DKK');

  const preview = page.getByRole('table', { name: 'Preview of the first rows' });
  await expect(page.getByText('3 transactions from 3 rows')).toBeVisible();
  // Line | Date | Type | Sent | Received | Fee | Value
  await expect(preview.getByRole('row').nth(1).getByRole('cell')).toHaveText([
    '2', '2021-03-09', 'Buy', '7315.8 DKK', '0.0412 BTC', '—', '7315.8 DKK',
  ]);
  await expect(page.getByText(`Your sample would be recognised as ${IMPORTER_NAME}`)).toBeVisible();

  await page.getByRole('button', { name: 'Save importer' }).click();
  await expect(page.getByRole('heading', { name: 'CSV importers' })).toBeVisible();
  await expect(page.getByText(IMPORTER_NAME)).toBeVisible();

  // ── 3. Use it: auto-detected on the Import page, then imported ────────
  await nav(page).getByRole('button', { name: 'Import', exact: true }).click();
  await page.locator('#csv-input').setInputFiles(csvFile('fjord-export.csv'));
  await expect(page.locator('#importer-select')).toHaveValue(IMPORTER_NAME);

  await page.getByRole('main').getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText(`Parsed 3 transactions from ${IMPORTER_NAME}`)).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('3 new · 0 duplicates skipped')).toBeVisible();

  // ── 4. Editing it keeps its own name available ────────────────────────
  await nav(page).getByRole('button', { name: 'Importers' }).click();
  await page.getByRole('listitem').filter({ hasText: IMPORTER_NAME }).getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit importer' })).toBeVisible();
  await expect(page.getByText('already the name of another importer')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'CSV importers' })).toBeVisible();

  // ── 5. The importer survives a reload (stored in IndexedDB) ───────────
  await page.reload();
  await nav(page).getByRole('button', { name: 'Importers' }).click();
  await expect(page.getByText(IMPORTER_NAME)).toBeVisible();
});

test('an unticked identifying column stays available to tick again without a sample', async ({ page }) => {
  await page.goto('/');
  await nav(page).getByRole('button', { name: 'Importers' }).click();
  await page.getByRole('listitem').filter({ hasText: 'Ledger' }).getByRole('button', { name: 'Duplicate to edit' }).click();
  await expect(page.getByRole('heading', { name: 'Duplicate importer' })).toBeVisible();
  await expect(page.getByText('A copy of the built-in Ledger importer.')).toBeVisible();

  const column = page.getByRole('checkbox', { name: 'Require Operation Hash in every file' });
  await expect(column).toBeChecked();

  await column.uncheck();
  await expect(column).toBeVisible();
  await expect(column).not.toBeChecked();

  await column.check();
  await expect(column).toBeChecked();
});

test('a new importer lists what is missing as a to-do until Save is tried', async ({ page }) => {
  await page.goto('/');
  await nav(page).getByRole('button', { name: 'Importers' }).click();
  await page.getByRole('button', { name: 'New importer' }).click();

  await expect(page.getByText(/To finish · \d of \d done/)).toBeVisible();
  await expect(page.getByText('Give the importer a name.')).toHaveCount(0);

  const save = page.getByRole('button', { name: 'Save importer' });
  await save.click();
  await expect(page.locator('#sec-format').getByText('Give the importer a name.')).toBeVisible();
  await expect(save).toBeDisabled();

  // Status links jump to their section without leaving the editor.
  await page.getByRole('status', { name: 'Status' }).getByRole('link', { name: /Give the importer a name/ }).click();
  await expect(page.getByRole('heading', { name: 'New importer' })).toBeVisible();

  await page.locator('#importer-name').fill('Ledger');
  await expect(page.getByText('“Ledger” is already the name of another importer. Choose another name.').first()).toBeVisible();
});

test('picks the date format that reads the sample once the date column is known', async ({ page }) => {
  await page.goto('/');
  await nav(page).getByRole('button', { name: 'Importers' }).click();
  await page.getByRole('button', { name: 'New importer' }).click();

  const sample = ['Date,Coin,Qty,Total', '17.08.2022 14:05,BTC,0.031,612.40 EUR', '29.01.2023 09:48,ETH,0.84,1290.15 EUR'].join('\n');
  await page.getByLabel('Sample file').setInputFiles({ name: 'dotted.csv', mimeType: 'text/csv', buffer: Buffer.from(sample) });

  const dotted = page.getByRole('button', { name: /DD\.MM\.YYYY HH:mm/ });
  await expect(dotted).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Use 4 suggested roles' }).click();
  await expect(dotted).toHaveAttribute('aria-pressed', 'true');

  // Every row is a buy (default kind); the quote currency is read from the value by default.
  await page.getByRole('radiogroup', { name: 'Where the transaction type comes from' }).getByRole('radio', { name: 'Same for every row' }).click();
  const preview = page.getByRole('table', { name: 'Preview of the first rows' });
  await expect(preview.getByRole('row').nth(1).getByRole('cell')).toHaveText([
    '2', '2022-08-17', 'Buy', '612.4 EUR', '0.031 BTC', '—', '612.4 EUR',
  ]);
});
