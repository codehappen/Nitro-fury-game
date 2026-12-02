import React, { useEffect, useRef } from 'react';
import { drawPlayerCar } from '../game/carRenderer';
import { CarDefinition } from '../game/types';

interface CarPreviewCanvasProps {
  car: CarDefinition;
  width?: number;
  height?: number;
  showNitro?: boolean;
  className?: string;
}

export const CarPreviewCanvas: React.FC<CarPreviewCanvasProps> = ({
  car,
  width = 140,
  height = 180,
  showNitro = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Subtle floor turntable spotlight
      const cx = width / 2;
      const cy = height / 2 + 4;
      const spot = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.min(width, height) * 0.45);
      spot.addColorStop(0, `${car.glowColor}33`);
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, width, height);

      const scale = Math.min(width / 96, height / 155);
      const carW = 46 * scale;
      const carH = 84 * scale;
      const hoverY = cy + Math.sin(t * 2.4) * 2.5;

      drawPlayerCar(
        ctx,
        car,
        cx,
        hoverY,
        carW,
        carH,
        Math.sin(t * 1.4) * 0.03,
        showNitro,
        true,
        0,
        t
      );

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [car, width, height, showNitro]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block select-none ${className}`}
      aria-label={`${car.name} top-down vehicle preview`}
    />
  );
};
