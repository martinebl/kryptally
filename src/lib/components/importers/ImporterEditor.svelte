<script lang="ts">
  import type { CustomImporterConfig } from '$lib/types';
  import type { EditorMode, IssueSection } from '$lib/importers/custom';
  import {
    analyzeSample,
    checklist,
    datesReadBy,
    detectSample,
    editorStatus,
    fitDateFormats,
    guessDelimiter,
    isGentle,
    knownColumns,
    normalizeRequired,
    previewRows,
    sampleWarnings,
    sectionState,
    summarizePreview,
    typeValueStats,
    validateConfig,
    visibleIssues,
    workedExamples,
  } from '$lib/importers/custom';
  import SampleFile from '$lib/components/importers/editor/SampleFile.svelte';
  import FormatSection from '$lib/components/importers/editor/FormatSection.svelte';
  import ColumnsSection from '$lib/components/importers/editor/ColumnsSection.svelte';
  import TypeSection from '$lib/components/importers/editor/TypeSection.svelte';
  import CurrencySection from '$lib/components/importers/editor/CurrencySection.svelte';
  import StatusPanel from '$lib/components/importers/editor/StatusPanel.svelte';
  import PreviewPanel from '$lib/components/importers/editor/PreviewPanel.svelte';
  import { plural } from '$lib/components/importers/labels';
  import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '$lib/components/importers/styles';

  interface Props {
    initial: CustomImporterConfig;
    mode: EditorMode;
    /** Name of the built-in this is a copy of, if any. */
    fromBuiltin?: string;
    /** Names the draft may not use (built-ins and other user importers). */
    takenNames: string[];
    onSave: (config: CustomImporterConfig) => Promise<void>;
    onCancel: () => void;
  }

  const { initial, mode, fromBuiltin, takenNames, onSave, onCancel }: Props = $props();

  const PREVIEW_ROWS = 8;

  // The editor works on its own copy of the initial value; nothing is persisted
  // until Save. The parent remounts the editor (keyed by id) to edit another config.
  // svelte-ignore state_referenced_locally
  let draft = $state<CustomImporterConfig>(normalizeRequired($state.snapshot(initial)));
  // svelte-ignore state_referenced_locally
  let listed = $state<string[]>(knownColumns(initial));
  let sample = $state<{ name: string; csv: string } | null>(null);
  let saveAttempted = $state(false);
  let saving = $state(false);
  let saveError = $state('');

  const analysis = $derived(sample ? analyzeSample(draft, sample.csv) : undefined);
  const rows = $derived(analysis ? previewRows(draft, analysis.table) : []);
  const coreMapped = $derived(draft.columns.date !== '' && draft.columns.asset !== '' && draft.columns.amount !== '');
  const typeStats = $derived.by(() => {
    const column = draft.columns.type;
    if (!analysis || draft.type.mode !== 'column' || !column || !analysis.headers.includes(column)) return undefined;
    const { rules, fallback } = draft.type;
    return typeValueStats(analysis.table.rows.map((r) => r[column] ?? ''), rules, fallback, analysis.table.headerLine + 2);
  });

  const errors = $derived(validateConfig(draft, takenNames));
  const issues = $derived([...errors, ...(analysis ? sampleWarnings(draft, analysis) : [])]);
  const gentle = $derived(isGentle(mode, saveAttempted));
  const shown = $derived(visibleIssues(issues, gentle));
  const items = $derived(gentle && issues.some((i) => i.kind === 'missing') ? checklist(draft, issues) : []);
  const status = $derived(editorStatus(issues, shown, items));
  const blocked = $derived(shown.some((i) => i.sev === 'error'));

  const section = (s: IssueSection) => ({ badge: sectionState(issues, gentle, s), issues: shown.filter((i) => i.section === s) });
  const nameError = $derived(shown.some((i) => i.field === 'name'));

  const title = $derived(mode === 'new' ? 'New importer' : mode === 'edit' ? 'Edit importer' : 'Duplicate importer');

  const loadSample = async (file: File) => {
    const csv = await file.text();
    // A fresh importer takes its separator from the first sample; the user can change it.
    if (!sample && mode === 'new') {
      draft.delimiter = guessDelimiter(csv);
    }
    sample = { name: file.name, csv };
    draft = fitDates(draft);
  };

  /** Selects a date format that reads the sample, when the selected ones can't and the choice is unambiguous. */
  const fitDates = (c: CustomImporterConfig): CustomImporterConfig =>
    sample ? fitDateFormats(c, analyzeSample(c, sample.csv).table) : c;

  const save = async () => {
    if (errors.length > 0) {
      saveAttempted = true;
      return;
    }
    saving = true;
    saveError = '';
    try {
      await onSave(normalizeRequired($state.snapshot(draft)));
    } catch (e) {
      saveError = e instanceof Error ? e.message : 'Failed to save importer';
    } finally {
      saving = false;
    }
  };

  const saveNote = $derived(
    saveError ? saveError
    : status.tone === 'todo' ? 'Save checks that everything is filled in.'
    : blocked ? `${plural(shown.filter((i) => i.sev === 'error').length, 'problem')} to fix first`
    : status.tone === 'warnings' ? 'You can save with warnings.'
    : '',
  );
</script>

<div>
  <button type="button" class="cursor-pointer border-none bg-transparent p-0 text-sm text-text hover:text-text-heading" onclick={onCancel}>
    ← All importers
  </button>
  <div class="mt-2 mb-1 flex flex-wrap items-baseline gap-x-3.5 gap-y-2">
    <h2 class="font-heading text-2xl font-medium text-text-heading">{title}</h2>
    {#if fromBuiltin}
      <span class="text-xs text-text">Copy of {fromBuiltin}</span>
    {:else if mode === 'edit'}
      <span class="text-xs text-text">Saved importer · {initial.name}</span>
    {/if}
  </div>
  <p class="mb-5 max-w-2xl text-sm leading-relaxed text-text">
    Describe a CSV export where each row is one transaction. The preview updates as you go.
  </p>

  {#if fromBuiltin}
    <div class="mb-4 flex items-start gap-3 rounded-xl border border-badge-blue-border bg-badge-blue-bg px-4 py-3.5" role="note">
      <span aria-hidden="true" class="font-bold text-badge-blue">i</span>
      <p class="text-sm leading-relaxed text-text-heading">
        <strong>A copy of the built-in {fromBuiltin} importer.</strong> The built-in stays as it is. Until you change the columns that
        identify this format, files will match both; on the Import page you can pick which one to use under Exchange format.
      </p>
    </div>
  {/if}

  <SampleFile
    sample={sample && analysis
      ? { name: sample.name, rows: analysis.table.rows.length, columns: analysis.headers.length, delimiter: draft.delimiter }
      : undefined}
    large={mode === 'new'}
    onload={loadSample}
    onremove={() => { sample = null; }}
  />

  <div class="flex flex-col gap-5 editor:flex-row editor:items-start">
    <div class="flex min-w-0 flex-1 flex-col gap-4">
      <FormatSection
        bind:draft
        {...section('format')}
        {nameError}
        hasSample={!!analysis}
        fittingFormats={analysis ? datesReadBy(draft, analysis) : []}
      />
      <ColumnsSection
        bind:draft
        bind:listed
        {...section('columns')}
        {gentle}
        headers={analysis?.headers ?? []}
        firstRow={analysis?.table.rows[0]}
        {fitDates}
      />
      <TypeSection bind:draft {...section('type')} stats={typeStats} />
      <CurrencySection bind:draft {...section('currencies')} examples={analysis ? workedExamples(rows) : undefined} />
    </div>

    <aside
      aria-label="Check and preview"
      class="flex min-w-0 flex-col gap-3 editor:sticky editor:top-4 editor:max-h-editor-aside-max editor:w-editor-aside editor:shrink-0 editor:overflow-y-auto"
    >
      <StatusPanel
        {status}
        {items}
        issues={shown}
        hasSample={!!analysis}
        detection={sample && draft.requiredColumns.length > 0 ? detectSample(draft, sample.csv) : undefined}
        requiredCount={draft.requiredColumns.length}
        name={draft.name}
      />
      <PreviewPanel
        rows={rows.slice(0, PREVIEW_ROWS)}
        summary={analysis ? summarizePreview(rows) : undefined}
        hasSample={!!analysis}
        ready={coreMapped}
        fresh={mode === 'new'}
      />
    </aside>
  </div>

  <div class="sticky bottom-0 z-10 -mx-6 mt-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-2.5 border-t border-border bg-surface px-6 py-3">
    <span class="mr-auto text-sm {saveError || (blocked && status.tone !== 'todo') ? 'text-danger' : 'text-text'}">{saveNote}</span>
    <button type="button" class={SECONDARY_BUTTON} onclick={onCancel}>Cancel</button>
    <button type="button" class={PRIMARY_BUTTON} disabled={blocked || saving} onclick={save}>
      {saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save importer'}
    </button>
  </div>
</div>
