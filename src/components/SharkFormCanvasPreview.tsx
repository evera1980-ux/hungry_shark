import React, { useEffect, useRef } from 'react';
import {
  computeSpineSliceDeformation,
  getPrebakedTintedFrame,
  getPreySwimGait,
} from '../game/canvasRenderer';
import {
  getPrey140ImageUrl,
  getPreyConfigById,
} from '../game/preyDatabase140';
import { getSharkFormById } from '../game/sharkEvolutionConfig';
import { spriteSheetManager } from '../game/spriteSheetManager';

interface SharkFormCanvasPreviewProps {
  sharkId?: string;
  preyId?: string;
  width?: number;
  height?: number;
  locked?: boolean;
  animate?: boolean;
  heroStage?: boolean;
  className?: string;
}

export const SharkFormCanvasPreview: React.FC<SharkFormCanvasPreviewProps> = ({
  sharkId,
  preyId,
  width = 88,
  height = 56,
  locked = false,
  animate = false,
  heroStage = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let phase = heroStage ? 0.4 : Math.random() * Math.PI * 2;
    const preyConfig = preyId ? getPreyConfigById(preyId) : undefined;
    const sharkForm = !preyId
      ? getSharkFormById(sharkId || 'shark_00_clown_fry')
      : undefined;
    const glowColor = preyConfig
      ? '#00f0ff'
      : sharkForm?.glowColor ?? '#38bdf8';
    const swimGait = preyConfig ? getPreySwimGait(preyConfig) : 'SHARK_APEX';

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (
        canvas.width !== Math.round(width * dpr) ||
        canvas.height !== Math.round(height * dpr)
      ) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      if (heroStage) {
        // Deep-Sea Bioluminescent & Sunlit Aura Backdrop (Zero bubbles or swirl arcs)
        const auraGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          10,
          width * 0.5,
          height * 0.5,
          width * 0.46
        );
        auraGrad.addColorStop(
          0,
          locked ? 'rgba(56, 189, 248, 0.22)' : `${glowColor}44`
        );
        auraGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.12)');
        auraGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
        ctx.fillStyle = auraGrad;
        ctx.fillRect(0, 0, width, height);
      } else {
        // Subtle glowing backdrop disc for compact avatars/cards
        const grad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          4,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.48
        );
        grad.addColorStop(
          0,
          locked ? 'rgba(56, 189, 248, 0.22)' : `${glowColor}33`
        );
        grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      const rawFrame = preyId
        ? spriteSheetManager.getPreySprite({
            id: preyId,
            tier: preyConfig?.tier ?? 1,
            externalPngUrl: getPrey140ImageUrl(preyId),
          })
        : sharkForm
        ? spriteSheetManager.getSharkFormFrame(sharkForm.spriteKey)
        : undefined;
      const tintVariant = locked
        ? preyId
          ? 'SILHOUETTE'
          : 'LOCKED'
        : 'NONE';
      const frame = getPrebakedTintedFrame(rawFrame, tintVariant);
      if (frame && frame.width > 0 && frame.height > 0) {
        const padX = width * (heroStage ? 0.82 : 0.88);
        const padY = height * (heroStage ? 0.84 : 0.82);
        const scale = Math.min(padX / frame.width, padY / frame.height);
        const drawW = frame.width * scale;
        const drawH = frame.height * scale;

        const floatY = heroStage ? Math.sin(phase * 0.65) * 3.5 : 0;
        ctx.translate(width * 0.5, height / 2 + floatY);
        if (locked) {
          ctx.globalAlpha = preyId ? 0.96 : 0.88;
        }

        if (animate) {
          phase += heroStage ? 0.065 : 0.11;
          ctx.rotate(Math.sin(phase) * (heroStage ? 0.016 : 0.024));
          const sliceCount = heroStage ? 18 : width >= 120 ? 12 : 8;
          const srcW = frame.width;
          const srcH = frame.height;
          const sliceSrcW = srcW / sliceCount;
          const sliceDstW = drawW / sliceCount;
          const startDstX = -drawW / 2;
          const srcPerDstRatio = srcW / Math.max(1e-4, drawW);
          const dstPerSrcRatio = drawW / Math.max(1e-4, srcW);
          const intensity = heroStage ? 0.72 : 0.92;

          let def0 = computeSpineSliceDeformation(
            1.0,
            phase,
            swimGait,
            drawH,
            intensity,
            0
          );

          for (let i = 0; i < sliceCount; i++) {
            const u1 = 1 - (i + 1) / sliceCount;
            const def1 = computeSpineSliceDeformation(
              u1,
              phase,
              swimGait,
              drawH,
              intensity,
              0
            );
            const sx = i * sliceSrcW;
            const padDst = i < sliceCount - 1 ? 0.85 : 0;
            const sw = Math.min(
              sliceSrcW + padDst * srcPerDstRatio,
              srcW - sx
            );
            const dw = sw * dstPerSrcRatio;
            const avgScaleY = 0.5 * (def0.scaleY + def1.scaleY);
            const dh = drawH * avgScaleY;
            const dx = startDstX + i * sliceDstW;
            const centerY = 0.5 * (def0.dy + def1.dy);

            ctx.drawImage(frame, sx, 0, sw, srcH, dx, centerY - dh / 2, dw, dh);
            def0 = def1;
          }
        } else {
          ctx.drawImage(frame, -drawW / 2, -drawH / 2, drawW, drawH);
        }
      }

      ctx.restore();

      if (animate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    const unsubscribe = spriteSheetManager.subscribe(() => {
      if (!animate) {
        renderFrame();
      }
    });
    const timer = window.setTimeout(renderFrame, 280);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (unsubscribe) unsubscribe();
      window.clearTimeout(timer);
    };
  }, [sharkId, preyId, width, height, locked, animate, heroStage]);

  return (
    <canvas
      ref={canvasRef}
      style={
        className
          ? undefined
          : { width: `${width}px`, height: `${height}px` }
      }
      className={`pointer-events-none select-none block ${className}`}
    />
  );
};
