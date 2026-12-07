<script lang="ts">
  import type { ChecklistItem, ConfigIssue, Detection, EditorStatus } from '$lib/importers/custom';
  import { SECTION_IDS, SECTION_LABELS, plural } from '$lib/components/importers/labels';
  import { CARD, PANEL_TITLE } from '$lib/components/importers/styles';

  interface Props {
    status: EditorStatus;
    /** The gentle to-do list; empty once it no longer applies. */
    items: ChecklistItem[];
    issues: ConfigIssue[];
    hasSample: boolean;
    detection: Detection | undefined;
    requiredCount: number;
    name: string;
  }

  const { status, items, issues, hasSample, detection, requiredCount, name }: Props = $props();

  const title = $derived(
    status.tone === 'problems'
      ? `${plural(status.errors, 'problem')} to fix before saving${status.warnings ? ` · ${plural(status.warnings, 'warning')}` : ''}`
      : status.tone === 'todo' ? `To finish · ${status.done} of ${status.total} done`
      : status.tone === 'warnings' ? `Ready to save · ${plural(status.warnings, 'warning')}`
      : hasSample ? 'Ready to save. Everything in your sample reads correctly.' : 'Ready to save',
  );

  const BOX = {
    problems: 'border-danger-border bg-danger-bg',
    todo: 'border-border bg-surface',
    warnings: 'border-warning-border bg-warning-bg',
    ready: 'border-success-border bg-success-bg',
  } as const;

  const DOT = { problems: 'bg-danger', todo: 'bg-text-faint', warnings: 'bg-warning', ready: 'bg-success' } as const;
</script>

<div class="rounded-xl border px-4 py-3.5 {BOX[status.tone]}" role="status" aria-label="Status">
  <div class="flex items-center gap-2">
    <span aria-hidden="true" class="size-2.5 shrink-0 rounded-full {DOT[status.tone]}"></span>
    <span class="text-sm font-semibold text-text-heading">{title}</span>
  </div>
  {#if items.length > 0 || issues.length > 0}
    <ul class="mt-2">
      {#each items as item (item.label)}
        <li>
          <a href="#{SECTION_IDS[item.section]}" class="flex items-center gap-2 py-1 text-sm no-underline {item.done ? 'text-text-muted' : 'text-text'}">
            <span aria-hidden="true" class="w-3 shrink-0 font-bold {item.done ? 'text-success' : 'text-text-faint'}">{item.done ? '✓' : '○'}</span>
            <span>{item.label}</span><span class="sr-only">{item.done ? '(done)' : '(to do)'}</span>
          </a>
        </li>
      {/each}
      {#each issues as issue (issue.message)}
        <li>
          <a href="#{SECTION_IDS[issue.section]}" class="flex items-start gap-2 border-t border-border-soft py-1.5 text-xs leading-relaxed text-text no-underline">
            <span aria-hidden="true" class="shrink-0 font-bold {issue.sev === 'error' ? 'text-danger' : 'text-warning'}">{issue.sev === 'error' ? '✕' : '⚠'}</span>
            <span class="flex-1">{issue.message}</span>
            <span class="text-xs whitespace-nowrap text-text-muted">{SECTION_LABELS[issue.section]}</span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<div class="{CARD} px-4 py-3.5">
  <p class="{PANEL_TITLE} mb-1.5">Auto-detection</p>
  <p class="flex items-start gap-2 text-sm leading-relaxed text-text">
    {#if requiredCount === 0}
      <span aria-hidden="true" class="font-bold text-text-faint">○</span>
      <span>Give columns their roles to decide how files in this format are recognised.</span>
    {:else if !hasSample || !detection}
      <span aria-hidden="true" class="font-bold text-text-faint">○</span>
      <span>Files with all {plural(requiredCount, 'required column')} will be recognised as this format. Load a sample to check one.</span>
    {:else if detection.recognised}
      <span aria-hidden="true" class="font-bold text-success">✓</span>
      <span>Your sample would be recognised as {name.trim() || 'this importer'} on the Import page. It has all {plural(requiredCount, 'required column')}.</span>
    {:else}
      <span aria-hidden="true" class="font-bold text-danger">✕</span>
      <span>
        Your sample would not be recognised: it has no {detection.missing.map((c) => `“${c}”`).join(', ')}
        column{detection.missing.length === 1 ? '' : 's'}.
      </span>
    {/if}
  </p>
</div>
