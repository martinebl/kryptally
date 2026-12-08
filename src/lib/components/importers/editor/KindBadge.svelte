<script lang="ts">
  import type { RowKind } from '$lib/types';
  import Badge from '$lib/components/common/Badge.svelte';
  import { KIND_SHORT_LABELS, kindColor } from '$lib/components/importers/labels';

  interface Props {
    /** `undefined`: no rule matches. */
    kind: RowKind | undefined;
    suffix?: string;
  }

  const { kind, suffix = '' }: Props = $props();
</script>

<Badge variant="outlined" color={kindColor(kind)}>{kind ? KIND_SHORT_LABELS[kind] : 'No rule'}{suffix}</Badge>
