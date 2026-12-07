<script lang="ts">
  import type { CustomImporterConfig } from '$lib/types';
  import type { WorkedExample } from '$lib/importers/custom';
  import { describeExample } from '$lib/components/importers/labels';
  import { PANEL_TITLE } from '$lib/components/importers/styles';

  interface Props {
    draft: CustomImporterConfig;
    /** Undefined without a sample. */
    examples: WorkedExample[] | undefined;
  }

  const { draft, examples }: Props = $props();

  /** Without a sample, a one-line summary of the settings. */
  const summary = $derived.by(() => {
    const q = draft.quoteCurrency;
    const quote =
      q?.mode === 'fixed' ? (q.value.trim() ? `Every value is read as ${q.value.trim()}.` : 'Enter the currency every value is in.')
      : q?.mode === 'column' ? `Each row's currency is read from ${q.column ? `“${q.column}”` : 'a column'}.`
      : q?.mode === 'embedded' ? 'Each value carries its own currency, like “12 EUR”.'
      : 'Values have no currency, so they are priced later.';
    const f = draft.feeCurrency;
    const fee =
      f === undefined ? 'Fees are in the quote currency, else in the asset.'
      : f.mode === 'quote' ? 'Fees are in the quote currency.'
      : f.mode === 'asset' ? 'Fees are in the asset itself.'
      : f.mode === 'fixed' ? `Fees are in ${f.value.trim() || 'a fixed currency'}.`
      : f.mode === 'column' ? `Fee currencies are read from ${f.column ? `“${f.column}”` : 'a column'}.`
      : 'Each fee carries its own currency.';
    return `${quote} ${fee}`;
  });
</script>

<div class="mb-5 rounded-lg bg-bg-card px-3.5 py-3">
  <p class="{PANEL_TITLE} mb-2">{examples ? 'How your sample is read' : 'Example'}</p>
  {#if !examples}
    <p class="text-sm leading-relaxed text-text">{summary}</p>
  {:else if examples.length === 0}
    <p class="text-sm leading-relaxed text-text">No row in your sample has a value or a fee to show yet.</p>
  {:else}
    <ul>
      {#each examples as e (e.reason)}
        <li class="flex flex-wrap gap-x-2.5 gap-y-1 py-0.5 text-sm leading-relaxed text-text">
          <span class="min-w-14 font-mono text-xs leading-relaxed text-text-muted">Line {e.line}</span>
          <span class="flex-1 basis-64">{describeExample(e, draft.feeCurrency === undefined)}</span>
        </li>
      {/each}
    </ul>
  {/if}
</div>
