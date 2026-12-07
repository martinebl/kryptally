<script lang="ts">
  import { DELIMITER_LABELS, plural } from '$lib/components/importers/labels';
  import { CARD, GHOST_BUTTON, SECONDARY_BUTTON } from '$lib/components/importers/styles';

  interface Props {
    /** Loaded sample, if any. */
    sample: { name: string; rows: number; columns: number; delimiter: ',' | ';' | '\t' } | undefined;
    /** A new importer gets a large dropzone; a saved or duplicated one a slim one. */
    large: boolean;
    onload: (file: File) => void;
    onremove: () => void;
  }

  const { sample, large, onload, onremove }: Props = $props();

  const pick = (e: Event & { currentTarget: HTMLInputElement }) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (file) onload(file);
  };
</script>

{#if sample}
  <div class="{CARD} mb-5 flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3">
    <span class="font-mono text-xs font-semibold tracking-wider text-text-muted uppercase">Sample</span>
    <span class="font-mono text-sm font-medium text-text-heading">{sample.name}</span>
    <span class="text-sm text-text">
      {plural(sample.rows, 'row')} · {plural(sample.columns, 'column')} · {DELIMITER_LABELS[sample.delimiter]}
    </span>
    <span class="flex-1"></span>
    <span class="text-xs text-text-muted">Only read here. Not imported or stored.</span>
    <label class="{SECONDARY_BUTTON} inline-block">
      Replace
      <input type="file" accept=".csv,text/csv,text/plain" class="sr-only" aria-label="Replace sample file" onchange={pick} />
    </label>
    <button type="button" class={GHOST_BUTTON} onclick={onremove}>Remove</button>
  </div>
{:else}
  <label
    class="relative mb-5 flex cursor-pointer flex-wrap items-center gap-3.5 rounded-xl border-2 border-dashed border-border bg-bg-card transition-colors hover:border-accent
      {large ? 'px-6 py-7' : 'px-5 py-4'}"
  >
    <input type="file" accept=".csv,text/csv,text/plain" class="sr-only" aria-label="Sample file" onchange={pick} />
    <svg aria-hidden="true" class="size-6 shrink-0 text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line>
    </svg>
    <span class="min-w-60 flex-1">
      <span class="mb-0.5 block text-sm font-semibold text-text-heading">{large ? 'Start with a sample of the export' : 'No sample loaded'}</span>
      <span class="block text-sm leading-relaxed text-text">
        {large
          ? 'Kryptally lists its columns, detects the separator, and previews the result. The file is only read here, never imported or stored.'
          : 'Load a recent export to check this importer against real rows. It is only read here, never stored.'}
      </span>
    </span>
    <span class={SECONDARY_BUTTON}>Choose a CSV export</span>
  </label>
{/if}
