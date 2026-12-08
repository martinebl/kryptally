export { createCustomImporter } from '$lib/importers/custom/create-custom-importer';
export { validateConfig } from '$lib/importers/custom/validate-config';
export type { ConfigIssue, IssueSection } from '$lib/importers/custom/validate-config';
export { readTable, readHeaders } from '$lib/importers/custom/csv-table';
export type { Table, TableOptions } from '$lib/importers/custom/csv-table';
export { emptyConfig, duplicateConfig, guessDelimiter } from '$lib/importers/custom/editor-helpers';
export {
  COLUMN_ROLES,
  addColumn,
  columnForRole,
  columnRows,
  coreColumns,
  knownColumns,
  normalizeRequired,
  removeColumn,
  renameColumn,
  rolesForColumn,
  setRole,
  setTypeConfig,
  setTypeMode,
  suggestHeader,
  toggleRequired,
} from '$lib/importers/custom/column-roles';
export type { ColumnRole, ColumnRow } from '$lib/importers/custom/column-roles';
export { applySuggestions, guessRole, suggestRoles } from '$lib/importers/custom/column-suggestions';
export type { ColumnSuggestion } from '$lib/importers/custom/column-suggestions';
export { fitDateFormats, fittingDateFormats } from '$lib/importers/custom/date-fit';
export { guessKind, ruleForValue, typeValueStats } from '$lib/importers/custom/type-rules';
export type { TypeStats, TypeValueStat } from '$lib/importers/custom/type-rules';
export {
  analyzeSample,
  datesReadBy,
  detectSample,
  previewRows,
  sampleWarnings,
  summarizePreview,
  workedExamples,
} from '$lib/importers/custom/sample-preview';
export type {
  Detection,
  PreviewRow,
  PreviewSummary,
  RowOutcome,
  SampleAnalysis,
  WorkedExample,
} from '$lib/importers/custom/sample-preview';
export { checklist, editorStatus, isGentle, sectionState, visibleIssues } from '$lib/importers/custom/editor-status';
export type { ChecklistItem, EditorMode, EditorStatus, SectionState } from '$lib/importers/custom/editor-status';
