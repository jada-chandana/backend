import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import TryOnChain from "./TryonChain";
import FaceScanEffect from "./FaceScan";
import axios from "axios";

const TryOn = () => {
  const { state } = useLocation();

  // ----- Existing product / chain logic -----
  let product = state?.product;
  let chainProducts = state?.chains || [];

  if (!product) {
    const saved = localStorage.getItem("selectedTryOnChain") || localStorage.getItem("selectedProduct");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        product = parsed;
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

  // ----- Refs -----
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const faceMeshRef = useRef(null);
  const cameraRef = useRef(null);

  // ----- State -----
  const [faceMeshReady, setFaceMeshReady] = useState(false);
  const [scanDone, setScanDone] = useState(false);
  // Start with no active chain; set it once product or fetched necklaces are available
  const [activeChain, setActiveChain] = useState(null);
  const [showChains, setShowChains] = useState(false);
  const [allNecklaces, setAllNecklaces] = useState([]);

  // ----- Scan timer -----
  useEffect(() => {
    const timer = setTimeout(() => setScanDone(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  // ----- Fetch all necklaces -----
  // ----- Fetch all necklaces -----
  useEffect(() => {
    const fetchNecklaces = async () => {
      try {
        const res = await axios.get(
          "https://jewellery.aspireths.com/api/subcategories"
        );

        const necklaces = res.data
          .map((item) => ({
            id: item.id,
            // Prefer explicit images array; fall back to known single-image fields
            images: (item.images && item.images.length)
              ? item.images
              : [item.image || item.image_1].filter(Boolean),
            chainType: item.chainType || "choker",
            productCategory: (item.productCategory || item.category || "").toLowerCase(),
          }))
          // Keep only items whose category mentions "necklace"
          .filter((item) => item.productCategory.includes("necklace"))
          // Expand images into individual chain entries
          .flatMap((item) =>
            item.images.map((img, index) => ({
              id: `${item.id}-${index}`,
              image: img,
              chainType: item.chainType,
            }))
          );

        setAllNecklaces(necklaces);

        if ((!activeChain || !activeChain.image) && necklaces.length) {
          setActiveChain({
            image: necklaces[0].image,
            chainType: necklaces[0].chainType,
          });
        }

      } catch (err) {
        console.error("Failed to fetch necklaces:", err);
      }
    };

    fetchNecklaces();
  }, []);

  // If the product or necklaces arrive after mount, ensure we set a sensible default active chain
  useEffect(() => {
    if ((!activeChain || !activeChain.image) && (product || allNecklaces.length)) {
      if (product) {
        setActiveChain({
          image: product.image || product.images?.[0] || null,
          chainType: product.chainType || "choker",
        });
      } else if (allNecklaces.length) {
        setActiveChain({
          image: allNecklaces[0].image,
          chainType: allNecklaces[0].chainType,
        });
      }
    }
  }, [product, allNecklaces, activeChain]);

  // ----- Camera + FaceMesh Setup -----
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
        await Promise.all([
          loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js", "FaceMesh"),
          loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js", "Camera"),
        ]);

        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoRef.current.srcObject = stream;

        await new Promise((resolve) => {
          if (videoRef.current.readyState >= 1) return resolve();
          videoRef.current.onloadedmetadata = () => resolve();
        });

        await videoRef.current.play();

        const videoWidth = videoRef.current.videoWidth || 480;
        const videoHeight = videoRef.current.videoHeight || 480;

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

        {!scanDone && <FaceScanEffect canvasRef={canvasRef} active />}

        {scanDone && faceMeshReady && activeChain?.image && (
          <TryOnChain
            faceMesh={faceMeshRef.current}
            canvasRef={canvasRef}
            videoRef={videoRef}
            chainImage={activeChain.image}
            chainType={activeChain.chainType}
          />
        )}

        {/* Selected chain toggle */}
        {scanDone && !showChains && activeChain?.image && (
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
            {allNecklaces.map((item) => (
              <img
                key={item.id}
                src={item.image}
                alt="chain"
                onClick={() => {
                  setActiveChain({ image: item.image, chainType: item.chainType || "choker" });
                  setShowChains(false);
                }}
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 8,
                  cursor: "pointer",
                  border:
                    activeChain?.image === item.image
                      ? "2px solid gold"
                      : "2px solid transparent",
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
