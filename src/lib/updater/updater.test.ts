import { describe, it, expect, beforeEach, vi } from 'vitest';

const invokeMock = vi.fn();
const checkMock = vi.fn();
const relaunchMock = vi.fn();
const isTauriMock = vi.fn();

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('@tauri-apps/plugin-updater', () => ({
  check: (...args: unknown[]) => checkMock(...args),
}));
vi.mock('@tauri-apps/plugin-process', () => ({
  relaunch: () => relaunchMock(),
}));
vi.mock('$lib/runtime', () => ({
  isTauri: () => isTauriMock(),
}));

import { checkForUpdate, getUpdateSupport } from '$lib/updater';

type DownloadEvent =
  | { event: 'Started'; data: { contentLength?: number } }
  | { event: 'Progress'; data: { chunkLength: number } }
  | { event: 'Finished' };

/** A fake plugin `Update` whose download emits the given events. */
const fakeUpdate = (events: DownloadEvent[], failWith?: Error) => ({
  version: '9.8.7',
  body: 'Some release notes',
  downloadAndInstall: vi.fn(async (onEvent: (e: DownloadEvent) => void) => {
    events.forEach(onEvent);
    if (failWith) throw failWith;
  }),
});

describe('getUpdateSupport', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    isTauriMock.mockReset();
  });

  it('is "none" in the browser, without calling the backend', async () => {
    isTauriMock.mockReturnValue(false);
    expect(await getUpdateSupport()).toBe('none');
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it('is "auto" when the installation can update itself', async () => {
    isTauriMock.mockReturnValue(true);
    invokeMock.mockResolvedValue(true);
    expect(await getUpdateSupport()).toBe('auto');
    expect(invokeMock).toHaveBeenCalledWith('updater_supported');
  });

  it('is "manual" when the installation cannot update itself', async () => {
    isTauriMock.mockReturnValue(true);
    invokeMock.mockResolvedValue(false);
    expect(await getUpdateSupport()).toBe('manual');
  });

  it('falls back to "manual" when the backend check fails', async () => {
    isTauriMock.mockReturnValue(true);
    invokeMock.mockRejectedValue(new Error('boom'));
    expect(await getUpdateSupport()).toBe('manual');
  });
});

describe('checkForUpdate', () => {
  beforeEach(() => {
    checkMock.mockReset();
    relaunchMock.mockReset();
  });

  it('reports up-to-date when there is no newer release', async () => {
    checkMock.mockResolvedValue(null);
    expect(await checkForUpdate()).toEqual({ status: 'up-to-date' });
  });

  it('reports the available version and its notes', async () => {
    checkMock.mockResolvedValue(fakeUpdate([]));
    const result = await checkForUpdate();
    expect(result).toMatchObject({ status: 'available', version: '9.8.7', notes: 'Some release notes' });
  });

  it('returns check failures as an error value', async () => {
    checkMock.mockRejectedValue(new Error('network down'));
    expect(await checkForUpdate()).toEqual({ status: 'error', message: 'network down' });
  });

  it('returns non-Error check failures as an error value', async () => {
    checkMock.mockRejectedValue('signature mismatch');
    expect(await checkForUpdate()).toEqual({ status: 'error', message: 'signature mismatch' });
  });

  describe('install', () => {
    const installFrom = async (events: DownloadEvent[], failWith?: Error) => {
      checkMock.mockResolvedValue(fakeUpdate(events, failWith));
      const result = await checkForUpdate();
      if (result.status !== 'available') throw new Error('expected an available update');
      const progress: (number | null)[] = [];
      const outcome = await result.install((fraction) => progress.push(fraction));
      return { outcome, progress };
    };

    it('reports download progress as a fraction of the total size', async () => {
      const { progress } = await installFrom([
        { event: 'Started', data: { contentLength: 200 } },
        { event: 'Progress', data: { chunkLength: 50 } },
        { event: 'Progress', data: { chunkLength: 150 } },
        { event: 'Finished' },
      ]);
      expect(progress).toEqual([0, 0.25, 1, 1]);
    });

    it('reports unknown progress when the size is not known', async () => {
      const { progress } = await installFrom([
        { event: 'Started', data: {} },
        { event: 'Progress', data: { chunkLength: 50 } },
        { event: 'Finished' },
      ]);
      expect(progress).toEqual([null, null, 1]);
    });

    it('relaunches the app once the update is installed', async () => {
      const { outcome } = await installFrom([{ event: 'Finished' }]);
      expect(outcome).toEqual({ ok: true });
      expect(relaunchMock).toHaveBeenCalledOnce();
    });

    it('returns install failures as an error value and does not relaunch', async () => {
      const { outcome } = await installFrom([], new Error('disk full'));
      expect(outcome).toEqual({ ok: false, message: 'disk full' });
      expect(relaunchMock).not.toHaveBeenCalled();
    });
  });
});
