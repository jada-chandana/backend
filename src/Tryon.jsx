import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import TryOnChain from "./TryonChain";
import FaceScanEffect from "./FaceScan";

const TryOn = () => {
  const { state } = useLocation();
  // Prefer navigation state, otherwise fall back to saved selection in localStorage
  let product = state?.product;
  let chainProducts = state?.chains || [];

  if (!product) {
    const saved = localStorage.getItem("selectedTryOnChain") || localStorage.getItem("selectedProduct");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        product = parsed;
        // If no chains were passed, derive them from saved product images
        if (!chainProducts.length) {
          chainProducts = (parsed.images || []).map((img, i) => ({
            id: `${parsed.id}-chain-${i}`,
            image: img,
            chainType: (parsed.chainTypes && parsed.chainTypes[i]) || (i === 0 ? "choker" : "long"),
          }));
        }
        console.log("TryOn: restored product from localStorage", product, chainProducts);
      } catch (err) {
        console.warn("TryOn: failed to parse saved product", err);
      }
    }
  }

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const faceMeshRef = useRef(null);
  const cameraRef = useRef(null);

  const [faceMeshReady, setFaceMeshReady] = useState(false);
  const [scanDone, setScanDone] = useState(false);
  const [activeChain, setActiveChain] = useState({
    image: product?.image || product?.images?.[0] || chainProducts[0]?.image || null,
    chainType: product?.chainType || chainProducts[0]?.chainType || "choker",
  });
  const [showChains, setShowChains] = useState(false);

  /** ---------- Scan Timer ---------- */
  useEffect(() => {
    const timer = setTimeout(() => setScanDone(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  /** ---------- Camera + FaceMesh Setup ---------- */
  useEffect(() => {
    if (!videoRef.current) return;

    const loadScript = (src, globalName) =>
      new Promise((resolve, reject) => {
        if (window[globalName]) return resolve();
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = () =>
          setTimeout(() =>
            window[globalName] ? resolve() : reject(new Error(`${globalName} not found`))
          , 50);
        s.onerror = reject;
        document.head.appendChild(s);
      });

    const startFaceMesh = async () => {
      try {
        // Load Mediapipe scripts
        await Promise.all([
          loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js", "FaceMesh"),
          loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js", "Camera"),
        ]);

        // Get camera stream
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoRef.current.srcObject = stream;

        // Wait for video metadata
        await new Promise((resolve) => {
          if (videoRef.current.readyState >= 1) return resolve();
          videoRef.current.onloadedmetadata = () => resolve();
        });

        await videoRef.current.play();

        // Debugging: check video dimensions
        console.log("Video ready:", videoRef.current.videoWidth, videoRef.current.videoHeight);

        const videoWidth = videoRef.current.videoWidth || 480;
        const videoHeight = videoRef.current.videoHeight || 480;

        // Initialize FaceMesh
        const FaceMeshClass = window.FaceMesh || window.faceMesh;
        faceMeshRef.current = new FaceMeshClass({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });

        faceMeshRef.current.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.6,
          minTrackingConfidence: 0.6,
        });

        faceMeshRef.current.onResults((results) => {
          faceMeshRef.current.latestResults = results;
          setFaceMeshReady(true);
        });

        const CameraClass = window.Camera || window.cameraUtils?.Camera;
        cameraRef.current = new CameraClass(videoRef.current, {
          width: videoWidth,
          height: videoHeight,
          onFrame: async () => {
            if (faceMeshRef.current) await faceMeshRef.current.send({ image: videoRef.current });
          },
        });

        cameraRef.current.start();
        console.log("FaceMesh started");
      } catch (err) {
        console.error("FaceMesh init failed:", err);
        setFaceMeshReady(false);
      }
    };

    startFaceMesh();

    return () => {
      cameraRef.current?.stop();
      faceMeshRef.current?.close?.();
      videoRef.current?.srcObject?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!product) return <h2>No product selected</h2>;

  return (
    <div style={{ display: "grid", placeItems: "center", height: "100vh" }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 480, aspectRatio: "1 / 1" }}>
        {/* Show video feed for debugging */}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            borderRadius: 12,
          }}
        />

        {/* Canvas for chain */}
        <canvas
          ref={canvasRef}
          width={480}
          height={480}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        />

        {/* Scan animation */}
        {!scanDone && <FaceScanEffect canvasRef={canvasRef} active />}

        {/* Chain rendering */}
        {scanDone && faceMeshReady && activeChain.image && (
         // ADD videoRef prop to TryOnChain


  <TryOnChain
    faceMesh={faceMeshRef.current}
    canvasRef={canvasRef}
    videoRef={videoRef}   // ✅ NEW
    chainImage={activeChain.image}
    chainType={activeChain.chainType}
  />
)}

       

        {/* Selected chain toggle */}
        {scanDone && !showChains && activeChain.image && (
          <img
            src={activeChain.image}
            alt="selected chain"
            onClick={() => setShowChains(true)}
            style={{
              position: "absolute",
              bottom: 20,
              left: 20,
              width: 60,
              height: 60,
              cursor: "pointer",
              borderRadius: 8,
              border: "2px solid gold",
            }}
          />
        )}

        {/* Chain selection list */}
        {scanDone && showChains && (
          <div
            style={{
              position: "absolute",
              bottom: 10,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              gap: 12,
              overflowX: "auto",
              padding: "0 10px",
            }}
          >
            {chainProducts
              .filter((item) => item.chainType || item.category === "chain")
              .map((item) => (
                <img
                  key={item.id}
                  src={item.image}
                  alt="chain"
                  onClick={() => {
                    setActiveChain({ image: item.image, chainType: item.chainType });
                    setShowChains(false);
                  }}
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 8,
                    cursor: "pointer",
                    border: activeChain.chainType === item.chainType ? "2px solid gold" : "2px solid transparent",
                  }}
                />
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TryOn;
