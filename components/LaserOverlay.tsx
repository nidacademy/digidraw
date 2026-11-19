'use client';

import React, { useEffect, useRef } from 'react';

/** How long a point of the trail stays visible. */
const TRAIL_MS = 700;

/**
 * Laser pointer for presentations: a transparent canvas over the slide. A red
 * dot replaces the mouse cursor, and pressing draws a fading red trail. It never touches the
 * Excalidraw scene (Excalidraw's own laser pans the view in view mode).
 */
export default function LaserOverlay({ onWheel }: { onWheel?: (e: WheelEvent) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Scrolling over the laser still moves the slide (the parent pans the view).
  const wheelRef = useRef(onWheel);
  useEffect(() => {
    wheelRef.current = onWheel;
  }, [onWheel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const points: { x: number; y: number; t: number }[] = [];
    let drawing = false;
    /** Where the pointer is (the red dot), null when it is outside the slide. */
    let cursor: { x: number; y: number } | null = null;
    let raf = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const render = () => {
      const now = performance.now();
      while (points.length && now - points[0].t > TRAIL_MS) points.shift();
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (b.t - a.t > 120) continue; // a new stroke started here
        const life = 1 - (now - b.t) / TRAIL_MS;
        ctx.strokeStyle = `rgba(239, 68, 68, ${life})`;
        ctx.shadowColor = 'rgba(239, 68, 68, 0.8)';
        ctx.shadowBlur = 12 * life;
        ctx.lineWidth = 2 + 4 * life;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      if (cursor) {
        ctx.shadowColor = 'rgba(239, 68, 68, 0.9)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(255, 70, 70, 0.95)';
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, drawing ? 7 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 235, 235, 0.95)';
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      raf = points.length || drawing ? requestAnimationFrame(render) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };

    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const add = (e: PointerEvent) => {
      cursor = at(e);
      points.push({ ...cursor, t: performance.now() });
      kick();
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return; // right-click opens the presenter tools menu
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      add(e);
    };
    const move = (e: PointerEvent) => {
      if (drawing) return add(e);
      cursor = at(e);
      kick();
    };
    const up = () => {
      drawing = false;
    };
    const leave = () => {
      cursor = null;
      kick();
    };

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', leave);
    const wheel = (e: WheelEvent) => wheelRef.current?.(e);
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-laser-overlay
      className="absolute inset-0 z-[55] w-full h-full touch-none"
      style={{ cursor: 'none' }}
    />
  );
}
