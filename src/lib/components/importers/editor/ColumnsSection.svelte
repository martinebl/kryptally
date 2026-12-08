<script lang="ts">
  import type { CustomImporterConfig } from '$lib/types';
  import type { ConfigIssue, SectionState } from '$lib/importers/custom';
  import {
    COLUMN_ROLES,
    addColumn,
    applySuggestions,
    columnForRole,
    columnRows,
    removeColumn,
    renameColumn,
    setRole,
    suggestHeader,
    suggestRoles,
    toggleRequired,
  } from '$lib/importers/custom';
  import EditorSection from '$lib/components/importers/editor/EditorSection.svelte';
  import ColumnTableRow from '$lib/components/importers/editor/ColumnTableRow.svelte';
  import { ROLE_LABELS, plural } from '$lib/components/importers/labels';
  import { MONO_INPUT, SECONDARY_BUTTON } from '$lib/components/importers/styles';

  interface Props {
    draft: CustomImporterConfig;
    /** Columns kept in the table without a sample (from the saved config and "Add column"). */
    listed: string[];
    badge: SectionState;
    issues: ConfigIssue[];
    gentle: boolean;
    /** The sample's header row; empty without a sample. */
    headers: string[];
    /** The sample's first data row, by header. */
    firstRow: Record<string, string> | undefined;
    /** Picks a date format for the sample's dates; applied when the date column changes. */
    fitDates: (c: CustomImporterConfig) => CustomImporterConfig;
  }

  let { draft = $bindable(), listed = $bindable(), badge, issues, gentle, headers, firstRow, fitDates }: Props = $props();

  let newColumn = $state('');

  const hasSample = $derived(headers.length > 0);
  const rows = $derived(columnRows(draft, headers, listed));
  const coreRoleSet = $derived(new Set(['date', 'asset', 'amount', ...(draft.type.mode === 'column' ? ['type'] : [])]));
  const suggestions = $derived(suggestRoles(draft, headers));
  const suggestedRoles = $derived(new Map(suggestions.map((s) => [s.column, s.role])));
  const stripRoles = $derived(COLUMN_ROLES.filter((r) => r !== 'feeCurrency' && (r !== 'type' || draft.type.mode === 'column')));

  const edit = (next: CustomImporterConfig) => {
    draft = next.columns.date !== draft.columns.date ? fitDates(next) : next;
  };

  const add = () => {
    const name = newColumn.trim();
    if (name === '') return;
    draft = addColumn(draft, name);
    listed = [...listed.filter((c) => c !== name), name];
    newColumn = '';
  };

  const remove = (name: string) => {
    edit(removeColumn(draft, name));
    listed = listed.filter((c) => c !== name);
  };

  const rename = (from: string, to: string) => {
    edit(renameColumn(draft, from, to));
    listed = listed.filter((c) => c !== from);
  };
</script>

<EditorSection section="columns" number={2} title="Columns" badge={badge} {issues}>
  {#snippet intro()}
    <p class="-mt-2 mb-3.5 text-sm leading-relaxed text-text">
      One row per column in your file. Give a role to each column Kryptally should read. Columns marked
      <span class="font-semibold text-text-heading">In every file</span> identify this format: a file is recognised only if it has
      all of them. Date, Asset, Amount and Type are always included, so they follow the column you pick.
    </p>
  {/snippet}

  <ul class="mb-3.5 flex flex-wrap gap-1.5" aria-label="Roles">
    {#each stripRoles as role (role)}
      {@const column = columnForRole(draft, role)}
      {@const needed = coreRoleSet.has(role)}
      <li
        class="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs
          {column ? 'border-border bg-bg-card text-text-heading'
          : needed && !gentle ? 'border-danger-border bg-danger-bg text-danger'
          : 'border-dashed border-border text-text-muted'}"
      >
        <span class="font-semibold">{ROLE_LABELS[role]}{needed ? '*' : ''}</span>
        <span class="font-mono">{column ?? (needed ? 'needed' : '—')}</span>
      </li>
    {/each}
  </ul>

  {#if suggestions.length > 1}
    <div class="mb-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-bg-card px-3.5 py-2.5 text-sm text-text">
      <span>{plural(suggestions.length, 'column')} in your sample have names that suggest a role.</span>
      <button type="button" class={SECONDARY_BUTTON} onclick={() => edit(applySuggestions(draft, suggestions))}>
        Use {suggestions.length} suggested roles
      </button>
    </div>
  {/if}

  <div class="overflow-x-auto rounded-lg border border-border">
    <table class="w-full min-w-xl text-left">
      <caption class="sr-only">Columns in the file</caption>
      <thead class="bg-bg-card font-mono text-xs tracking-wider text-text-muted uppercase">
        <tr>
          <th scope="col" class="w-32 px-3.5 py-2 font-semibold">In every file</th>
          <th scope="col" class="px-3.5 py-2 font-semibold">Column in file</th>
          <th scope="col" class="px-3.5 py-2 font-semibold">{hasSample ? 'First value' : 'Example'}</th>
          <th scope="col" class="w-48 px-3.5 py-2 font-semibold">Role</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.name)}
          <ColumnTableRow
            {row}
            example={firstRow ? (firstRow[row.name] ?? '').trim() : undefined}
            suggestion={row.inSample === false ? suggestHeader(row.name, headers) : undefined}
            suggestedRole={suggestedRoles.get(row.name)}
            onrole={(role, replacing) => edit(setRole(draft, row.name, role, replacing))}
            ontoggle={() => { draft = toggleRequired(draft, row.name); }}
            onremove={() => remove(row.name)}
            onrename={(to) => rename(row.name, to)}
          />
        {:else}
          <tr>
            <td colspan="4" class="px-3.5 py-5 text-center text-sm leading-relaxed text-text">
              Load a sample to list its columns here, or add them one by one below.
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <form class="mt-3 flex flex-wrap items-center gap-2" onsubmit={(e) => { e.preventDefault(); add(); }}>
    <label for="add-column" class="text-sm text-text">{hasSample ? 'Column not in this sample?' : 'Add a column by its header name'}</label>
    <input id="add-column" class="{MONO_INPUT} min-w-48 flex-1" placeholder="Exact header name" bind:value={newColumn} />
    <button type="submit" class={SECONDARY_BUTTON}>Add column</button>
  </form>

  <div class="mt-4 rounded-lg bg-bg-card px-3.5 py-3 text-sm leading-relaxed text-text">
    <span class="font-semibold text-text-heading">Recognised by {draft.requiredColumns.length} column{draft.requiredColumns.length === 1 ? '' : 's'}:</span>
    <span class="font-mono text-xs">{draft.requiredColumns.length > 0 ? draft.requiredColumns.join(' · ') : 'none yet'}</span>
    {#if hasSample && draft.requiredColumns.length > 0 && draft.requiredColumns.length <= 4}
      {@const candidate = columnForRole(draft, 'txId')}
      <p class="mt-1 text-xs text-text">
        Tip: also require a column only this exchange uses{#if candidate && !draft.requiredColumns.includes(candidate)}, such as <span class="font-mono">{candidate}</span>{/if}, so
        other exchanges' files with similar headers aren't picked up by mistake.
      </p>
    {/if}
  </div>
</EditorSection>
