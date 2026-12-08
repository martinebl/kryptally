import type { CustomImporterConfig } from '$lib/types';
import type { ConfigIssue, IssueSection } from '$lib/importers/custom/validate-config';
import { isBlank } from '$lib/text';

export type EditorMode = 'new' | 'edit' | 'duplicate';

/**
 * A brand-new importer starts gently: what isn't filled in yet is a to-do
 * list, not a list of errors, until the user tries to save.
 */
export const isGentle = (mode: EditorMode, saveAttempted: boolean): boolean => mode === 'new' && !saveAttempted;

const isMissing = (i: ConfigIssue): boolean => i.sev === 'error' && i.kind === 'missing';

const countBySeverity = (issues: readonly ConfigIssue[]) => ({
  errors: issues.filter((i) => i.sev === 'error').length,
  warnings: issues.filter((i) => i.sev === 'warn').length,
});

/** Issues to show now. Invalid errors and warnings always show. */
export const visibleIssues = (issues: readonly ConfigIssue[], gentle: boolean): ConfigIssue[] =>
  issues.filter((i) => !(gentle && isMissing(i)));

export interface SectionState {
  tone: 'problems' | 'warnings' | 'todo' | 'done';
  count: number;
}

/** The badge on a section header: shown errors, else warnings, else hidden to-dos, else done. */
export const sectionState = (issues: readonly ConfigIssue[], gentle: boolean, section: IssueSection): SectionState => {
  const inSection = issues.filter((i) => i.section === section);
  const shown = visibleIssues(inSection, gentle);
  const { errors, warnings } = countBySeverity(shown);
  const todo = inSection.length - shown.length;
  if (errors > 0) return { tone: 'problems', count: errors };
  if (warnings > 0) return { tone: 'warnings', count: warnings };
  if (todo > 0) return { tone: 'todo', count: todo };
  return { tone: 'done', count: 0 };
};

export interface ChecklistItem {
  label: string;
  done: boolean;
  section: IssueSection;
}

const isFilled = (s: string | undefined): boolean => !isBlank(s);

/** What a new importer still needs, ticked off as it is filled in. */
export const checklist = (c: CustomImporterConfig, issues: readonly ConfigIssue[]): ChecklistItem[] => {
  const noneMissingIn = (section: IssueSection) => !issues.some((i) => isMissing(i) && i.section === section);
  const priced = isFilled(c.columns.total) || isFilled(c.columns.price);
  return [
    { label: 'A name', done: isFilled(c.name), section: 'format' },
    { label: 'At least one date format', done: c.dateFormats.length > 0, section: 'format' },
    {
      label: 'Columns for Date, Asset and Amount',
      done: isFilled(c.columns.date) && isFilled(c.columns.asset) && isFilled(c.columns.amount),
      section: 'columns',
    },
    { label: 'Where the transaction type comes from', done: noneMissingIn('type'), section: 'type' },
    ...(priced ? [{ label: 'The currency values are in', done: noneMissingIn('currencies'), section: 'currencies' as const }] : []),
  ];
};

export interface EditorStatus {
  tone: 'problems' | 'todo' | 'warnings' | 'ready';
  errors: number;
  warnings: number;
  done: number;
  total: number;
}

/** The Status panel's headline, from all issues, the ones shown, and the gentle checklist (empty when not gentle). */
export const editorStatus = (
  issues: readonly ConfigIssue[],
  shown: readonly ConfigIssue[],
  items: readonly ChecklistItem[],
): EditorStatus => {
  const { errors, warnings } = countBySeverity(shown);
  const counts = { errors, warnings, done: items.filter((i) => i.done).length, total: items.length };
  const hiddenMissing = issues.some(isMissing) && !shown.some(isMissing);
  if (errors > 0) return { tone: 'problems', ...counts };
  if (hiddenMissing) return { tone: 'todo', ...counts };
  if (warnings > 0) return { tone: 'warnings', ...counts };
  return { tone: 'ready', ...counts };
};
