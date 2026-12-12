'use client';

/**
 * Settings → Claude (MCP), desktop app only: lets Claude Desktop and Claude Code
 * use DigiDraw's tools (electron/mcp/server.cjs, lib/mcp/tools.ts). Off by
 * default; the token stops other programs and web pages.
 */
import React, { useEffect, useState } from 'react';
import { Bot, Check, Copy, Eye, EyeOff, Link2, RefreshCw } from 'lucide-react';
import { Notice, Panel, techStyles } from '@/components/screens/techUi';
import { mcpBridge, type McpState } from '@/lib/mcp/desktop';

export default function ClaudeSection({ isDarkMode }: { isDarkMode: boolean }) {
  const bridge = mcpBridge();
  const t = techStyles(isDarkMode);
  const [state, setState] = useState<McpState | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [copied, setCopied] = useState<'' | 'stdio' | 'http'>('');

  useEffect(() => {
    void bridge?.getState().then(setState);
  }, [bridge]);

  if (!bridge) return null;

  const toggle = async () => setState(await bridge.setEnabled(!state?.enabled));
  const connectDesktop = async () => {
    const r = await bridge.connectClaudeDesktop();
    if (!r) return;
    setState(r.state);
    setStatus(
      r.ok
        ? { ok: true, text: 'DigiDraw was added to Claude Desktop. Quit Claude Desktop and open it again to use it.' }
        : { ok: false, text: r.error ?? 'Claude Desktop could not be set up.' },
    );
  };
  const copy = async (which: 'stdio' | 'http') => {
    if (await bridge.copyCommand(which)) {
      setCopied(which);
      setTimeout(() => setCopied(''), 2000);
    }
  };
  const newToken = async () => {
    if (!window.confirm('Make a new token? Claude Code set up with the old token through the HTTP command stops working until you add it again.')) return;
    setState(await bridge.newToken());
  };

  const on = !!state?.enabled;
  return (
    <Panel
      isDarkMode={isDarkMode}
      title="Claude (MCP)"
      icon={<Bot className="w-3.5 h-3.5" />}
      description="Let Claude Desktop and Claude Code create and edit your boards, diagrams, presentations, courses and documents. You see every change live in this window, and you can undo it."
    >
      <div className="flex flex-col gap-3">
        <div className={`${t.inset} p-4 flex flex-wrap items-center justify-between gap-4`}>
          <div className="min-w-0">
            <p className="font-bold text-sm">Allow Claude to use DigiDraw</p>
            <p className={`text-xs ${t.muted}`}>
              {on ? 'On: Claude can read and change your boards and documents.' : 'Off: Claude cannot reach DigiDraw.'}
            </p>
          </div>
          <button
            role="switch"
            aria-checked={on}
            aria-label="Allow Claude to use DigiDraw"
            onClick={toggle}
            disabled={!state}
            className={`relative w-11 h-6 rounded-full transition-colors ${on ? 'bg-brand-500' : isDarkMode ? 'bg-night-line' : 'bg-sand-line'}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        {state?.error && <Notice ok={false}>{state.error}</Notice>}

        {on && state && (
          <>
            <div className={`${t.inset} p-4 flex flex-wrap items-center justify-between gap-4`}>
              <div className="min-w-0">
                <p className="font-bold text-sm">Claude Desktop</p>
                <p className={`text-xs ${t.muted}`}>
                  {state.claudeDesktopConnected
                    ? 'Connected. DigiDraw opens by itself when Claude needs it.'
                    : 'Adds DigiDraw to Claude Desktop’s settings (your other connections are kept).'}
                </p>
              </div>
              <button onClick={connectDesktop} className={state.claudeDesktopConnected ? t.secondaryBtn : t.primaryBtn}>
                {state.claudeDesktopConnected ? <RefreshCw className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                {state.claudeDesktopConnected ? 'Connect again' : 'Connect to Claude Desktop'}
              </button>
            </div>

            <div className={`${t.inset} p-4 flex flex-col gap-3`}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-bold text-sm">Claude Code</p>
                  <p className={`text-xs ${t.muted}`}>Run this command once in a terminal.</p>
                </div>
                <button onClick={() => copy('stdio')} className={t.primaryBtn}>
                  {copied === 'stdio' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied === 'stdio' ? 'Copied' : 'Copy command'}
                </button>
              </div>
              <code className={`block text-[11px] leading-relaxed break-all rounded-lg px-3 py-2 ${isDarkMode ? 'bg-night-3 text-zinc-300' : 'bg-cream text-ink-soft'}`} dir="ltr">
                {state.claudeCodeCommand}
              </code>
            </div>

            <div className={`${t.inset} p-4 flex flex-wrap items-center justify-between gap-3`}>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm">Token</p>
                <p className={`text-xs ${t.muted}`}>
                  For other MCP clients over HTTP at <span dir="ltr">{state.url}</span> (header <span dir="ltr">Authorization: Bearer &lt;token&gt;</span>).
                </p>
                <code className="block mt-2 text-[11px] break-all" dir="ltr">
                  {showToken ? state.token : '•'.repeat(32)}
                </code>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowToken(v => !v)} className={t.iconBtn} title={showToken ? 'Hide token' : 'Show token'} aria-label={showToken ? 'Hide token' : 'Show token'}>
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button onClick={() => copy('http')} className={t.secondaryBtn}>
                  {copied === 'http' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied === 'http' ? 'Copied' : 'Copy HTTP command'}
                </button>
                <button onClick={newToken} className={t.secondaryBtn}>
                  <RefreshCw className="w-4 h-4" />
                  New token
                </button>
              </div>
            </div>
          </>
        )}

        {status && <Notice ok={status.ok}>{status.text}</Notice>}
      </div>
    </Panel>
  );
}
