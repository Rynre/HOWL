import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

export default function SignaturePad({ onChange }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
  }, []);

  const pos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    return { x, y };
  };
  const start = (e) => { e.preventDefault(); drawing.current = true; const c = canvasRef.current.getContext('2d'); const { x, y } = pos(e); c.beginPath(); c.moveTo(x, y); };
  const move = (e) => { if (!drawing.current) return; e.preventDefault(); const c = canvasRef.current.getContext('2d'); const { x, y } = pos(e); c.lineTo(x, y); c.stroke(); };
  const end = () => { drawing.current = false; onChange?.(canvasRef.current.toDataURL('image/png')); };
  const clear = () => { const cv = canvasRef.current; const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); onChange?.(null); };

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={420}
        height={120}
        className="border border-neutral-300 rounded-md bg-white touch-none cursor-crosshair w-full"
        onMouseDown={start}
        onMouseMove={move}
        onMouseUp={end}
        onMouseLeave={end}
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={end}
      />
      <div className="mt-1"><Button type="button" variant="ghost" size="sm" onClick={clear}>Clear</Button></div>
    </div>
  );
}