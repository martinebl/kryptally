<script lang="ts">
  import type { CustomImporterConfig, FeeCurrencySource, QuoteCurrencySource } from '$lib/types';
  import type { ConfigIssue, SectionState, WorkedExample } from '$lib/importers/custom';
  import { PREPROCESSORS } from '$lib/preprocessors';
  import EditorSection from '$lib/components/importers/editor/EditorSection.svelte';
  import Segmented from '$lib/components/importers/editor/Segmented.svelte';
  import CurrencyExamples from '$lib/components/importers/editor/CurrencyExamples.svelte';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import { HINT, INPUT, LABEL, MONO_INPUT, SELECT } from '$lib/components/importers/styles';

  interface Props {
    draft: CustomImporterConfig;
    badge: SectionState;
    issues: ConfigIssue[];
    /** Undefined without a sample. */
    examples: WorkedExample[] | undefined;
  }

  let { draft = $bindable(), badge, issues, examples }: Props = $props();

  type QuoteMode = QuoteCurrencySource['mode'] | 'none';
  type FeeMode = FeeCurrencySource['mode'] | 'auto';

  const QUOTE_MODES: { value: QuoteMode; label: string }[] = [
    { value: 'none', label: 'Not in the file' },
    { value: 'fixed', label: 'Same for every row' },
    { value: 'column', label: 'From a column' },
    { value: 'embedded', label: 'Inside the value (“12 EUR”)' },
  ];

  const FEE_MODES: { value: FeeMode; label: string }[] = [
    { value: 'auto', label: 'Automatic: quote currency, else the asset' },
    { value: 'quote', label: 'Always the quote currency' },
    { value: 'asset', label: 'Always the asset itself' },
    { value: 'fixed', label: 'Same for every row' },
    { value: 'column', label: 'From a column' },
    { value: 'embedded', label: 'Inside the fee value (“0.5 EUR”)' },
  ];

  /** A fresh source for a mode, keeping a code or column the user already entered. */
  const sourceFor = (mode: FeeMode | QuoteMode, current: FeeCurrencySource | undefined): FeeCurrencySource | undefined => {
    if (mode === 'fixed') return { mode, value: current?.mode === 'fixed' ? current.value : '' };
    if (mode === 'column') return { mode, column: current?.mode === 'column' ? current.column : '' };
    if (mode === 'embedded' || mode === 'quote' || mode === 'asset') return { mode };
    return undefined;
  };

  const togglePreprocessor = (id: string) => {
    draft.preprocessors = draft.preprocessors.includes(id)
      ? draft.preprocessors.filter((p) => p !== id)
      : [...draft.preprocessors, id];
  };
</script>

{#snippet columnNote(column: string)}
  <p class="mt-2 text-sm text-text">
    Column:
    <span class="font-mono text-xs font-medium {column ? 'text-text-heading' : 'text-danger'}">{column || 'none chosen yet'}</span>
    <a href="#{SECTION_IDS.columns}" class="ml-1 text-xs text-accent">change in Columns</a>
  </p>
{/snippet}

{#snippet codeInput(source: { value: string }, id: string)}
  <label class="mt-2.5 flex items-center gap-2 text-sm text-text">
    Currency code
    <input {id} class="{MONO_INPUT} w-24" maxlength="10" placeholder="EUR" bind:value={source.value} />
  </label>
{/snippet}

<EditorSection section="currencies" number={4} title="Currencies & options" badge={badge} {issues}>
  <div class="mb-5">
    <span class="text-sm font-semibold text-text-heading">Quote currency</span>
    <p class="mb-2 text-xs leading-relaxed text-text">
      The currency that Total value and Unit price are in. A crypto quote (BTC, USDT…) turns a buy or sell into a crypto-to-crypto trade.
    </p>
    <Segmented
      label="Quote currency"
      options={QUOTE_MODES}
      value={draft.quoteCurrency?.mode ?? 'none'}
      onchange={(mode) => { draft.quoteCurrency = sourceFor(mode, draft.quoteCurrency) as QuoteCurrencySource | undefined; }}
    />
    {#if draft.quoteCurrency?.mode === 'fixed'}
      {@render codeInput(draft.quoteCurrency, 'quote-value')}
    {:else if draft.quoteCurrency?.mode === 'column'}
      {@render columnNote(draft.quoteCurrency.column)}
    {/if}
  </div>

  <div class="mb-4">
    <label for="fee-mode" class={LABEL}>Fee currency</label>
    <select
      id="fee-mode"
      class={SELECT}
      value={draft.feeCurrency?.mode ?? 'auto'}
      onchange={(e) => { draft.feeCurrency = sourceFor(e.currentTarget.value as FeeMode, draft.feeCurrency); }}
    >
      {#each FEE_MODES as m (m.value)}
        <option value={m.value}>{m.label}</option>
      {/each}
    </select>
    {#if draft.feeCurrency?.mode === 'fixed'}
      {@render codeInput(draft.feeCurrency, 'fee-value')}
    {:else if draft.feeCurrency?.mode === 'column'}
      {@render columnNote(draft.feeCurrency.column)}
    {/if}
  </div>

  <CurrencyExamples {draft} {examples} />

  <div class="flex flex-wrap gap-x-6 gap-y-4">
    <div class="min-w-56 flex-1">
      <label for="notes-prefix" class={LABEL}>Notes prefix</label>
      <input id="notes-prefix" class={INPUT} placeholder="Optional, e.g. tx: " bind:value={draft.notesPrefix} />
      <p class={HINT}>Added before the Notes column's text.</p>
    </div>
    <fieldset class="min-w-64 flex-1">
      <legend class={LABEL}>Import options</legend>
      {#each Object.values(PREPROCESSORS) as p (p.id)}
        <label class="flex cursor-pointer items-start gap-2.5">
          <input type="checkbox" class="mt-1 size-4 shrink-0 accent-accent" checked={draft.preprocessors.includes(p.id)} onchange={() => togglePreprocessor(p.id)} />
          <span>
            <span class="block text-sm text-text-heading">{p.label}</span>
            <span class="block text-xs leading-relaxed text-text">{p.description}</span>
          </span>
        </label>
      {/each}
    </fieldset>
  </div>
</EditorSection>
