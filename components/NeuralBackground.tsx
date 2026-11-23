'use client';

import React, { useEffect, useRef } from 'react';

interface Node {
  x: number;
  y: number;
  layer: number;
  /** 0..1, set to 1 when a signal arrives and fading after. */
  glow: number;
  out: number[]; // indexes of edges leaving this node
}
interface Edge {
  from: number;
  to: number;
}
interface Pulse {
  edge: number;
  t: number; // 0..1 along the edge
  speed: number; // per second
}

const LAYER_GAP = 190;
const MAX_PULSES = 22;

function build(width: number, height: number) {
  const layers = Math.max(4, Math.round(width / LAYER_GAP) + 1);
  const nodes: Node[] = [];
  const byLayer: number[][] = [];
  for (let l = 0; l < layers; l++) {
    const count = 4 + Math.floor(Math.random() * 4);
    const x = (l / (layers - 1)) * width;
    const ids: number[] = [];
    for (let i = 0; i < count; i++) {
      const y = ((i + 0.5) / count) * height + (Math.random() - 0.5) * (height / count) * 0.5;
      ids.push(nodes.length);
      nodes.push({ x: x + (Math.random() - 0.5) * 40, y, layer: l, glow: 0, out: [] });
    }
    byLayer.push(ids);
  }
  // Each node feeds 2–3 nodes of the next layer, like a (sparse) dense layer.
  const edges: Edge[] = [];
  for (let l = 0; l < layers - 1; l++) {
    const next = byLayer[l + 1];
    for (const from of byLayer[l]) {
      const picks = [...next].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));
      for (const to of picks) {
        nodes[from].out.push(edges.length);
        edges.push({ from, to });
      }
    }
  }
  // Signals start anywhere but the last layer, so the whole width stays alive.
  return { nodes, edges, inputs: byLayer.slice(0, -1).flat() };
}

/**
 * A neural network drawn behind the welcome page: layers of nodes, faint weights
 * between them, and signals running forward through the layers (a forward pass).
 * Uses the accent colour; still under `prefers-reduced-motion`.
 */
export default function NeuralBackground({
  isDarkMode,
  className = '',
  style,
}: {
  isDarkMode: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const brand = () => getComputedStyle(document.documentElement).getPropertyValue('--color-brand-500').trim() || '#4c6ef5';
    const ink = isDarkMode ? '#ffffff' : '#16171d';

    let net = build(1, 1);
    let pulses: Pulse[] = [];
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      net = build(width, height);
      pulses = [];
    };

    const spawn = () => {
      const start = net.inputs[Math.floor(Math.random() * net.inputs.length)];
      const outs = net.nodes[start].out;
      if (outs.length) pulses.push({ edge: outs[Math.floor(Math.random() * outs.length)], t: 0, speed: 0.55 + Math.random() * 0.5 });
      net.nodes[start].glow = 1;
    };

    const draw = () => {
      const accent = brand();
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      // Weights
      ctx.strokeStyle = ink;
      ctx.globalAlpha = isDarkMode ? 0.08 : 0.08;
      ctx.beginPath();
      for (const e of net.edges) {
        const a = net.nodes[e.from];
        const b = net.nodes[e.to];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      // Signals: a short bright segment with a glowing head.
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent;
      for (const p of pulses) {
        const e = net.edges[p.edge];
        const a = net.nodes[e.from];
        const b = net.nodes[e.to];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const t0 = Math.max(0, p.t - 36 / len); // a 36 px tail
        ctx.globalAlpha = isDarkMode ? 0.95 : 0.6;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
        ctx.lineTo(a.x + (b.x - a.x) * p.t, a.y + (b.y - a.y) * p.t);
        ctx.stroke();
        ctx.globalAlpha = isDarkMode ? 0.35 : 0.2;
        ctx.beginPath();
        ctx.arc(a.x + (b.x - a.x) * p.t, a.y + (b.y - a.y) * p.t, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      // Neurons
      for (const n of net.nodes) {
        ctx.globalAlpha = isDarkMode ? 0.22 : 0.2;
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (n.glow > 0.02) {
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.25 * n.glow;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 4 + 10 * n.glow, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = (isDarkMode ? 0.9 : 0.6) * n.glow;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (pulses.length < MAX_PULSES && Math.random() < dt * 5) spawn();
      const next: Pulse[] = [];
      for (const p of pulses) {
        p.t += p.speed * dt;
        if (p.t < 1) {
          next.push(p);
          continue;
        }
        // Arrived: the neuron fires and passes the signal on (sometimes it stops there).
        const node = net.nodes[net.edges[p.edge].to];
        node.glow = 1;
        if (node.out.length && Math.random() < 0.85 && next.length < MAX_PULSES) {
          next.push({ edge: node.out[Math.floor(Math.random() * node.out.length)], t: 0, speed: p.speed });
        }
      }
      pulses = next;
      for (const n of net.nodes) n.glow = Math.max(0, n.glow - dt * 1.4);
      draw();
      frame = requestAnimationFrame(tick);
    };

    resize();
    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw();
    });
    observer.observe(canvas);
    if (reduced) draw();
    else frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [isDarkMode]);

  return <canvas ref={canvasRef} className={`block w-full h-full ${className}`} style={style} aria-hidden />;
}
