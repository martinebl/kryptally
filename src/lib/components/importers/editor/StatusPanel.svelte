<script lang="ts">
  import type { ChecklistItem, ConfigIssue, Detection, EditorStatus } from '$lib/importers/custom';
  import { SECTION_IDS, SECTION_LABELS, SEV_ICON, SEV_TONE } from '$lib/components/importers/labels';
  import { plural } from '$lib/text';
  import type { Tone } from '$lib/components/common/styles';
  import { BODY, CARD, FIELD_TITLE, PANEL_TITLE, TONE_BOX, TONE_FILL, TONE_TEXT } from '$lib/components/common/styles';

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

  const TONES: Record<EditorStatus['tone'], Tone> = { problems: 'danger', todo: 'neutral', warnings: 'warning', ready: 'success' };
  const tone = $derived(TONES[status.tone]);
</script>

<div class="rounded-xl border px-4 py-3.5 {TONE_BOX[tone]}" role="status" aria-label="Status">
  <div class="flex items-center gap-2">
    <span aria-hidden="true" class="size-2.5 shrink-0 rounded-full {TONE_FILL[tone]}"></span>
    <span class={FIELD_TITLE}>{title}</span>
  </div>
  {#if items.length > 0 || issues.length > 0}
    <ul class="mt-2">
      {#each items as item (item.label)}
        <li>
          <a href="#{SECTION_IDS[item.section]}" class="flex items-center gap-2 py-1 text-sm no-underline {item.done ? 'text-text-muted' : 'text-text'}">
            <span aria-hidden="true" class="w-3 shrink-0 font-bold {TONE_TEXT[item.done ? 'success' : 'neutral']}">{item.done ? '✓' : '○'}</span>
            <span>{item.label}</span><span class="sr-only">{item.done ? '(done)' : '(to do)'}</span>
          </a>
        </li>
      {/each}
      {#each issues as issue (issue.message)}
        <li>
          <a href="#{SECTION_IDS[issue.section]}" class="flex items-start gap-2 border-t border-border-soft py-1.5 text-xs leading-relaxed text-text no-underline">
            <span aria-hidden="true" class="shrink-0 font-bold {TONE_TEXT[SEV_TONE[issue.sev]]}">{SEV_ICON[issue.sev]}</span>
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
  <p class="flex items-start gap-2 {BODY}">
    {#if requiredCount === 0}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.neutral}">○</span>
      <span>Give columns their roles to decide how files in this format are recognised.</span>
    {:else if !hasSample || !detection}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.neutral}">○</span>
      <span>Files with all {plural(requiredCount, 'required column')} will be recognised as this format. Load a sample to check one.</span>
    {:else if detection.recognised}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.success}">✓</span>
      <span>Your sample would be recognised as {name.trim() || 'this importer'} on the Import page. It has all {plural(requiredCount, 'required column')}.</span>
    {:else}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.danger}">{SEV_ICON.error}</span>
      <span>
        Your sample would not be recognised: it has no {detection.missing.map((c) => `“${c}”`).join(', ')}
        {detection.missing.length === 1 ? 'column' : 'columns'}.
      </span>
    {/if}
  </p>
</div>
