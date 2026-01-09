import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const TryOn = () => {
  const location = useLocation();
  const product = location.state?.product;

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const earringImgRef = useRef(new Image());

  const cameraRef = useRef(null);
  const faceMeshRef = useRef(null);

  const mediaRecorderRef = useRef(null);
  const recordedVideoRef = useRef(null);

  const recordingStartedRef = useRef(false);
  const noFaceFramesRef = useRef(0);

  const prev = useRef({
    left: { x: 0, y: 0 },
    right: { x: 0, y: 0 },
  });

  const YAW_THRESHOLD = 0.06;
  const NO_FACE_LIMIT = 45; // ~1.5 seconds at 30fps

  /* ───────── LOAD EARRING IMAGE ───────── */
  useEffect(() => {
    if (product?.image) {
      earringImgRef.current.src = product.image;
    }
  }, [product]);

  /* ───────── STOP EVERYTHING ───────── */
  const stopEverything = () => {
    console.log("🛑 Stopping all resources");

    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }

    if (cameraRef.current) {
      cameraRef.current.stop();
      cameraRef.current = null;
    }

    if (faceMeshRef.current) {
      faceMeshRef.current.close();
      faceMeshRef.current = null;
    }

    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
  };

  /* ───────── START RECORDING ───────── */
  const startRecording = () => {
    if (recordingStartedRef.current) return;

    recordingStartedRef.current = true;
    mediaRecorderRef.current.start();
    console.log("▶ Recording started");
  };

  /* ───────── FACEMESH RESULTS ───────── */
  const onResults = (res) => {
  const canvas = canvasRef.current;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(res.image, 0, 0, canvas.width, canvas.height);

  if (!res.multiFaceLandmarks) return;

  const lm = res.multiFaceLandmarks[0];
  const img = earringImgRef.current;

  const leftEye = lm[33];
  const rightEye = lm[263];
  const nose = lm[1];

  const faceWidth = Math.abs(lm[234].x - lm[454].x) * canvas.width;

  // 🔥 NORMALIZED YAW (−1 to +1)
  const yawRaw =
    (nose.x - (leftEye.x + rightEye.x) / 2) /
    (faceWidth / canvas.width);

  // 🧠 REALISTIC DEPTH
  const leftDepth = Math.max(0.6, 1 - yawRaw);
  const rightDepth = Math.max(0.6, 1 + yawRaw);

  // ✨ OPACITY FADE
  const alpha = Math.max(0.35, 1 - Math.abs(yawRaw * 1.2));

  // 💫 NATURAL SWING
  const swing = yawRaw * faceWidth * 0.04;

  const baseSize = faceWidth * 0.18;
  const drop = baseSize * 0.55;
  const outward = faceWidth * 0.04;

  const lerp = (a, b, t = 0.25) => a + (b - a) * t;

  const lx = lm[234].x * canvas.width - outward - swing;
  const ly = lm[234].y * canvas.height + drop;
  prev.current.left.x = lerp(prev.current.left.x, lx);
  prev.current.left.y = lerp(prev.current.left.y, ly);

  const rx = lm[454].x * canvas.width + outward - swing;
  const ry = lm[454].y * canvas.height + drop;
  prev.current.right.x = lerp(prev.current.right.x, rx);
  prev.current.right.y = lerp(prev.current.right.y, ry);

  const draw = (x, y, scale) => {
    if (!img.complete) return;
    const ar = img.width / img.height || 1;
    const size = baseSize * scale;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x - size / (2 * ar), y, size / ar, size);
    ctx.globalAlpha = 1;
  };

  draw(prev.current.left.x, prev.current.left.y, leftDepth);
  draw(prev.current.right.x, prev.current.right.y, rightDepth);
};


  /* ───────── INIT CAMERA + FACEMESH + RECORDER ───────── */
  useEffect(() => {
    if (!videoRef.current || !canvasRef.current) return;

    faceMeshRef.current = new window.FaceMesh({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });

    faceMeshRef.current.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.6,
    });

    faceMeshRef.current.onResults(onResults);

    cameraRef.current = new window.Camera(videoRef.current, {
      width: 480,
      height: 480,
      onFrame: async () => {
        if (faceMeshRef.current) {
          await faceMeshRef.current.send({ image: videoRef.current });
        }
      },
    });

    cameraRef.current.start();

    const stream = canvasRef.current.captureStream(30);

    const mimeType =
      MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm;codecs=vp8";

    mediaRecorderRef.current = new MediaRecorder(stream, { mimeType });

    const chunks = [];
    mediaRecorderRef.current.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };

    mediaRecorderRef.current.onstop = () => {
      recordedVideoRef.current = new Blob(chunks, { type: mimeType });
      console.log("✅ Video captured:", recordedVideoRef.current);
    };

    return () => stopEverything();
  }, []);

  /* ───────── UI ───────── */
  return (
    <div style={{ height: "100vh", display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", width: 480, height: 480 }}>
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          style={{ display: "none" }}
        />
        <canvas ref={canvasRef} width={480} height={480} />
      </div>
    </div>
  );
};

export default TryOn;
