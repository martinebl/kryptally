export { createCustomImporter } from '$lib/importers/custom/create-custom-importer';
export { validateConfig } from '$lib/importers/custom/validate-config';
export type { ConfigIssue, IssueSection } from '$lib/importers/custom/validate-config';
export { emptyConfig, duplicateConfig, guessDelimiter } from '$lib/importers/custom/editor-helpers';
export {
  COLUMN_ROLES,
  ROLE_LABELS,
  addColumn,
  columnForRole,
  columnRows,
  coreRoles,
  knownColumns,
  normalizeRequired,
  removeColumn,
  renameColumn,
  setRole,
  setTypeConfig,
  toggleRequired,
} from '$lib/importers/custom/column-roles';
export type { ColumnRole, ColumnRow } from '$lib/importers/custom/column-roles';
export { applySuggestions, suggestHeader, suggestRoles } from '$lib/importers/custom/column-suggestions';
export { fitDateFormats, fittingDateFormats } from '$lib/importers/custom/date-fit';
export { ruleForValue } from '$lib/importers/custom/type-rules';
export type { TypeStats } from '$lib/importers/custom/type-rules';
export {
  analyzeSample,
  detectSample,
  previewRows,
  sampleTypeStats,
  sampleWarnings,
  summarizePreview,
  workedExamples,
} from '$lib/importers/custom/sample-preview';
export type { Detection, PreviewRow, PreviewSummary, WorkedExample } from '$lib/importers/custom/sample-preview';
export { checklist, editorStatus, isGentle, sectionState, visibleIssues } from '$lib/importers/custom/editor-status';
export type { ChecklistItem, EditorMode, EditorStatus, SectionState } from '$lib/importers/custom/editor-status';
