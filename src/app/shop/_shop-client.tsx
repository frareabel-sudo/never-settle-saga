"use client";

import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/product-card";
import { FadeIn } from "@/components/motion-wrapper";
import { ProductsBanner } from "@/components/products-banner";
import { CampaignBanner } from "@/components/campaign-banner";
import { type Product } from "@/lib/data";
import {
  buildCategoryTree,
  matchesCategory,
  parentOf,
} from "@/lib/category-tree";

export default function ShopClient({
  products,
  categories,
}: {
  products: Product[];
  categories: string[];
}) {
  const searchParams = useSearchParams();
  const [activeCategory, setActiveCategory] = useState("All");

  // `/shop?category=Keychains` — the home page's category cards link in this
  // way. An unknown name falls back to "All" rather than showing an empty grid,
  // so a stale link is merely unhelpful instead of looking like a dead shop.
  useEffect(() => {
    const requested = searchParams.get("category");
    if (!requested) return;
    const known = categories.some(
      (c) => c.toLowerCase() === requested.toLowerCase(),
    );
    setActiveCategory(
      known
        ? categories.find((c) => c.toLowerCase() === requested.toLowerCase())!
        : "All",
    );
  }, [searchParams, categories]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "rating">("featured");

  const tree = useMemo(() => buildCategoryTree(categories), [categories]);

  // The sub-row belongs to whichever top-level category is in play, whether the
  // visitor clicked the parent or one of its children.
  const activeRoot = useMemo(
    () => (activeCategory === "All" ? null : parentOf(activeCategory)),
    [activeCategory],
  );
  const subCategories = useMemo(
    () => tree.find((n) => n.value === activeRoot)?.children ?? [],
    [tree, activeRoot],
  );

  const filtered = useMemo(() => {
    let result = products;
    if (activeCategory !== "All") {
      // v3.33.4 — match against multi-category list, falling back to legacy
      // single mirror. Selecting a parent also matches its subcategories.
      result = result.filter((p) => {
        const owned =
          Array.isArray(p.categories) && p.categories.length > 0
            ? p.categories
            : [p.category];
        return matchesCategory(owned, activeCategory);
      });
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (Array.isArray(p.categories) && p.categories.some((c) => c.toLowerCase().includes(q)))
      );
    }
    switch (sortBy) {
      case "price-asc":
        result = [...result].sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        result = [...result].sort((a, b) => b.price - a.price);
        break;
      case "rating":
        result = [...result].sort((a, b) => b.rating - a.rating);
        break;
    }
    return result;
  }, [products, activeCategory, searchQuery, sortBy]);

  return (
    <>
      {/* Header */}
      <section className="pt-24 lg:pt-28 pb-8 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Range showcase above the title, same order as the home hero:
              picture first, words underneath. */}
          <CampaignBanner className="rounded-2xl overflow-hidden mb-8" />
          <ProductsBanner variant="strip" />

          <FadeIn>
            <h1 className="font-display text-4xl sm:text-5xl font-bold mt-8 mb-4">
              The <span className="text-gradient">Collection</span>
            </h1>
            <p className="text-ink-muted text-lg max-w-2xl">
              Every piece handcrafted in our London workshop. Browse our full range of
              3D printed creations, keychains, organisers and personalised stationery.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* Filters */}
      {/* z-40: the product cards' status badges are z-30, and equal z-index is
          resolved by DOM order — the cards come later, so at z-30 the badges
          painted straight over this bar as the grid scrolled under it. */}
      <section className="sticky top-16 lg:top-20 z-40 bg-surface-strip/95 backdrop-blur-md border-b border-surface-line/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            {/* Category tabs — top level only; children live in the sub-row */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none w-full sm:w-auto">
              <button
                onClick={() => setActiveCategory("All")}
                className={`px-4 py-2 text-sm rounded-full whitespace-nowrap transition-all ${
                  activeCategory === "All"
                    ? "bg-brand-500 text-white font-medium"
                    : "bg-surface-card/50 text-ink-muted hover:text-foreground hover:bg-surface-card"
                }`}
              >
                All
              </button>
              {tree.map((node) => (
                <button
                  key={node.value}
                  onClick={() => setActiveCategory(node.value)}
                  className={`px-4 py-2 text-sm rounded-full whitespace-nowrap transition-all ${
                    activeRoot === node.value
                      ? "bg-brand-500 text-white font-medium"
                      : "bg-surface-card/50 text-ink-muted hover:text-foreground hover:bg-surface-card"
                  }`}
                >
                  {node.label}
                </button>
              ))}
            </div>

            <div className="flex gap-3 w-full sm:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:w-56">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft" />
                <Input
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="h-10 px-3 rounded border border-surface-line bg-surface-card text-sm text-foreground focus:border-brand-500/50 focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
          </div>

          {/* Sub-row — only for a parent that actually has children, so the bar
              keeps its height everywhere else. "All <parent>" returns to the
              whole parent without leaving it. */}
          {subCategories.length > 0 && activeRoot && (
            <div className="flex gap-2 overflow-x-auto pt-3 pb-1 scrollbar-none border-t border-surface-line/20 mt-3">
              <button
                onClick={() => setActiveCategory(activeRoot)}
                className={`px-3 py-1.5 text-xs rounded-full whitespace-nowrap transition-all ${
                  activeCategory === activeRoot
                    ? "bg-brand-500/15 text-brand-600 font-medium ring-1 ring-brand-500/30"
                    : "text-ink-muted hover:text-foreground hover:bg-surface-card/60"
                }`}
              >
                All {activeRoot}
              </button>
              {subCategories.map((sub) => (
                <button
                  key={sub.value}
                  onClick={() => setActiveCategory(sub.value)}
                  className={`px-3 py-1.5 text-xs rounded-full whitespace-nowrap transition-all ${
                    activeCategory === sub.value
                      ? "bg-brand-500/15 text-brand-600 font-medium ring-1 ring-brand-500/30"
                      : "text-ink-muted hover:text-foreground hover:bg-surface-card/60"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Products Grid */}
      <section className="py-12 bg-surface min-h-[60vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-sm text-ink-soft mb-6">
            {filtered.length} product{filtered.length !== 1 && "s"}
          </p>

          {filtered.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filtered.map((product, i) => (
                <ProductCard key={product.id} product={product} index={i} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20">
              <p className="text-ink-muted text-lg mb-2">No products yet</p>
              <p className="text-ink-soft text-sm mb-6 max-w-md mx-auto">
                We&apos;re busy crafting our collection. Check back soon or get in touch to discuss a custom order.
              </p>
              <div className="flex gap-3 justify-center">
                {(activeCategory !== "All" || searchQuery) && (
                  <Button variant="outline" onClick={() => { setActiveCategory("All"); setSearchQuery(""); }}>
                    Clear Filters
                  </Button>
                )}
                <a href="/contact">
                  <Button variant="outline">Contact Us</Button>
                </a>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
