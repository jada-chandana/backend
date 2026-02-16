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
// ----- Fetch all necklaces -----
useEffect(() => {
  const fetchNecklaces = async () => {
    console.log("Fetching necklaces from API...");

    try {
      const res = await axios.get(
        "https://jewellery.aspireths.com/api/subcategories"
      );

      console.log("Raw API response:", res.data);

      const BASE_URL = "https://jewellery.aspireths.com";

      const necklaces = res.data
        .filter((item) =>
          (item.productCategory || "")
            .toLowerCase()
            .includes("necklace")
        )
        .map((item) => {
          let primaryImage = "";

          // 🔥 Proper numeric sorting of image_1, image_2...
          const imageKeys = Object.keys(item)
            .filter((key) => key.startsWith("image_") && item[key])
            .sort((a, b) => {
              const numA = parseInt(a.split("_")[1]) || 0;
              const numB = parseInt(b.split("_")[1]) || 0;
              return numA - numB;
            });

          // ✅ Use first valid image
          if (imageKeys.length > 0) {
            const path = item[imageKeys[0]];

            if (path && path !== "undefined") {
              primaryImage = path.startsWith("http")
                ? path
                : `${BASE_URL}${path}`;
            }
          }

          // ✅ Fallback to media if no image_ found
          if (!primaryImage && Array.isArray(item.media)) {
            const mediaImage = item.media.find((m) =>
              /\.(png|jpe?g|webp)$/i.test(m)
            );

            if (mediaImage) {
              primaryImage = mediaImage.startsWith("http")
                ? mediaImage
                : `${BASE_URL}${mediaImage}`;
            }
          }

          return {
            id: item.id,
            image: primaryImage,
            chainType: item.chainType || "necklace",
          };
        })
        .filter((item) => item.image && item.image !== "");

      console.log("Processed necklaces:", necklaces);

      setAllNecklaces(necklaces);

      // ✅ Set default active chain safely
      if (necklaces.length) {
        setActiveChain((prev) =>
          prev && prev.image
            ? prev
            : {
                image: necklaces[0].image,
                chainType: necklaces[0].chainType,
              }
        );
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
    <div
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 480,
        aspectRatio: "1 / 1",
      }}
    >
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
            bottom: 15,
            left: 0,
            right: 0,
            display: "flex",
            gap: 14,
            overflowX: "auto",
            padding: "10px 15px",
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(6px)",
            scrollBehavior: "smooth",
            justifyContent: "flex-start",
          }}
        >
          {allNecklaces.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                setActiveChain({
                  image: item.image,
                  chainType: item.chainType || "choker",
                });
                setShowChains(false);
              }}
              style={{
                minWidth: 70,
                height: 70,
                flexShrink: 0,
                borderRadius: 12,
                overflow: "hidden",
                cursor: "pointer",
                border:
                  activeChain?.image === item.image
                    ? "2px solid gold"
                    : "2px solid transparent",
                transition: "all 0.3s ease",
                background: "#111",
              }}
            >
              <img
                src={item.image}
                alt="chain"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);
};

export default TryOn;