<script lang="ts">
  import type { CustomImporterConfig, DateFormatId } from '$lib/types';
  import { DATE_FORMAT_IDS } from '$lib/types';
  import type { ConfigIssue, SectionState } from '$lib/importers/custom';
  import EditorSection from '$lib/components/importers/editor/EditorSection.svelte';
  import Segmented from '$lib/components/importers/editor/Segmented.svelte';
  import { HINT, INPUT, INPUT_ERROR, LABEL, MONO_INPUT } from '$lib/components/importers/styles';

  interface Props {
    draft: CustomImporterConfig;
    badge: SectionState;
    issues: ConfigIssue[];
    /** Show the name field as wrong (taken, or missing once Save was tried). */
    nameError: boolean;
    hasSample: boolean;
    /** Formats that read the sample's dates. */
    fittingFormats: DateFormatId[];
  }

  let { draft = $bindable(), badge, issues, nameError, hasSample, fittingFormats }: Props = $props();

  /** The sample has dates a format could read, but no selected format reads them all. */
  const unpicked = $derived(fittingFormats.length > 0 && !draft.dateFormats.some((f) => fittingFormats.includes(f)));

  const toggleDateFormat = (format: DateFormatId) => {
    draft.dateFormats = draft.dateFormats.includes(format)
      ? draft.dateFormats.filter((f) => f !== format)
      : [...draft.dateFormats, format];
  };
</script>

<EditorSection section="format" number={1} title="Name & file format" badge={badge} {issues}>
  <div class="mb-5">
    <label for="importer-name" class={LABEL}>Name</label>
    <input
      id="importer-name"
      class="{INPUT} {nameError ? INPUT_ERROR : ''}"
      aria-invalid={nameError}
      bind:value={draft.name}
      placeholder="e.g. My Exchange"
    />
    <p class={HINT}>Shown as the exchange on imported transactions. Renaming later won't relabel past imports.</p>
  </div>

  <div class="mb-5 flex flex-wrap gap-x-6 gap-y-4">
    <div class="min-w-56 flex-1">
      <span class={LABEL}>Separator</span>
      <Segmented
        label="Separator"
        options={[{ value: ',', label: 'Comma ,' }, { value: ';', label: 'Semicolon ;' }, { value: '\t', label: 'Tab' }]}
        value={draft.delimiter}
        onchange={(v) => { draft.delimiter = v; }}
      />
      {#if hasSample}<p class={HINT}>Detected from your sample.</p>{/if}
    </div>
    <div class="min-w-56 flex-1">
      <span class={LABEL}>Decimal separator</span>
      <Segmented
        label="Decimal separator"
        options={[{ value: '.', label: '1,234.56' }, { value: ',', label: '1.234,56' }]}
        value={draft.decimalSeparator}
        onchange={(v) => { draft.decimalSeparator = v; }}
      />
    </div>
  </div>

  <div class="mb-5">
    <span class={LABEL}>Header row</span>
    <div class="flex flex-wrap items-center gap-2.5">
      <Segmented
        label="Header row"
        options={[{ value: 'auto', label: 'Find automatically' }, { value: 'skip', label: 'Skip a fixed number of rows' }]}
        value={draft.header.mode}
        onchange={(v) => { draft.header = v === 'skip' ? { mode: 'skip', rows: 0 } : { mode: 'auto' }; }}
      />
      {#if draft.header.mode === 'skip'}
        <label class="flex items-center gap-2 text-sm text-text">
          Rows to skip
          <input id="skip-rows" type="number" min="0" step="1" class="{MONO_INPUT} w-20" bind:value={draft.header.rows} />
        </label>
      {/if}
    </div>
    <p class={HINT}>
      {draft.header.mode === 'auto'
        ? 'Uses the first line that contains every required column. Handy when exports start with a few lines of account details.'
        : 'The header is the first line after the skipped rows.'}
    </p>
  </div>

  <fieldset class="mb-5">
    <legend class="text-sm font-semibold text-text-heading">Date formats</legend>
    <p class="mb-2 text-xs leading-relaxed text-text">
      Tried in the order you pick them (the number on each).{hasSample ? ' ✓ marks a format that reads the dates in your sample.' : ''}
    </p>
    <div class="flex flex-wrap gap-1.5">
      {#each DATE_FORMAT_IDS as format (format)}
        {@const position = draft.dateFormats.indexOf(format)}
        <button
          type="button"
          aria-pressed={position >= 0}
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors
            {position >= 0 ? 'border-accent bg-accent-bg text-text-heading' : 'border-border bg-surface text-text hover:border-accent'}"
          onclick={() => toggleDateFormat(format)}
        >
          {#if position >= 0}<span class="font-bold text-accent">{position + 1}</span>{/if}
          <span>{format}</span>
          {#if fittingFormats.includes(format)}<span class="text-success" title="Reads the dates in your sample">✓</span>{/if}
        </button>
      {/each}
    </div>
    {#if unpicked}
      <p class="mt-2 rounded-lg border border-warning-border bg-warning-bg px-3 py-2 text-xs leading-relaxed text-text-heading" role="note">
        Pick a format marked ✓ so the dates in your sample can be read.{fittingFormats.includes('DD/MM/YYYY HH:mm') && fittingFormats.includes('MM/DD/YYYY HH:mm')
          ? ' Both day-first and month-first fit, so choose the one your exchange uses: 07/03 is 7 March day-first, 3 July month-first.'
          : ''}
      </p>
    {/if}
  </fieldset>

  <div>
    <span class={LABEL}>Dates without a time zone are in</span>
    <Segmented
      label="Time zone"
      options={[{ value: 'utc', label: 'UTC' }, { value: 'local', label: 'My local time' }]}
      value={draft.timezone}
      onchange={(v) => { draft.timezone = v; }}
    />
  </div>
</EditorSection>
