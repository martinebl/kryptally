<script lang="ts">
  import Modal from '$lib/components/common/Modal.svelte';
  import {
    RELEASES_URL,
    checkForUpdate,
    getUpdateSupport,
    type UpdateCheckResult,
    type UpdateSupport,
  } from '$lib/updater';

  type AvailableUpdate = Extract<UpdateCheckResult, { status: 'available' }>;

  type View =
    | { kind: 'idle' }
    | { kind: 'checking' }
    | { kind: 'up-to-date' }
    | { kind: 'available'; update: AvailableUpdate }
    | { kind: 'installing'; progress: number | null }
    | { kind: 'error'; message: string };

  let support = $state<UpdateSupport>('none');
  let view = $state<View>({ kind: 'idle' });
  let notesOpen = $state(false);

  getUpdateSupport().then((result) => {
    support = result;
  });

  const runCheck = async () => {
    view = { kind: 'checking' };
    const result = await checkForUpdate();
    view =
      result.status === 'available'
        ? { kind: 'available', update: result }
        : result.status === 'up-to-date'
          ? { kind: 'up-to-date' }
          : { kind: 'error', message: result.message };
  };

  const runInstall = async (update: AvailableUpdate) => {
    notesOpen = false;
    view = { kind: 'installing', progress: null };
    const outcome = await update.install((progress) => {
      view = { kind: 'installing', progress };
    });
    // On success the app relaunches, so only failures need handling here.
    if (!outcome.ok) view = { kind: 'error', message: outcome.message };
  };

  const formatProgress = (progress: number | null) =>
    progress === null ? 'Downloading update…' : `Downloading update… ${Math.round(progress * 100)}%`;

  const linkButton = 'cursor-pointer border-none bg-transparent p-0 text-text-muted underline-offset-2 transition-colors hover:text-text-heading hover:underline';
</script>

{#if support !== 'none'}
  <span class="flex flex-wrap items-center gap-2" aria-live="polite">
    {#if view.kind === 'idle'}
      <button type="button" class={linkButton} onclick={runCheck}>Check for updates</button>
    {:else if view.kind === 'checking'}
      <span>Checking for updates…</span>
    {:else if view.kind === 'up-to-date'}
      <span>You're on the latest version</span>
    {:else if view.kind === 'available'}
      {@const update = view.update}
      <span class="text-text-heading">v{update.version} is available</span>
      {#if update.notes}
        <button type="button" class={linkButton} onclick={() => (notesOpen = true)}>What's new</button>
      {/if}
      {#if support === 'auto'}
        <button
          type="button"
          class="cursor-pointer rounded-full border-none bg-accent px-3 py-1 font-medium text-on-accent transition-opacity hover:opacity-90"
          onclick={() => runInstall(update)}
        >
          Update &amp; restart
        </button>
      {:else}
        <span>
          Download it from <span class="font-mono select-all">{RELEASES_URL}</span>
        </span>
      {/if}

      <Modal open={notesOpen} title="What's new in v{update.version}" onClose={() => (notesOpen = false)}>
        <p class="whitespace-pre-wrap text-text">{update.notes}</p>
        {#if support === 'auto'}
          <div class="mt-5 flex justify-end gap-3">
            <button type="button" class={linkButton} onclick={() => (notesOpen = false)}>Not now</button>
            <button
              type="button"
              class="cursor-pointer rounded-full border-none bg-accent px-4 py-2 font-medium text-on-accent transition-opacity hover:opacity-90"
              onclick={() => runInstall(update)}
            >
              Update &amp; restart
            </button>
          </div>
        {/if}
      </Modal>
    {:else if view.kind === 'installing'}
      <span>{formatProgress(view.progress)}</span>
    {:else if view.kind === 'error'}
      <span class="text-danger">Update failed: {view.message}</span>
      <button type="button" class={linkButton} onclick={runCheck}>Try again</button>
    {/if}
  </span>
{/if}
