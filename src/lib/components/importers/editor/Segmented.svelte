<script lang="ts" generics="T extends string">
  interface Props {
    label: string;
    options: readonly { value: T; label: string }[];
    value: T;
    onchange: (value: T) => void;
  }

  const { label, options, value, onchange }: Props = $props();
</script>

<div role="radiogroup" aria-label={label} class="inline-flex flex-wrap gap-0.5 rounded-lg border border-border bg-bg-card p-0.5">
  {#each options as option (option.value)}
    {@const on = option.value === value}
    <button
      type="button"
      role="radio"
      aria-checked={on}
      class="cursor-pointer rounded-md border-none px-3 py-1.5 text-sm transition-colors
        {on ? 'bg-surface font-semibold text-text-heading ring-1 ring-border' : 'bg-transparent text-text-muted hover:text-text-heading'}"
      onclick={() => onchange(option.value)}
    >{option.label}</button>
  {/each}
</div>
