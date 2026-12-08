import { invoke } from '@tauri-apps/api/core';
import { check, type DownloadEvent } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { isTauri } from '$lib/runtime';

/** Where users of installations that cannot update themselves download new versions. */
export const RELEASES_URL = 'https://github.com/martinebl/kryptally/releases/latest';

/**
 * - `none`: no updates to manage (browser build — always serves the latest version)
 * - `manual`: desktop install that cannot replace itself (e.g. Linux .deb / .rpm)
 * - `auto`: desktop install that can download, install and relaunch itself
 */
export type UpdateSupport = 'none' | 'manual' | 'auto';

/** Download progress as a fraction in [0, 1], or `null` when the total size is unknown. */
export type ProgressListener = (fraction: number | null) => void;

export type InstallOutcome = { ok: true } | { ok: false; message: string };

export type UpdateCheckResult =
  | { status: 'up-to-date' }
  | {
      status: 'available';
      version: string;
      notes: string | null;
      /** Downloads and installs the update, then relaunches the app. */
      install: (onProgress: ProgressListener) => Promise<InstallOutcome>;
    }
  | { status: 'error'; message: string };

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const getUpdateSupport = async (): Promise<UpdateSupport> => {
  if (!isTauri()) return 'none';
  try {
    return (await invoke<boolean>('updater_supported')) ? 'auto' : 'manual';
  } catch {
    return 'manual';
  }
};

/** Turns the plugin's download events into a progress fraction for `onProgress`. */
const trackProgress = (onProgress: ProgressListener) => {
  const state = { total: 0, downloaded: 0 };
  const fraction = () => (state.total > 0 ? Math.min(state.downloaded / state.total, 1) : null);

  return (event: DownloadEvent) => {
    switch (event.event) {
      case 'Started':
        state.total = event.data.contentLength ?? 0;
        onProgress(fraction());
        break;
      case 'Progress':
        state.downloaded += event.data.chunkLength;
        onProgress(fraction());
        break;
      case 'Finished':
        onProgress(1);
        break;
    }
  };
};

/** Asks the release server whether a newer version exists. Only call this on explicit user action. */
export const checkForUpdate = async (): Promise<UpdateCheckResult> => {
  try {
    const update = await check();
    if (!update) return { status: 'up-to-date' };

    return {
      status: 'available',
      version: update.version,
      notes: update.body ?? null,
      install: async (onProgress) => {
        try {
          await update.downloadAndInstall(trackProgress(onProgress));
          await relaunch();
          return { ok: true };
        } catch (error) {
          return { ok: false, message: errorMessage(error) };
        }
      },
    };
  } catch (error) {
    return { status: 'error', message: errorMessage(error) };
  }
};
