<script lang="ts">
  import type { CustomImporterConfig, RowKind, RowTypeConfig } from '$lib/types';
  import { MATCH_MODES, ROW_KINDS } from '$lib/types';
  import type { ConfigIssue, SectionState, TypeStats } from '$lib/importers/custom';
  import { ruleForValue, setTypeConfig } from '$lib/importers/custom';
  import EditorSection from '$lib/components/importers/editor/EditorSection.svelte';
  import Segmented from '$lib/components/importers/editor/Segmented.svelte';
  import TypeValues from '$lib/components/importers/editor/TypeValues.svelte';
  import { KIND_LABELS, KIND_SHORT_LABELS, MATCH_LABELS, SECTION_IDS } from '$lib/components/importers/labels';
  import { ICON_BUTTON, LABEL, MONO_INPUT, SECONDARY_BUTTON, SELECT } from '$lib/components/importers/styles';

  interface Props {
    draft: CustomImporterConfig;
    badge: SectionState;
    issues: ConfigIssue[];
    stats: TypeStats | undefined;
  }

  let { draft = $bindable(), badge, issues, stats }: Props = $props();

  /** The rules, kept while "Same for every row" is picked so switching back restores them. */
  let stashed: RowTypeConfig | undefined;

  const setMode = (mode: RowTypeConfig['mode']) => {
    if (mode === draft.type.mode) return;
    if (draft.type.mode === 'column') stashed = $state.snapshot(draft.type);
    draft = setTypeConfig(draft, mode === 'fixed' ? { mode: 'fixed', kind: 'buy' } : (stashed ?? { mode: 'column', rules: [] }));
  };

  const editRules = (fn: (type: Extract<RowTypeConfig, { mode: 'column' }>) => RowTypeConfig) => {
    if (draft.type.mode === 'column') draft.type = fn(draft.type);
  };

  const moveUp = (i: number) =>
    editRules((t) => ({ ...t, rules: t.rules.map((r, j) => (j === i - 1 ? t.rules[i] : j === i ? t.rules[i - 1] : r)) }));

  const addRules = (values: string[]) => editRules((t) => ({ ...t, rules: [...t.rules, ...values.map(ruleForValue)] }));
</script>

<EditorSection section="type" number={3} title="Transaction type" badge={badge} {issues}>
  <div class="mb-4 flex flex-wrap items-center gap-2.5">
    <Segmented
      label="Where the transaction type comes from"
      options={[{ value: 'column', label: 'From a column, using rules' }, { value: 'fixed', label: 'Same for every row' }]}
      value={draft.type.mode}
      onchange={setMode}
    />
    {#if draft.type.mode === 'column'}
      <span class="text-sm text-text">
        Column:
        {#if draft.columns.type}
          <span class="font-mono text-xs font-medium text-text-heading">{draft.columns.type}</span>
        {:else}
          <a href="#{SECTION_IDS.columns}" class="font-mono text-xs font-medium text-danger">none chosen yet</a>
        {/if}
      </span>
    {:else}
      <select class={SELECT} aria-label="Type for every row" bind:value={draft.type.kind}>
        {#each ROW_KINDS as kind (kind)}
          <option value={kind}>{KIND_LABELS[kind]}</option>
        {/each}
      </select>
    {/if}
  </div>

  {#if draft.type.mode === 'column'}
    {@const type = draft.type}
    <div class="flex flex-wrap items-start gap-5">
      <div class="min-w-0 flex-3 basis-96">
        <p class="text-sm font-semibold text-text-heading">Rules</p>
        <p class="mb-2.5 text-xs leading-relaxed text-text">Checked top to bottom, ignoring upper/lower case. The first match wins.</p>
        {#if type.rules.length === 0}
          <p class="mb-2 rounded-lg border border-dashed border-border p-3.5 text-sm text-text">No rules yet.</p>
        {/if}
        <ol class="flex flex-col gap-1.5">
          {#each type.rules as rule, i (i)}
            {@const hits = stats?.ruleHits[i]}
            <li class="flex flex-wrap items-center gap-1.5 rounded-lg bg-bg-card p-1.5">
              <span class="w-5 text-right font-mono text-xs text-text-muted">{i + 1}</span>
              <select class={SELECT} aria-label="Match mode for rule {i + 1}" bind:value={rule.match}>
                {#each MATCH_MODES as mode (mode)}
                  <option value={mode}>{MATCH_LABELS[mode]}</option>
                {/each}
              </select>
              <input class="{MONO_INPUT} min-w-24 flex-1 basis-28" aria-label="Value for rule {i + 1}" placeholder="Value" bind:value={rule.value} />
              <span aria-hidden="true" class="text-text-muted">→</span>
              <select class={SELECT} aria-label="Type for rule {i + 1}" bind:value={rule.kind}>
                {#each ROW_KINDS as kind (kind)}
                  <option value={kind}>{KIND_SHORT_LABELS[kind]}</option>
                {/each}
              </select>
              {#if hits !== undefined}
                <span class="min-w-14 text-right font-mono text-xs {hits === 0 ? 'text-warning' : 'text-text-muted'}">{hits} rows</span>
              {/if}
              <button type="button" class={ICON_BUTTON} aria-label="Move rule {i + 1} up" disabled={i === 0} onclick={() => moveUp(i)}>↑</button>
              <button
                type="button"
                class={ICON_BUTTON}
                aria-label="Remove rule {i + 1}"
                onclick={() => editRules((t) => ({ ...t, rules: t.rules.filter((_, j) => j !== i) }))}
              >✕</button>
            </li>
          {/each}
        </ol>
        <button
          type="button"
          class="{SECONDARY_BUTTON} mt-2.5"
          onclick={() => editRules((t) => ({ ...t, rules: [...t.rules, { match: 'equals', value: '', kind: 'buy' }] }))}
        >+ Add rule</button>

        <div class="mt-4">
          <label for="fallback" class={LABEL}>When no rule matches</label>
          <select
            id="fallback"
            class={SELECT}
            value={type.fallback ?? ''}
            onchange={(e) => {
              const v = e.currentTarget.value;
              editRules((t) => ({ ...t, fallback: v === '' ? undefined : (v as RowKind) }));
            }}
          >
            <option value="">Stop the import with an error</option>
            {#each ROW_KINDS as kind (kind)}
              <option value={kind}>{KIND_LABELS[kind]}</option>
            {/each}
          </select>
        </div>
      </div>

      <TypeValues {stats} fallback={type.fallback} onadd={addRules} />
    </div>
  {/if}
</EditorSection>
