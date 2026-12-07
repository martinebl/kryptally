<script lang="ts">
  import type { ConfigIssue } from '$lib/importers/custom';

  interface Props {
    issue: ConfigIssue;
  }

  const { issue }: Props = $props();
</script>

<div
  role={issue.sev === 'error' ? 'alert' : 'status'}
  class="mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm leading-relaxed
    {issue.sev === 'error' ? 'border-danger-border bg-danger-bg text-danger' : 'border-warning-border bg-warning-bg text-warning'}"
>
  <span aria-hidden="true" class="shrink-0 font-bold">{issue.sev === 'error' ? '✕' : '⚠'}</span>
  <span>{issue.message}</span>
</div>
