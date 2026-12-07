<script lang="ts">
  import type { RowKind } from '$lib/types';
  import type { TypeStats } from '$lib/importers/custom';
  import KindBadge from '$lib/components/importers/editor/KindBadge.svelte';
  import { plural } from '$lib/components/importers/labels';
  import { LINK_BUTTON, MUTED_LINK_BUTTON, SECONDARY_BUTTON } from '$lib/components/importers/styles';

  interface Props {
    /** Undefined without a sample (or without a type column in it). */
    stats: TypeStats | undefined;
    fallback: RowKind | undefined;
    onadd: (values: string[]) => void;
  }

  const { stats, fallback, onadd }: Props = $props();

  /** A blank value can't get an `equals` rule (rules need a value), so it is left to the fallback. */
  const unmatched = $derived(stats?.values.filter((v) => v.kind === undefined && v.value !== '').map((v) => v.value) ?? []);
</script>

<div class="min-w-60 flex-2">
  <p class="text-sm font-semibold text-text-heading">Values in your sample</p>
  {#if stats}
    <p class="mb-2.5 text-xs leading-relaxed text-text">What each value becomes with the rules as they are now.</p>
    <ul class="overflow-hidden rounded-lg border border-border" aria-label="Type values in your sample">
      {#each stats.values as v (v.value)}
        {@const viaFallback = v.ruleIndex < 0 && v.kind !== undefined}
        <li class="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-border-soft px-3 py-2 not-first:border-t {v.kind === undefined ? 'bg-danger-bg' : ''}">
          <span class="min-w-0 flex-auto font-mono text-xs text-text-heading">{v.value || '(blank)'}</span>
          <span class="font-mono text-xs text-text-muted">{plural(v.count, 'row')}</span>
          {#if v.value === ''}
            <span class="text-xs text-text-muted">uses the fallback</span>
          {:else if v.kind === undefined}
            <button type="button" class={LINK_BUTTON} onclick={() => onadd([v.value])}>+ Add rule</button>
          {:else if viaFallback}
            <button type="button" class={MUTED_LINK_BUTTON} onclick={() => onadd([v.value])}>+ Add rule</button>
          {/if}
          <KindBadge kind={v.kind} suffix={viaFallback && fallback ? ' (fallback)' : ''} />
        </li>
      {/each}
    </ul>
    {#if unmatched.length > 1}
      <button type="button" class="{SECONDARY_BUTTON} mt-2.5" onclick={() => onadd(unmatched)}>Add rules for {unmatched.length} unmatched values</button>
    {/if}
  {:else}
    <p class="mt-2 rounded-lg border border-dashed border-border p-3.5 text-sm leading-relaxed text-text">
      Load a sample to see every type value in it, how many rows have it, and what your rules turn it into.
    </p>
  {/if}
</div>
