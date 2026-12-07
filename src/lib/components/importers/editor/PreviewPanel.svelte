<script lang="ts">
  import type BigNumber from 'bignumber.js';
  import type { PreviewRow, PreviewSummary } from '$lib/importers/custom';
  import Badge from '$lib/components/common/Badge.svelte';
  import KindBadge from '$lib/components/importers/editor/KindBadge.svelte';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import { CARD } from '$lib/components/importers/styles';

  interface Props {
    /** The rows to show (the first few). */
    rows: PreviewRow[];
    summary: PreviewSummary | undefined;
    hasSample: boolean;
    /** Date, Asset and Amount are mapped. */
    ready: boolean;
    /** The user is creating a fresh importer (changes the empty-state wording). */
    fresh: boolean;
  }

  const { rows, summary, hasSample, ready, fresh }: Props = $props();

  const leg = (asset?: string, amount?: BigNumber) => (asset && amount ? `${amount.toFixed()} ${asset}` : '—');

  const CELL = 'px-2 py-1.5 whitespace-nowrap';
</script>

<div class="{CARD} overflow-hidden">
  <div class="flex flex-wrap items-baseline justify-between gap-x-2.5 gap-y-1 border-b border-border px-4 py-3">
    <h3 class="text-sm font-semibold text-text-heading">Preview</h3>
    {#if hasSample && !ready}
      <span class="text-xs text-text">Map Date, Asset and Amount to see a preview</span>
    {:else if summary?.firstFailureLine !== undefined}
      <span class="text-xs font-semibold text-danger">Import would stop at line {summary.firstFailureLine}</span>
    {:else if summary}
      <span class="text-xs font-semibold text-success">
        {summary.transactions} transaction{summary.transactions === 1 ? '' : 's'} from {summary.rows} row{summary.rows === 1 ? '' : 's'}{summary.ignored ? ` · ${summary.ignored} ignored` : ''}
      </span>
    {/if}
  </div>

  {#if !hasSample}
    <p class="px-4 py-5 text-sm leading-relaxed text-text">
      {fresh
        ? 'Load a sample to see how its first rows will be imported. It isn’t stored, so you can use your real export.'
        : 'Samples aren’t stored with the importer. Load a recent export to check your changes against real rows.'}
    </p>
  {:else if ready}
    <div class="overflow-x-auto">
      <table class="w-full min-w-md text-left font-mono text-xs" aria-label="Preview of the first rows">
        <thead class="text-text-muted uppercase">
          <tr>
            <th scope="col" class="{CELL} pl-4 font-semibold">Line</th>
            <th scope="col" class="{CELL} font-semibold">Date</th>
            <th scope="col" class="{CELL} font-semibold">Type</th>
            <th scope="col" class="{CELL} font-semibold">Sent</th>
            <th scope="col" class="{CELL} font-semibold">Received</th>
            <th scope="col" class="{CELL} text-right font-semibold">Fee</th>
            <th scope="col" class="{CELL} pr-4 text-right font-semibold">Value</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.line)}
            {@const o = row.outcome}
            {@const failed = o.status === 'no-rule' || o.status === 'error'}
            <tr class="border-t border-border-soft {failed ? 'bg-danger-bg' : ''} {o.status === 'ignored' ? 'opacity-60' : ''}">
              <td class="{CELL} pl-4 text-text-muted">{row.line}</td>
              {#if o.status === 'ok'}
                <td class="{CELL} text-text">{o.tx.date.toISOString().slice(0, 10)}</td>
                <td class={CELL}><KindBadge kind={o.kind} /></td>
                <td class="{CELL} text-text-heading">{leg(o.tx.fromAsset, o.tx.fromAmount)}</td>
                <td class="{CELL} text-text-heading">{leg(o.tx.toAsset, o.tx.toAmount)}</td>
                <td class="{CELL} text-right text-text">{leg(o.tx.feeAsset, o.tx.feeAmount)}</td>
                {#if o.tx.fiatValue && o.tx.fiatCurrency}
                  <td class="{CELL} pr-4 text-right text-text-heading">{o.tx.fiatValue.toFixed()} {o.tx.fiatCurrency}</td>
                {:else}
                  <td class="{CELL} pr-4 text-right font-sans text-text-muted italic">priced later</td>
                {/if}
              {:else}
                <td class={CELL}></td>
                <td class={CELL}>
                  {#if o.status === 'no-rule'}<KindBadge kind={undefined} />
                  {:else if o.status === 'ignored'}<KindBadge kind="ignore" />
                  {:else}<Badge variant="outlined" color="danger">Error</Badge>{/if}
                </td>
                <td colspan="4" class={CELL}></td>
              {/if}
            </tr>
            {#if failed}
              <tr class="bg-danger-bg">
                <td colspan="7" class="px-4 pb-2 font-sans text-xs leading-relaxed text-danger">
                  {#if o.status === 'no-rule'}
                    No rule matches the type “{o.value}”, so the import would stop here.
                    <a href="#{SECTION_IDS.type}" class="font-semibold text-danger">Add a rule</a>
                  {:else if o.status === 'error'}
                    {o.message}. The import would stop here.
                  {/if}
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>
    <p class="border-t border-border-soft px-4 py-2.5 text-xs text-text">
      Showing the first {rows.length} rows. “Priced later” values are looked up when you import.
    </p>
  {/if}
</div>
