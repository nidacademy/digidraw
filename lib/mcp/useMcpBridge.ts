/**
 * Answers Claude's tool calls in the desktop app (see lib/mcp/tools.ts). The
 * context is read through a ref, so the subscription is made once and every
 * call sees the current boards and screen.
 */
import { useEffect, useRef } from 'react';
import { mcpBridge } from '@/lib/mcp/desktop';
import { runMcpTool, type McpAppContext } from '@/lib/mcp/tools';

export function useMcpBridge(ctx: McpAppContext) {
  const ref = useRef(ctx);
  useEffect(() => {
    ref.current = ctx;
  });

  useEffect(() => {
    const bridge = mcpBridge();
    if (!bridge) return;
    // One call at a time: each may open a board and wait for its editor.
    let queue = Promise.resolve();
    return bridge.onCall(call => {
      queue = queue.then(async () => {
        try {
          const answer = await runMcpTool(ref.current, call.name, call.args ?? {});
          bridge.reply(call.callId, { ok: true, answer });
        } catch (error) {
          bridge.reply(call.callId, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      });
    });
  }, []);
}
