import type { Metadata } from "next";
import { Suspense } from "react";
import { getProducts, getCategories } from "@/lib/data";
import ShopClient from "./_shop-client";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Shop Personalised Gifts",
  description:
    "Browse handmade gifts from our London workshop: 3D printed organisers, keychains, cake toppers, home decor and personalised stationery. Free UK shipping over £50.",
};

export default async function ShopPage() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  // ShopClient reads ?category= via useSearchParams, which needs a Suspense
  // boundary; without it the whole page would opt out of static rendering.
  return (
    <Suspense fallback={null}>
      <ShopClient products={products} categories={categories} />
    </Suspense>
  );
}
