import type { CustomImporterConfig } from '$lib/types';
import { COLUMN_ROLES, columnForRole, rolesForColumn, setRole } from '$lib/importers/custom/column-roles';
import type { ColumnRole } from '$lib/importers/custom/column-roles';

/** Lowercase words only: "Total (incl. fees)" → "total incl fees", "created_at" → "created at". */
const normalize = (header: string): string => header.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const CURRENCY_WORD = '(currency|unit|ticker|symbol|asset|coin)';

/**
 * Ordered: a header takes the role of the first pattern it matches, so "Price Currency" is a
 * quote currency and not a price, and "Total (incl. fees)" a total and not a fee. An earlier
 * pattern is also a better match for its role: "Total" wins the total over "Subtotal".
 */
const HINTS: readonly (readonly [ColumnRole, RegExp])[] = [
  ['quoteCurrency', new RegExp(`^(price|quote|countervalue|counter value|fiat|total|value)\\b.*\\b${CURRENCY_WORD}$`)],
  ['quoteCurrency', /^quote\b/],
  ['feeCurrency', new RegExp(`^fees?\\b.*\\b${CURRENCY_WORD}$`)],
  ['total', /^total$/],
  ['total', /^total\b/],
  ['total', /^(subtotal|value|countervalue|counter value|proceeds|cost)\b/],
  ['fee', /^(fees?|commission)\b/],
  ['fee', /\b(fees?|commission)\b/],
  ['date', /^(date|time|timestamp|datetime|date time)$/],
  ['date', /\b(date|time|timestamp|datetime)\b|^(created|executed|filled|settled)\b/],
  ['type', /^(type|side|kind|action|operation|category)$/],
  ['type', /\b(type|side)$/],
  ['price', /^(price|unit price|rate|spot price)$/],
  ['price', /^price\b|\b(unit|spot) price\b/],
  ['asset', /^(asset|coin|currency|symbol|ticker|token|crypto|cryptocurrency|instrument)$/],
  ['asset', /\b(asset|coin|currency|ticker|symbol|token|unit)\b/],
  ['amount', /^(amount|quantity|qty|size|volume)$/],
  ['amount', /\b(amount|quantity|qty|size|volume)\b/],
  ['txId', /^(txid|tx id|tx hash|hash|id|reference|ref)$/],
  ['txId', /\b(transaction|trade|order|tx|operation) (id|hash|reference)$|\b(txid|hash)\b/],
  ['notes', /^(notes?|description|memo|comments?|remarks?)$/],
];

interface Guess {
  role: ColumnRole;
  /** Index of the matched hint: lower is a better match. */
  rank: number;
}

const guess = (header: string): Guess | undefined => {
  const n = normalize(header);
  const rank = HINTS.findIndex(([, pattern]) => pattern.test(n));
  return rank < 0 ? undefined : { role: HINTS[rank][0], rank };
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
    candidates.sort((a, b) => b.rank - a.rank || b.order - a.order).map((x) => [x.role, x] as const),
  );
  return [...best.values()].sort((a, b) => a.order - b.order).map(({ column, role }) => ({ column, role }));
};

/** Gives every suggested column its role, through `setRole` so required columns stay in step. */
export const applySuggestions = (c: CustomImporterConfig, suggestions: readonly ColumnSuggestion[]): CustomImporterConfig =>
  suggestions.reduce((acc, { column, role }) => setRole(acc, column, role), c);
