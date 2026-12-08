<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ConfigIssue, IssueSection, SectionState } from '$lib/importers/custom';
  import Badge from '$lib/components/common/Badge.svelte';
  import { SECTION, TONE_BOX, TONE_TEXT } from '$lib/components/common/styles';
  import { SECTION_IDS, SEV_ICON, SEV_TONE } from '$lib/components/importers/labels';
  import { plural } from '$lib/text';

  interface Props {
    section: IssueSection;
    number: number;
    title: string;
    badge: SectionState;
    /** Issues to show at the top of the section. */
    issues: ConfigIssue[];
    /** Shown under the title, above the problems. */
    intro?: Snippet;
    children: Snippet;
  }

  const { section, number, title, badge, issues, intro, children }: Props = $props();
</script>

<section id={SECTION_IDS[section]} class="{SECTION} scroll-mt-4" aria-labelledby="{SECTION_IDS[section]}-title">
  <div class="mb-4 flex items-center gap-2.5">
    <span class="font-mono text-xs font-semibold text-accent">{number}</span>
    <h3 id="{SECTION_IDS[section]}-title" class="flex-1 font-heading text-base font-semibold text-text-heading">{title}</h3>
    {#if badge.tone === 'problems'}
      <Badge variant="outlined" color="danger">{plural(badge.count, 'problem')}</Badge>
    {:else if badge.tone === 'warnings'}
      <Badge variant="outlined" color="amber">{plural(badge.count, 'warning')}</Badge>
    {:else if badge.tone === 'todo'}
      <Badge variant="outlined" color="muted">To do</Badge>
    {:else}
      <span class="text-sm font-bold text-success" aria-label="Done">✓</span>
    {/if}
  </div>
  {@render intro?.()}
  {#each issues as issue (issue.message)}
    {@const tone = SEV_TONE[issue.sev]}
    <div
      role={issue.sev === 'error' ? 'alert' : 'status'}
      class="mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm leading-relaxed {TONE_BOX[tone]} {TONE_TEXT[tone]}"
    >
      <span aria-hidden="true" class="shrink-0 font-bold">{SEV_ICON[issue.sev]}</span>
      <span>{issue.message}</span>
    </div>
  {/each}
  {@render children()}
</section>
