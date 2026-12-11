async function loadLubProducts() {
  const { data, error } = await window.lubSupabase
    .from("products")
    .select("id, name, description, image_url, estimated_value")
    .eq("status", "published");

  if (error) {
    console.error("LUB products error:", error.message);
    return;
  }

  console.log("LUB published products:", data);
}

loadLubProducts();
console.log("LUB Supabase script loaded");
