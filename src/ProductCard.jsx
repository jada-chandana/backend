import React, { useState } from "react";
import { FaHeart, FaRegHeart, FaStar, FaShareAlt } from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { addItem } from "./redux/cartSlice.js";
import { addToWishlist, removeFromWishlist } from "./redux/wishlistSlice.js";
import "./ProductCard.css";

function ProductCard({ product }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const [showPopup, setShowPopup] = useState(false);
    const [isMobile, setIsMobile] = useState(false);

React.useEffect(() => {
  const checkMobile = () => {
    setIsMobile(window.innerWidth <= 768);
  };

  checkMobile();
  window.addEventListener("resize", checkMobile);

  return () => window.removeEventListener("resize", checkMobile);
}, []);


  

  // ---------------- MEDIA HELPERS ----------------
  const BASE_URL = import.meta.env.VITE_BASE_URL;


  const getMediaUrl = (path) => {
    const url = path?.startsWith("http") ? path : `${BASE_URL}${path}`;
    return url;
  };

  const getMediaArray = () => {
    if (product.images && product.images.length) {
      const arr = product.images.map(getMediaUrl);
      return arr;
    }
    if (product.media && product.media.length) {
      const arr = product.media.map(getMediaUrl);
      return arr;
    }
    if (product.image) {
      const arr = [getMediaUrl(product.image)];
      return arr;
    }
    
    return [];
  };

  const getFirstImage = () => {
    const first = getMediaArray()[0] || "";
    return first;
  };

  // ---------------- WISHLIST ----------------
  const isLiked = wishlistItems.some((item) => item.id === product.id);


  const toggleLike = () => {
   
    if (isLiked) {
      dispatch(removeFromWishlist(product.id));
    } else {
      dispatch(addToWishlist(product));
    }
    setShowPopup(true);
    setTimeout(() => setShowPopup(false), 1200);
  };

  // ---------------- SHARE ----------------
  const handleShare = () => {
    const url = `${window.location.origin}/product/${product.id}`;
    
    if (navigator.share) {
      navigator.share({
        title: product.subCategaryname,
        text: "Check out this product!",
        url,
      });
    } else {
      navigator.clipboard.writeText(url);
      alert("Product link copied!");
    }
  };

  // ---------------- CART ----------------
  const handleAddToCart = () => {
    
    dispatch(
      addItem({
        id: product.id,
        name: product.subCategaryname,
        brand: product.brand,
        img: getFirstImage(),
        price: product.price,
        qty: 1,
      })
    );
    alert(`${product.subCategaryname} added to cart`);
  };

  // ---------------- RENDER ----------------
  const allMedia = getMediaArray(); // full formatted media array
  

  return (
    <div className="product-card">
      <Link
        to={`/product/${product.id}`}
        className="img-link"
        onClick={() => {
          
          localStorage.setItem(
            "selectedProduct",
            JSON.stringify({
              ...product,
              media: allMedia, // all images + videos
              img: allMedia[0], // main image
              images: allMedia, // thumbnails
            })
          );
        }}
      >
        <div className="image-container">
          <img src={getFirstImage()} alt={product.subCategaryname} className="product-image" />

          {/* Wishlist */}
          <div
            className={`heart-icon1 ${isLiked ? "liked" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
             
              toggleLike();
            }}
          >
            {isLiked ? <FaHeart /> : <FaRegHeart />}
          </div>

          {/* Share */}
          <div
            className="share-btn1"
            onClick={(e) => {
              e.stopPropagation();
              
              handleShare();
            }}
          >
            <FaShareAlt />
          </div>

          {/* Popup */}
          {showPopup && (
            <div className="popup-message">{isLiked ? "Liked ❤️" : "Unliked 💔"}</div>
          )}
        </div>
      </Link>

      <h3>{product.subCategaryname}</h3>
      <p className="brand">{product.brand}</p>

      <div className="rating-section">
        {[...Array(5)].map((_, i) => (
          <FaStar key={i} className={i < 4 ? "star filled" : "star"} />
        ))}
      </div>

      <p className="price">
        <span className="discount">₹{product.price}</span>
      </p>

      <div className="uniquer-sell">
        <button onClick={handleAddToCart} className="cart-part">
          Add to Cart
        </button>

        <button
          className="buy-now-btn"
          onClick={(e) => {
            e.stopPropagation();
         
            navigate("/payments", {
              state: {
                items: [
                  {
                    id: product.id,
                    name: product.subCategaryname,
                    img: getFirstImage(),
                    price: product.price,
                    qty: 1,
                  },
                ],
                total: product.price,
              },
            });
          }}
        >
          Buy Now
        </button>
        <button
  className={`tryon-btn ${!isMobile ? "disabled" : ""}`}
  disabled={!isMobile}
  title={!isMobile ? "Try On is available on mobile only" : "Try On"}
  onClick={(e) => {
    if (!isMobile) return;

    e.stopPropagation();

    const chainImages =
      product?.images?.length > 0
        ? product.images
        : product?.image
        ? [product.image]
        : [];

    const normalizedProduct = {
      ...product,
      image: getMediaUrl(product.image),
      images: product.images?.map(getMediaUrl),
    };

    navigate("/tryon", {
      state: {
        product: normalizedProduct,
        chains: chainImages.map((img, i) => ({
          id: `${product.id || "product"}-chain-${i}`,
          image: getMediaUrl(img),
          chainType:
            product.chainTypes?.[i] ??
            (i === 0 ? "choker" : "long"),
        })),
      },
    });
  }}
>
  Try On
</button>

      </div>
    </div>
  );
}

export default ProductCard;
