import type { CustomImporterConfig } from '$lib/types';
import { COLUMN_ROLES, columnForRole, rolesForColumn, setRole } from '$lib/importers/custom/column-roles';
import type { ColumnRole } from '$lib/importers/custom/column-roles';

const words = (header: string): string =>
  header.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Lowercase words only, without bracketed qualifiers: "Total (incl. fees)" → "total",
 * "created_at" → "created at", "feeCurrency" → "fee currency".
 */
const normalize = (header: string): string => words(header.replace(/\([^)]*\)/g, ' ')) || words(header);

/**
 * How closely a header matches its pattern. When several headers point to one role, the
 * strongest match gets it (the leftmost on a tie): "Date" beats "Value Date", "Total" beats "Subtotal".
 */
const EXACT = 0;
const STARTS = 1;
const QUALIFIED = 2;
const CONTAINS = 3;

const CURRENCY_WORD = '(currency|unit|ticker|symbol|asset|coin)';
const DATE_WORD = '(date|time|timestamp|datetime)';
const FEE_WORD = '(fees?|commission)';
const AMOUNT_WORD = '(amount|quantity|qty|size|volume)';

interface Hint {
  role: ColumnRole;
  pattern: RegExp;
  strength: number;
}

const hint = (role: ColumnRole, pattern: RegExp, strength: number): Hint => ({ role, pattern, strength });

/**
 * Ordered: a header takes the role of the first pattern it matches. The order settles look-alikes:
 * - a currency word at the end makes a quote or fee currency ("Price Currency", "Fee Asset");
 * - otherwise the last word names the thing and earlier words only qualify it, so "Total Fee" is a
 *   fee, "Value Date" a date and "Coin Amount" an amount;
 * - "Countervalue at Operation Date" is the exception: a value at a date, so it comes first.
 */
const HINTS: readonly Hint[] = [
  hint('quoteCurrency', new RegExp(`^(price|quote|countervalue|counter value|fiat|total|value)\\b.*\\b${CURRENCY_WORD}$`), STARTS),
  hint('quoteCurrency', /^quote\b/, STARTS),
  hint('feeCurrency', new RegExp(`^${FEE_WORD}\\b.*\\b${CURRENCY_WORD}$`), STARTS),
  hint('total', /^(countervalue|counter value)\b/, QUALIFIED),
  hint('fee', new RegExp(`^${FEE_WORD}$`), EXACT),
  hint('fee', new RegExp(`\\b${FEE_WORD}$`), QUALIFIED),
  hint('date', /^(date|time|timestamp|datetime|date time)$/, EXACT),
  hint('date', new RegExp(`\\b${DATE_WORD}$`), QUALIFIED),
  hint('date', /^(created|executed|filled|settled|updated)( (at|on|time|date))?$/, QUALIFIED),
  hint('total', /^total$/, EXACT),
  hint('total', /^total\b/, STARTS),
  hint('total', /^(subtotal|value|proceeds|cost)\b/, QUALIFIED),
  hint('fee', new RegExp(`^${FEE_WORD}\\b`), STARTS),
  hint('fee', new RegExp(`\\b${FEE_WORD}\\b`), CONTAINS),
  hint('date', new RegExp(`\\b${DATE_WORD}\\b`), CONTAINS),
  hint('type', /^(type|side|kind|action|operation|category)$/, EXACT),
  hint('type', /\b(type|side)$/, QUALIFIED),
  hint('price', /^(price|unit price|rate|spot price)$/, EXACT),
  hint('price', /^price\b/, STARTS),
  hint('price', /\bprice$/, QUALIFIED),
  hint('amount', new RegExp(`^${AMOUNT_WORD}$`), EXACT),
  hint('amount', new RegExp(`\\b${AMOUNT_WORD}$`), QUALIFIED),
  hint('asset', /^(asset|coin|currency|symbol|ticker|token|crypto|cryptocurrency|instrument)$/, EXACT),
  hint('asset', /\b(asset|coin|currency|ticker|symbol|token|unit)\b/, CONTAINS),
  hint('amount', new RegExp(`\\b${AMOUNT_WORD}\\b`), CONTAINS),
  hint('txId', /^(txid|tx id|tx hash|hash|id|reference|ref)$/, EXACT),
  hint('txId', /\b(transaction|trade|order|tx|operation) (id|hash|reference)$|\b(txid|hash)\b/, QUALIFIED),
  hint('notes', /^(notes?|description|memo|comments?|remarks?)$/, EXACT),
];

interface Guess {
  role: ColumnRole;
  /** How closely the header matched: lower is better. */
  strength: number;
}

const guess = (header: string): Guess | undefined => {
  const n = normalize(header);
  const found = HINTS.find(({ pattern }) => pattern.test(n));
  return found && { role: found.role, strength: found.strength };
};

/** The role a header's name suggests, if any. */
export const guessRole = (header: string): ColumnRole | undefined => guess(header)?.role;

/**
 * A role the editor may fill in: not taken yet, and not set another way by the user (a fixed
 * type or currency). Reading the quote currency from the value is only the default, so a quote
 * currency column may replace it.
 */
const isOpen = (c: CustomImporterConfig, role: ColumnRole): boolean => {
  if (columnForRole(c, role) !== undefined) return false;
  if (role === 'type') return c.type.mode === 'column';
  if (role === 'quoteCurrency') return c.quoteCurrency?.mode !== 'fixed';
  if (role === 'feeCurrency') return c.feeCurrency === undefined || c.feeCurrency.mode === 'column';
  return true;
};

export interface ColumnSuggestion {
  column: string;
  role: ColumnRole;
}

/**
 * Roles to suggest for headers without one, guessed from their names. Each open role goes to
 * its best-matching header (the first on a tie); the result is in header order.
 */
export const suggestRoles = (c: CustomImporterConfig, headers: readonly string[]): ColumnSuggestion[] => {
  const open = new Set(COLUMN_ROLES.filter((role) => isOpen(c, role)));
  const candidates = headers.flatMap((column, order) => {
    const g = rolesForColumn(c, column).length === 0 ? guess(column) : undefined;
    return g && open.has(g.role) ? [{ column, order, ...g }] : [];
  });
  // Worst first, so the best candidate for each role is the last one written into the map.
  const best = new Map(
    candidates.sort((a, b) => b.strength - a.strength || b.order - a.order).map((x) => [x.role, x] as const),
  );
  return [...best.values()].sort((a, b) => a.order - b.order).map(({ column, role }) => ({ column, role }));
};

/** Gives every suggested column its role, through `setRole` so required columns stay in step. */
export const applySuggestions = (c: CustomImporterConfig, suggestions: readonly ColumnSuggestion[]): CustomImporterConfig =>
  suggestions.reduce((acc, { column, role }) => setRole(acc, column, role), c);

/**
 * A sample header to use for a column the sample lacks (a typo or a renamed header). Prefers an
 * unused header whose name suggests one of the column's roles ("Quantity" → "Qty"), then one
 * that starts with the column's first word ("Account ID" → "Account").
 */
export const suggestHeader = (c: CustomImporterConfig, column: string, sampleHeaders: readonly string[]): string | undefined => {
  const unused = sampleHeaders.filter((h) => h !== column && rolesForColumn(c, h).length === 0);
  const roles = new Set(rolesForColumn(c, column));
  const byRole = unused.find((h) => {
    const role = guessRole(h);
    return role !== undefined && roles.has(role);
  });
  const firstWord = column.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return byRole ?? (firstWord === '' ? undefined : unused.find((h) => h.toLowerCase().startsWith(firstWord)));
};
