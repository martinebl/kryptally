<script lang="ts">
  import type { ColumnRole, ColumnRow } from '$lib/importers/custom';
  import { COLUMN_ROLES } from '$lib/importers/custom';
  import { ROLE_LABELS } from '$lib/components/importers/labels';
  import { LINK_BUTTON, MUTED_LINK_BUTTON, SELECT } from '$lib/components/importers/styles';

  interface Props {
    row: ColumnRow;
    /** First value in the sample, or undefined without a sample. */
    example: string | undefined;
    /** A sample header to use instead, when this column isn't in the sample. */
    suggestion: string | undefined;
    /** A role this unused column's name suggests. */
    suggestedRole: ColumnRole | undefined;
    onrole: (role: ColumnRole | null, replacing: ColumnRole | undefined) => void;
    ontoggle: () => void;
    onremove: () => void;
    onrename: (to: string) => void;
  }

  const { row, example, suggestion, suggestedRole, onrole, ontoggle, onremove, onrename }: Props = $props();

  const primary = $derived(row.roles[0]);
  const used = $derived(row.roles.length > 0 || row.required);
  const missing = $derived(row.inSample === false);
</script>

<tr class="border-t border-border-soft {missing ? 'bg-warning-bg' : ''}">
  <td class="px-3.5 py-2 align-middle">
    {#if row.locked}
      <span class="inline-flex items-center gap-1.5 text-xs text-text-heading" title="Always required: this column holds the {ROLE_LABELS[primary ?? 'date'].toLowerCase()}">
        <svg aria-hidden="true" class="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 018 0v4"></path>
        </svg>
        Required
      </span>
    {:else}
      <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs text-text">
        <input type="checkbox" class="size-4 accent-accent" checked={row.required} onchange={ontoggle} aria-label="Require {row.name} in every file" />
        {row.required ? 'Required' : 'Optional'}
      </label>
    {/if}
  </td>
  <td class="min-w-0 px-3.5 py-2 align-middle">
    <span
      class="font-mono text-sm break-words {used ? 'font-medium text-text-heading' : 'text-text-muted'}
        {missing ? 'underline decoration-warning decoration-wavy underline-offset-4' : ''}"
    >{row.name}</span>
    {#if missing}
      <span class="mt-1 flex flex-wrap items-center gap-1.5">
        <span class="text-xs font-semibold text-warning">Not in your sample</span>
        {#if suggestion}
          <button type="button" class={LINK_BUTTON} onclick={() => onrename(suggestion)}>Use “{suggestion}”</button>
        {/if}
        <button type="button" class={MUTED_LINK_BUTTON} onclick={onremove}>Remove</button>
      </span>
    {/if}
  </td>
  <td class="max-w-40 truncate px-3.5 py-2 align-middle font-mono text-xs {example ? 'text-text' : 'text-text-faint'}">
    {example === undefined || missing ? '—' : example || '(blank)'}
  </td>
  <td class="px-3.5 py-2 align-middle">
    <select
      class="{SELECT} w-full {primary ? 'font-semibold' : 'text-text'}"
      aria-label="Role of {row.name}"
      value={primary ?? ''}
      onchange={(e) => onrole((e.currentTarget.value || null) as ColumnRole | null, primary)}
    >
      <option value="">Not used</option>
      {#each COLUMN_ROLES as role (role)}
        <option value={role}>{ROLE_LABELS[role]}</option>
      {/each}
    </select>
    {#if suggestedRole && !primary}
      <span class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        Looks like
        <button type="button" class={LINK_BUTTON} onclick={() => onrole(suggestedRole, undefined)} aria-label="Use {row.name} as {ROLE_LABELS[suggestedRole]}">{ROLE_LABELS[suggestedRole]}</button>
      </span>
    {/if}
    {#each row.roles.slice(1) as role (role)}
      <span class="mt-1 mr-1 inline-flex items-center gap-1 rounded-md border border-border px-1.5 text-xs text-text">
        also {ROLE_LABELS[role]}
        <button type="button" class="cursor-pointer border-none bg-transparent p-0 text-text-muted hover:text-danger" aria-label="Stop using {row.name} as {ROLE_LABELS[role]}" onclick={() => onrole(null, role)}>✕</button>
      </span>
    {/each}
  </td>
</tr>
