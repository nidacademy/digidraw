'use client';

/**
 * "Update available" in the sidebar (above Settings) and the update panel it
 * opens: release notes, download with progress, install and restart. Shown
 * only in the desktop app when GitHub has a newer release (lib/desktopUpdate.ts,
 * electron/updater.cjs).
 */
import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownToLine, CheckCircle2, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import {
  checkForUpdates,
  downloadUpdate,
  formatBytes,
  hasUpdate,
  installUpdate,
  openReleasePage,
  useUpdateState,
  type UpdateState,
} from '@/lib/desktopUpdate';
import { techStyles } from '@/components/screens/techUi';

export function UpdateNotice({ isDarkMode, collapsed }: { isDarkMode: boolean; collapsed: boolean }) {
  const state = useUpdateState();
  const [open, setOpen] = useState(false);
  if (!hasUpdate(state)) return null;
  const busy = state.status === 'downloading';
  const ready = state.status === 'downloaded';
  const label = ready ? 'Update ready to install' : busy ? `Downloading update… ${state.percent ?? 0}%` : 'Update available';
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title={`${label}: DigiDraw ${state.version}`}
        className={`relative w-full flex items-center gap-2.5 mb-1 rounded-lg text-left transition-colors border ${
          collapsed ? 'h-9 justify-center px-0' : 'px-3 py-2 max-md:h-9 max-md:justify-center max-md:px-0 max-md:py-0'
        } ${
          isDarkMode
            ? 'border-brand-500/40 bg-brand-500/10 text-zinc-100 hover:bg-brand-500/20'
            : 'border-brand-200 bg-brand-50 text-ink hover:bg-brand-100'
        }`}
      >
        <span className="relative shrink-0">
          {busy ? (
            <Loader2 className="w-4 h-4 text-brand-500 animate-spin" />
          ) : (
            <ArrowDownToLine className="w-4 h-4 text-brand-500" />
          )}
          {collapsed && <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-brand-500" />}
        </span>
        <span className={`min-w-0 flex-1 ${collapsed ? 'hidden' : 'max-md:hidden'}`}>
          <span className="block text-[13px] font-semibold truncate">{label}</span>
          <span className={`block text-[11.5px] truncate ${isDarkMode ? 'text-zinc-400' : 'text-ink-soft'}`}>Version {state.version}</span>
        </span>
        {busy && !collapsed && (
          <span className="absolute left-3 right-3 bottom-1 h-0.5 rounded-full bg-brand-500/20 overflow-hidden max-md:hidden">
            <span className="block h-full bg-brand-500 transition-[width]" style={{ width: `${state.percent ?? 0}%` }} />
          </span>
        )}
      </button>
      {open && <UpdatePanel state={state} isDarkMode={isDarkMode} onClose={() => setOpen(false)} />}
    </>
  );
}

const PLATFORM_HINT: Record<string, string> = {
  darwin: 'DigiDraw will open the new version and quit. Drag DigiDraw into Applications and choose Replace; your boards stay as they are.',
  win32: 'DigiDraw will close, install the new version and open again. Your boards stay as they are.',
  linux: 'DigiDraw will replace its AppImage and restart. Your boards stay as they are.',
};

export function UpdatePanel({ state, isDarkMode, onClose }: { state: UpdateState; isDarkMode: boolean; onClose: () => void }) {
  const s = techStyles(isDarkMode);
  const { status } = state;
  const installing = status === 'installing';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !installing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, installing]);

  const date = state.date ? new Date(state.date).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
  const isMac = state.platform === 'darwin';

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4"
      onMouseDown={e => {
        if (e.target === e.currentTarget && !installing) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Update DigiDraw"
        className={`w-full max-w-lg max-h-[calc(100vh-2rem)] flex flex-col rounded-2xl shadow-2xl border ${
          isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink'
        }`}
      >
        <div className="flex items-start gap-3 p-6 pb-4">
          <span className="w-10 h-10 shrink-0 rounded-xl bg-brand-500/15 text-brand-500 flex items-center justify-center">
            <ArrowDownToLine className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">{state.name || `DigiDraw ${state.version}`}</h2>
            <p className={`text-xs ${s.muted}`}>
              Version {state.version}
              {date && ` · ${date}`} · you have {state.current}
            </p>
          </div>
          <button onClick={onClose} disabled={installing} aria-label="Close" className={s.iconBtn}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={`mx-6 overflow-y-auto min-h-[80px] max-h-[45vh] p-4 ${s.inset}`}>
          {state.notes?.trim() ? <ReleaseNotes text={state.notes} muted={s.muted} /> : <p className={`text-sm ${s.muted}`}>No release notes for this version.</p>}
        </div>

        <div className="p-6 pt-4 space-y-3">
          {status === 'downloading' && (
            <div>
              <div className={`h-2 rounded-full overflow-hidden ${isDarkMode ? 'bg-night-3' : 'bg-sand'}`}>
                <div className="h-full bg-brand-500 transition-[width]" style={{ width: `${state.percent ?? 0}%` }} />
              </div>
              <p className={`mt-1.5 text-xs ${s.muted}`}>
                Downloading… {state.percent ?? 0}% · {formatBytes(state.transferred)} of {formatBytes(state.total)}
              </p>
            </div>
          )}
          {status === 'downloaded' && (
            <p className="flex items-start gap-2 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>Downloaded and checked. {PLATFORM_HINT[state.platform ?? ''] ?? ''}</span>
            </p>
          )}
          {status === 'error' && state.error && (
            <p role="alert" className="flex items-start gap-2 text-xs text-red-500">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{state.error}</span>
            </p>
          )}
          {!state.asset && (
            <p className={`text-xs ${s.muted}`}>This release has no installer for this computer. Download it from the release page.</p>
          )}

          <div className="flex items-center justify-end gap-2">
            {state.url && (
              <button onClick={openReleasePage} className={`${s.secondaryBtn} mr-auto`}>
                <ExternalLink className="w-4 h-4" />
                Release page
              </button>
            )}
            {!state.asset ? null : status === 'downloaded' || installing ? (
              <button onClick={installUpdate} disabled={installing} className={s.primaryBtn}>
                {installing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                {installing ? 'Installing…' : isMac ? 'Open installer and quit' : 'Install and restart'}
              </button>
            ) : (
              <button onClick={downloadUpdate} disabled={status === 'downloading'} className={s.primaryBtn}>
                {status === 'downloading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowDownToLine className="w-4 h-4" />}
                {status === 'downloading' ? 'Downloading…' : status === 'error' ? 'Try again' : `Download ${formatBytes(state.asset.size)}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Release notes as text: headings, bullet lists and **bold**; links show their text. No HTML is rendered. */
function ReleaseNotes({ text, muted }: { text: string; muted: string }) {
  const inline = (line: string) =>
    line
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .split(/(\*\*[^*]+\*\*)/g)
      .map((part, i) => (part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    const items = list;
    blocks.push(
      <ul key={blocks.length} className="list-disc pl-5 space-y-1">
        {items.map((it, i) => (
          <li key={i}>{inline(it)}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    if (bullet) {
      list.push(bullet[1]);
      continue;
    }
    flush();
    if (!line || /^<!--[\s\S]*?-->$/.test(line)) continue;
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) blocks.push(<h3 key={blocks.length} className="font-bold text-sm mt-1">{inline(heading[1])}</h3>);
    else blocks.push(<p key={blocks.length} className={muted}>{inline(line)}</p>);
  }
  flush();
  return <div className="space-y-2 text-[13px] leading-relaxed break-words">{blocks}</div>;
}

/** Settings → About in the desktop app: the update status and a "Check for updates" button. */
export function UpdateCheckRow({ isDarkMode }: { isDarkMode: boolean }) {
  const state = useUpdateState();
  const [open, setOpen] = useState(false);
  const s = techStyles(isDarkMode);
  if (state.status === 'unsupported') return null;
  const offered = hasUpdate(state);
  const text =
    state.status === 'checking'
      ? 'Checking for updates…'
      : offered
        ? `DigiDraw ${state.version} is available.`
        : state.status === 'error'
          ? state.error
          : state.status === 'none'
            ? `You have the latest version${state.checkedAt ? ` (checked ${new Date(state.checkedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })})` : ''}.`
            : 'Updates come from the DigiDraw releases on GitHub.';
  return (
    <div className={`${s.inset} mt-3 p-4 flex flex-wrap items-center justify-between gap-3`}>
      <p className={`text-sm min-w-0 ${state.status === 'error' && !offered ? 'text-red-500' : ''}`}>{text}</p>
      {offered ? (
        <button onClick={() => setOpen(true)} className={s.primaryBtn}>
          <ArrowDownToLine className="w-4 h-4" />
          View update
        </button>
      ) : (
        <button onClick={checkForUpdates} disabled={state.status === 'checking'} className={s.secondaryBtn}>
          <RefreshCw className={`w-4 h-4 ${state.status === 'checking' ? 'animate-spin' : ''}`} />
          Check for updates
        </button>
      )}
      {open && <UpdatePanel state={state} isDarkMode={isDarkMode} onClose={() => setOpen(false)} />}
    </div>
  );
}
