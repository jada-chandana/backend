import { useEffect, useRef } from "react";

/**
 * SHORT chain tuned preset (3D)
 */
const SHORT_CHAIN = {
  dropFromJaw: 1.8,     // closer to neck
  widthFactor: 1.5,     // slightly wider
  heightFactor: 0.5,    // thin height
  curveDepth: 12,       // subtle 3D curve
  sideScale: 0.88,      // perspective scaling on sides
  smoothing: 0.3,       // keeps smooth movement
  hideYaw: 0.08,        // fade/hide if face rotated too much
};

function TryOnChain({ faceMesh, canvasRef, videoRef, chainImage, chainPreset = SHORT_CHAIN }) {
  const imgRef = useRef(new Image());
  const lastPosRef = useRef({ x: 0, y: 0, width: 0, height: 0, tilt: 0, alpha: 1 });

  // preload image
  useEffect(() => {
    imgRef.current.src = chainImage;
  }, [chainImage]);

  useEffect(() => {
    let rafId;

    const draw = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      const ctx = canvas?.getContext("2d");
      const results = faceMesh?.latestResults;

      if (!ctx || !video || !imgRef.current.complete) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const { videoWidth, videoHeight } = video;
      canvas.width = videoWidth;
      canvas.height = videoHeight;

      ctx.clearRect(0, 0, videoWidth, videoHeight);

      if (!results?.multiFaceLandmarks?.length) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const lm = results.multiFaceLandmarks[0];
      const leftJaw = lm[234];
      const rightJaw = lm[454];
      const chin = lm[152];

      if (!leftJaw || !rightJaw || !chin) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const jawWidth = Math.hypot(
        (rightJaw.x - leftJaw.x) * videoWidth,
        (rightJaw.y - leftJaw.y) * videoHeight
      );

      // calculate tilt based on jaw line
      let tilt = Math.atan2(rightJaw.y - leftJaw.y, rightJaw.x - leftJaw.x);

      // calculate yaw from depth difference
      const yaw = Math.abs(leftJaw.z - rightJaw.z);

      // calculate alpha (fade) based on yaw
      const alpha = Math.max(0, Math.min(1, 1 - yaw / chainPreset.hideYaw));

      // hide if jaw too small or chin too forward (alpha = 0)
      if (jawWidth < videoWidth * 0.18 || chin.z > -0.02) {
        lastPosRef.current.alpha = 0;
      }

      // position calculation
      let centerX = ((leftJaw.x + rightJaw.x) / 2) * videoWidth;
      let jawMidY = ((leftJaw.y + rightJaw.y) / 2) * videoHeight;
      let neckHeight = Math.abs(chin.y * videoHeight - jawMidY);
      let centerY = jawMidY + neckHeight * chainPreset.dropFromJaw;
      let chainWidth = jawWidth * chainPreset.widthFactor;
      let chainHeight = neckHeight * chainPreset.heightFactor;

      // smoothing
      const last = lastPosRef.current;
      centerX = last.x + (centerX - last.x) * chainPreset.smoothing;
      centerY = last.y + (centerY - last.y) * chainPreset.smoothing;
      chainWidth = last.width + (chainWidth - last.width) * chainPreset.smoothing;
      chainHeight = last.height + (chainHeight - last.height) * chainPreset.smoothing;
      tilt = last.tilt + (tilt - last.tilt) * chainPreset.smoothing;
      const smoothedAlpha = last.alpha + (alpha - last.alpha) * chainPreset.smoothing;

      lastPosRef.current = { x: centerX, y: centerY, width: chainWidth, height: chainHeight, tilt, alpha: smoothedAlpha };

      // draw chain with 3D curve
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(tilt);
      ctx.globalAlpha = smoothedAlpha;
      ctx.shadowColor = "rgba(0,0,0,0.25)";
      ctx.shadowBlur = 6;

      const segments = 28;
      const segW = chainWidth / segments;

      for (let i = 0; i < segments; i++) {
        const t = i / (segments - 1);
        const offsetX = -chainWidth / 2 + i * segW;
        const curveY = Math.sin(t * Math.PI) * chainPreset.curveDepth;
        const scale = 1 - Math.abs(t - 0.5) * (1 - chainPreset.sideScale);

        ctx.save();
        ctx.translate(offsetX, curveY);
        ctx.scale(scale, scale);
        ctx.drawImage(
          imgRef.current,
          (imgRef.current.width / segments) * i,
          0,
          imgRef.current.width / segments,
          imgRef.current.height,
          0,
          -chainHeight / 2,
          segW,
          chainHeight
        );
        ctx.restore();
      }

      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [faceMesh, chainPreset]);

  return null;
}

export default TryOnChain;
