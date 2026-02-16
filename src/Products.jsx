import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import ProductCard from "./ProductCard";
import "./Products.css";
const BASE_URL = import.meta.env.VITE_BASE_URL; 

function Products() {
    const { category } = useParams(); 
  
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [initialized, setInitialized] = useState(false);

    useEffect(() => {
        if (!category) return;
        fetchProducts();
    }, [category]);
       
   const fetchProducts = async () => {
  try {
    if (!initialized) setLoading(true);

    const res = await axios.get(`${BASE_URL}/api/subcategories`);

    const filtered = res.data.filter(
      (item) =>
        item.productCategory?.toLowerCase() === category.toLowerCase()
    );

    setProducts(filtered);
    setInitialized(true);
  } catch (error) {
    console.error("Error fetching products", error);
  } finally {
    setLoading(false);
  }
};

    if (loading) return <h3>Loading products...</h3>;

    return (
        <div className="necklaces-page">
            <h2>
                Export Quality {category} — Direct from factory to you ✨
            </h2>

            <div className="product-grid">
                {products.length > 0 ? (
                    products.map((item) => (
                        <ProductCard
                            key={item.id}
                            product={item}
                        />

                    ))
                ) : (
                    <p>No products found for this category.</p>
                )}
            </div> 


        </div>
    );
}

export default Products;



