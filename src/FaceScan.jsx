import { useEffect, useRef } from "react";

const FaceScan = ({ canvasRef, active }) => {
  const yRef = useRef(0);
  const dirRef = useRef(1);
  const animRef = useRef(null);

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Dark overlay
      ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Scan line
      ctx.fillStyle = "rgba(0, 255, 255, 0.9)";
      ctx.fillRect(0, yRef.current, canvas.width, 2);

      // Text
      ctx.fillStyle = "#00ffff";
      ctx.font = "16px Arial";
      ctx.textAlign = "center";
      ctx.fillText("Scanning face...", canvas.width / 2, canvas.height - 20);

      // Move line
      yRef.current += dirRef.current * 3;
      if (yRef.current <= 0 || yRef.current >= canvas.height) {
        dirRef.current *= -1;
      }

      animRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active]);

  return null;
};

export default FaceScan;
