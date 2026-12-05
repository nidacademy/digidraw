'use client';

/**
 * The desktop app's update state (electron/updater.cjs), shared by the sidebar
 * notice, the update panel and Settings → About. Outside the desktop app there
 * is no bridge and the state stays `unsupported`, so nothing is shown.
 */
import { useSyncExternalStore } from 'react';

export type UpdateStatus = 'unsupported' | 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'downloaded' | 'installing' | 'error';

export interface UpdateState {
  status: UpdateStatus;
  /** The running version. */
  current?: string;
  /** The newer version, while one is offered. */
  version?: string;
  name?: string;
  /** Release notes (Markdown, from the GitHub release). */
  notes?: string;
  /** The release page. */
  url?: string;
  date?: string;
  /** The installer for this platform; missing when the release has none (the page is offered instead). */
  asset?: { name: string; size: number };
  percent?: number;
  transferred?: number;
  total?: number;
  error?: string;
  platform?: string;
  checkedAt?: number;
}

interface UpdateBridge {
  getState: () => Promise<UpdateState>;
  check: () => Promise<UpdateState>;
  download: () => Promise<UpdateState>;
  install: () => Promise<UpdateState>;
  openReleasePage: () => Promise<UpdateState>;
  onState: (callback: (state: UpdateState) => void) => () => void;
}

const bridge = (): UpdateBridge | undefined =>
  typeof window !== 'undefined' ? (window as unknown as { digidrawDesktop?: { updates?: UpdateBridge } }).digidrawDesktop?.updates : undefined;

const UNSUPPORTED: UpdateState = { status: 'unsupported' };
let current: UpdateState = UNSUPPORTED;
const listeners = new Set<() => void>();
let unwatch: (() => void) | null = null;

function publish(next: UpdateState) {
  current = next;
  listeners.forEach(l => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const b = bridge();
  if (b && !unwatch) {
    unwatch = b.onState(publish);
    b.getState().then(publish, () => {});
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && unwatch) {
      unwatch();
      unwatch = null;
    }
  };
}

export const useUpdateState = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => UNSUPPORTED,
  );

/** An update to tell the user about: offered, coming down, ready, or one of those that failed. */
export const hasUpdate = (s: UpdateState) =>
  !!s.version && (s.status === 'available' || s.status === 'downloading' || s.status === 'downloaded' || s.status === 'installing' || s.status === 'error');

const call = (fn: (b: UpdateBridge) => Promise<UpdateState>) => {
  const b = bridge();
  if (b) fn(b).then(publish, () => {});
};

export const checkForUpdates = () => call(b => b.check());
export const downloadUpdate = () => call(b => b.download());
export const installUpdate = () => call(b => b.install());
export const openReleasePage = () => call(b => b.openReleasePage());

export function formatBytes(n?: number): string {
  if (!n) return '0 MB';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return n >= 1024 * 1024 * 1024 ? `${(n / 1024 ** 3).toFixed(2)} GB` : `${(n / 1024 ** 2).toFixed(1)} MB`;
}
