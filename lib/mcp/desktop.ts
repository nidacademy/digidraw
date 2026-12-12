/**
 * The desktop app's Claude (MCP) bridge, exposed by electron/preload.cjs as
 * window.digidrawDesktop.mcp. Undefined in a browser: MCP is desktop-only.
 */

export interface McpCall {
  callId: number;
  name: string;
  args: Record<string, unknown>;
}

/** What a tool answers; electron/mcp/protocol.cjs turns it into MCP content. */
export interface McpAnswer {
  text?: string;
  json?: unknown;
  image?: { data: string; mimeType: string };
}

export interface McpState {
  enabled: boolean;
  token: string;
  url: string;
  listening: boolean;
  error: string;
  claudeDesktopConnected: boolean;
  claudeDesktopConfig: string;
  claudeCodeCommand: string;
  claudeCodeHttpCommand: string;
}

export interface McpBridge {
  onCall: (handler: (call: McpCall) => void) => () => void;
  reply: (callId: number, result: { ok: true; answer: McpAnswer } | { ok: false; error: string }) => void;
  getState: () => Promise<McpState | null>;
  setEnabled: (on: boolean) => Promise<McpState | null>;
  newToken: () => Promise<McpState | null>;
  connectClaudeDesktop: () => Promise<{ ok: boolean; path?: string; error?: string; state: McpState } | null>;
  copyCommand: (which: 'stdio' | 'http') => Promise<boolean>;
}

export const mcpBridge = (): McpBridge | undefined =>
  typeof window !== 'undefined' ? (window as unknown as { digidrawDesktop?: { mcp?: McpBridge } }).digidrawDesktop?.mcp : undefined;
