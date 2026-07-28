'use client';
import { useEffect, useRef } from 'react';
import { inr } from '@/lib/format';

export default function BarChart({ data }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const max = Math.max(...data.map((d) => d.value), 1);
    const barH = 34;
    const gap = 26;
    const leftPad = 90;
    const rightPad = 20;
    const topPad = 14;
    data.forEach((d, i) => {
      const y = topPad + i * (barH + gap);
      const maxBarW = w - leftPad - rightPad;
      const bw = Math.max(2, (d.value / max) * maxBarW);
      ctx.fillStyle = '#4b5563';
      ctx.font = '11.5px -apple-system,sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, leftPad - 10, y + barH / 2);
      ctx.fillStyle = '#eef1f5';
      ctx.fillRect(leftPad, y, maxBarW, barH);
      ctx.fillStyle = d.color;
      ctx.fillRect(leftPad, y, bw, barH);
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'left';
      ctx.font = 'bold 11.5px -apple-system,sans-serif';
      ctx.fillText(inr(d.value), leftPad + bw + 8, y + barH / 2);
    });
  }, [data]);

  return <canvas ref={canvasRef} width={380} height={220} />;
}
