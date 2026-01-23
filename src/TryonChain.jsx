
import { useEffect, useRef } from "react";

/**
 * REALISTIC COLLARBONE CHAIN (FINAL)
 */
const SHORT_CHAIN = {
  widthFactor: 1.35,
  heightFactor: 0.45,
  curveDepth: 14,
  sideScale: 0.88,
  smoothing: 0.28,
  hideYaw: 0.12,
};

function TryOnChain({
  faceMesh,
  canvasRef,
  videoRef,
  chainImage,
  chainPreset = SHORT_CHAIN,
}) {
  const imgRef = useRef(new Image());
  const lastRef = useRef({
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    tilt: 0,
    alpha: 0,
  });

  /* preload chain image */
  useEffect(() => {
    imgRef.current = new Image();
    imgRef.current.src = chainImage;
  }, [chainImage]);

  useEffect(() => {
    let raf;

    const draw = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      const ctx = canvas?.getContext("2d");
      const res = faceMesh?.latestResults;

      if (!ctx || !video || !imgRef.current.complete) {
        raf = requestAnimationFrame(draw);
        return;
      }

      if (
        canvas.width !== video.videoWidth ||
        canvas.height !== video.videoHeight
      ) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (!res?.multiFaceLandmarks?.length) {
        raf = requestAnimationFrame(draw);
        return;
      }

      const lm = res.multiFaceLandmarks[0];

      /* key landmarks */
      const leftJaw = lm[234];
      const rightJaw = lm[454];
      const chin = lm[152];
      const forehead = lm[10];

      if (!leftJaw || !rightJaw || !chin || !forehead) {
        raf = requestAnimationFrame(draw);
        return;
      }

      const vw = canvas.width;
      const vh = canvas.height;

      /* ---------- geometry ---------- */
      const lx = leftJaw.x * vw;
      const rx = rightJaw.x * vw;
      const ly = leftJaw.y * vh;
      const ry = rightJaw.y * vh;

      const jawWidth = Math.hypot(rx - lx, ry - ly);
      const centerX = (lx + rx) / 2;

      const jawMidY = (ly + ry) / 2;

      const faceHeight =
        Math.abs(chin.y - forehead.y) * vh;

      /* ✅ TRUE COLLARBONE POSITION */
      const centerY =
        jawMidY + faceHeight * 0.72;

      const chainWidth = jawWidth * chainPreset.widthFactor;
      const chainHeight =
        jawWidth * chainPreset.heightFactor;

      /* ---------- rotation ---------- */
      const tilt = Math.atan2(ry - ly, rx - lx);

      /* ---------- yaw ---------- */
      const yaw = Math.abs(leftJaw.z - rightJaw.z);
      let alpha = Math.max(0, 1 - yaw / chainPreset.hideYaw);

      if (jawWidth < vw * 0.22 || yaw > chainPreset.hideYaw * 1.3) {
        alpha = 0;
      }

      /* ---------- smoothing ---------- */
      const last = lastRef.current;
      const s = chainPreset.smoothing;

      const sx = last.x + (centerX - last.x) * s;
      const sy = last.y + (centerY - last.y) * s;
      const sw = last.w + (chainWidth - last.w) * s;
      const sh = last.h + (chainHeight - last.h) * s;
      const st = last.tilt + (tilt - last.tilt) * s;
      const sa = last.alpha + (alpha - last.alpha) * s;

      lastRef.current = {
        x: sx,
        y: sy,
        w: sw,
        h: sh,
        tilt: st,
        alpha: sa,
      };

      if (sa <= 0.01) {
        raf = requestAnimationFrame(draw);
        return;
      }

      /* ---------- draw chain ---------- */
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(st);
      ctx.globalAlpha = sa;

      ctx.shadowColor = "rgba(0,0,0,0.3)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 5;

      const segments = 32;
      const segW = sw / segments;

      for (let i = 0; i < segments; i++) {
        const t = i / (segments - 1);
        const x = -sw / 2 + i * segW;

        const curve =
          Math.sin(t * Math.PI) * chainPreset.curveDepth;

        const scale =
          1 -
          Math.abs(t - 0.5) *
          (1 - chainPreset.sideScale) *
          (1 + yaw * 2.5);

        ctx.save();
        ctx.translate(x, curve);
        ctx.scale(scale, scale);

        ctx.drawImage(
          imgRef.current,
          (imgRef.current.width / segments) * i,
          0,
          imgRef.current.width / segments,
          imgRef.current.height,
          0,
          -sh / 2,
          segW,
          sh
        );

        ctx.restore();
      }

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [faceMesh, chainPreset]);

  return null;
}

export default TryOnChain;