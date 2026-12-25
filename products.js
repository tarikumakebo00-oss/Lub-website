"use strict";

async function loadLubProducts() {
  const productGrid = document.getElementById("productGrid");

  if (!productGrid) {
    console.error("LUB: Product grid not found.");
    return;
  }

  if (!window.lubSupabase) {
    productGrid.textContent = "Products are temporarily unavailable.";
    console.error("LUB Supabase is not initialized.");
    return;
  }

  productGrid.textContent = "Loading available LUB products...";

  try {
    const { data, error } = await window.lubSupabase
      .from("products")
      .select("id, name, description, image_url, estimated_value")
      .eq("status", "published")
      .order("id", { ascending: false });

    if (error) throw error;

    productGrid.replaceChildren();

    if (!data || data.length === 0) {
      productGrid.textContent = "No published products available yet.";
      return;
    }

    data.forEach((product) => {
      const card = document.createElement("article");
      card.className = "product-card";
      card.dataset.category = "all";

      const imageBox = document.createElement("div");
      imageBox.className = "product-image";

      if (product.image_url) {
        const image = document.createElement("img");
        image.src = product.image_url;
        image.alt = product.name;
        image.loading = "lazy";
        imageBox.appendChild(image);
      } else {
        const placeholder = document.createElement("div");
        placeholder.className = "product-placeholder";
        placeholder.textContent = "LUB";
        imageBox.appendChild(placeholder);
      }

      const info = document.createElement("div");
      info.className = "product-info";

      const category = document.createElement("div");
      category.className = "product-category";
      category.textContent = "LUB PRODUCTS";

      const title = document.createElement("h3");
      title.textContent = product.name;

      const description = document.createElement("p");
      description.textContent =
        product.description || "Discover this LUB product.";

      const bottom = document.createElement("div");
      bottom.className = "product-bottom";

      const value = document.createElement("span");
      value.className = "demo-label";

      value.textContent =
        product.estimated_value != null
          ? Number(product.estimated_value).toLocaleString("en-ET") + " ETB"
          : "AVAILABLE";

      const button = document.createElement("button");
      button.className = "view-btn";
      button.type = "button";
      button.dataset.product = product.name;
      button.textContent = "View details →";

      bottom.append(value, button);
      info.append(category, title, description, bottom);
      card.append(imageBox, info);
      productGrid.appendChild(card);
    });

    console.log("LUB products displayed:", data.length);

  } catch (error) {
    console.error("LUB products error:", error.message);
    productGrid.textContent =
      "Unable to load products. Please try again later.";
  }
}

loadLubProducts();

console.log("LUB Products module loaded.");