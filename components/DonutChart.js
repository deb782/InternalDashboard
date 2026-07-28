'use client';
import { useEffect, useRef } from 'react';

export default function DonutChart({ segments, centerLabel }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const total = segments.reduce((s, x) => s + x.value, 0) || 1;
    const cx = w / 2;
    const cy = h / 2;
    const rOuter = Math.min(w, h) / 2 - 8;
    const rInner = rOuter * 0.6;
    let start = -Math.PI / 2;
    segments.forEach((seg) => {
      const angle = (seg.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rOuter, start, start + angle);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      start += angle;
    });
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 16px -apple-system,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pct = total ? Math.round((segments[0].value / total) * 100) : 0;
    ctx.fillText(`${pct}%`, cx, cy - 6);
    ctx.font = '10px -apple-system,sans-serif';
    ctx.fillStyle = '#6b7280';
    ctx.fillText(centerLabel || '', cx, cy + 12);
  }, [segments, centerLabel]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <canvas ref={canvasRef} width={220} height={220} />
      <div className="legend" style={{ display: 'flex', gap: 14, fontSize: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {segments.map((s) => (
          <span key={s.label}>
            <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: s.color, marginRight: 5 }} />
            {s.label} ({s.value})
          </span>
        ))}
      </div>
    </div>
  );
}
