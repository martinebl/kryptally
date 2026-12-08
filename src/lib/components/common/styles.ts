/**
 * Shared Tailwind class lists, built only from theme tokens (see app.css). Change a
 * control's look here and every use follows.
 */

// ── Text ──────────────────────────────────────────────────────────────────
/** A field's or block's title ("Quote currency", "Rules"). */
export const FIELD_TITLE = 'text-sm font-semibold text-text-heading';
/** The short explanation under a field title. */
export const FIELD_DESC = 'text-xs leading-relaxed text-text';
/** Running text in a section or panel. */
export const BODY = 'text-sm leading-relaxed text-text';
/** Small uppercase label over a panel ("Auto-detection", "Sample"). */
export const PANEL_TITLE = 'font-mono text-xs font-semibold tracking-wider text-text-muted uppercase';
export const LABEL = `mb-1.5 block ${FIELD_TITLE}`;
export const HINT = `mt-1.5 ${FIELD_DESC}`;

// ── Form controls ─────────────────────────────────────────────────────────
const CONTROL = 'rounded-lg border border-border bg-bg-card text-sm text-text-heading focus:border-accent focus:outline-none';
export const INPUT = `w-full px-3 py-2 ${CONTROL}`;
export const INPUT_ERROR = 'border-danger ring-2 ring-danger-border';
export const SELECT = `px-2.5 py-1.5 ${CONTROL}`;
export const MONO_INPUT = `px-2.5 py-1.5 font-mono ${CONTROL}`;

// ── Containers ────────────────────────────────────────────────────────────
export const CARD = 'rounded-xl border border-border bg-surface';
export const SECTION = `${CARD} p-5`;
/** Placeholder for something that has nothing to show yet. */
export const EMPTY_BOX = 'rounded-lg border border-dashed border-border p-3.5';

// ── Buttons ───────────────────────────────────────────────────────────────
const OUTLINE_BUTTON = 'cursor-pointer rounded-lg border border-border bg-transparent px-3 py-1.5 text-sm text-text transition-colors';
export const PRIMARY_BUTTON =
  'cursor-pointer rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40';
export const SECONDARY_BUTTON = `${OUTLINE_BUTTON} hover:border-accent hover:text-text-heading`;
export const DANGER_BUTTON = `${OUTLINE_BUTTON} hover:border-danger-border hover:text-danger`;
export const GHOST_BUTTON =
  'cursor-pointer rounded-lg border border-transparent bg-transparent px-2.5 py-1.5 text-sm text-text-muted transition-colors hover:text-text-heading';
export const ICON_BUTTON =
  'size-7 cursor-pointer rounded-md border border-transparent bg-transparent text-xs text-text transition-colors hover:border-border hover:text-text-heading disabled:cursor-default disabled:opacity-30';
const TEXT_BUTTON = 'cursor-pointer border-none bg-transparent p-0 underline underline-offset-2';
export const LINK_BUTTON = `${TEXT_BUTTON} text-xs font-semibold text-accent`;
export const MUTED_LINK_BUTTON = `${TEXT_BUTTON} text-xs text-text`;
/** A button that reads as a link inside running text, at the text's own size. */
export const INLINE_LINK = `${TEXT_BUTTON} font-semibold text-text-heading hover:text-accent`;

// ── Status tones ──────────────────────────────────────────────────────────
export type Tone = 'danger' | 'warning' | 'success' | 'neutral';

/** Border and background of a box in a tone (callouts, the status panel). */
export const TONE_BOX: Record<Tone, string> = {
  danger: 'border-danger-border bg-danger-bg',
  warning: 'border-warning-border bg-warning-bg',
  success: 'border-success-border bg-success-bg',
  neutral: 'border-border bg-surface',
};

/** Text colour of a tone, for icons and short status text. */
export const TONE_TEXT: Record<Tone, string> = {
  danger: 'text-danger',
  warning: 'text-warning',
  success: 'text-success',
  neutral: 'text-text-faint',
};

/** Solid fill of a tone, for status dots. */
export const TONE_FILL: Record<Tone, string> = {
  danger: 'bg-danger',
  warning: 'bg-warning',
  success: 'bg-success',
  neutral: 'bg-text-faint',
};
