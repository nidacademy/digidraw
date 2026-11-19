'use client';

import React, { useEffect, useRef } from 'react';

const MIN_R = 60;
const MAX_R = 600;

/**
 * Spotlight for presentations: dims the slide except a soft circle around the
 * cursor. Scroll changes the circle's size. Like the laser, it never touches
 * the Excalidraw scene.
 */
export default function SpotlightOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let cursor: { x: number; y: number } | null = null;
    let radius = 170;
    let raf = 0;

    const render = () => {
      raf = 0;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      if (!cursor) return;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-out';
      const g = ctx.createRadialGradient(cursor.x, cursor.y, radius * 0.82, cursor.x, cursor.y, radius);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cursor.x, cursor.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      kick();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      cursor = { x: e.clientX - r.left, y: e.clientY - r.top };
      kick();
    };
    const leave = () => {
      cursor = null;
      kick();
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      radius = Math.min(MAX_R, Math.max(MIN_R, radius * (e.deltaY > 0 ? 0.9 : 1.1)));
      kick();
    };

    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', move);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', move);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-present-overlay
      className="absolute inset-0 z-[55] w-full h-full touch-none"
      style={{ cursor: 'none' }}
    />
  );
}
