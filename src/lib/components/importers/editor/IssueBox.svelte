<script lang="ts">
  import type { ConfigIssue } from '$lib/importers/custom';
  import { SEV_ICON, SEV_TONE } from '$lib/components/importers/labels';
  import { TONE_BOX, TONE_TEXT } from '$lib/components/common/styles';

  interface Props {
    issue: ConfigIssue;
  }

  const { issue }: Props = $props();
  const tone = $derived(SEV_TONE[issue.sev]);
</script>

<div
  role={issue.sev === 'error' ? 'alert' : 'status'}
  class="mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm leading-relaxed {TONE_BOX[tone]} {TONE_TEXT[tone]}"
>
  <span aria-hidden="true" class="shrink-0 font-bold">{SEV_ICON[issue.sev]}</span>
  <span>{issue.message}</span>
</div>
