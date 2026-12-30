import { unstable_cache } from "next/cache";
import { getStripe } from "@/lib/stripe";
import { getContainer } from "@/lib/cosmos";
import { normalizePhotos } from "@/lib/normalizePhotos";

export type ProductStatus = "available" | "coming-soon";

export interface ProductOption {
  name: string;
  values: string[];
}

export interface ProductPhoto {
  url: string;
  variantIds: string[];      // [] = master photo
  order: number;
  uploadedAt: string;
}

export interface ProductVariant {
  id: string;
  stripePriceId: string;
  sku?: string;
  optionValues: Record<string, string>;
  price: number;
  active: boolean;
  primary: boolean;
  barcode?: string;              // v3.32
  publishToWebsite?: boolean;    // v3.32 — variant-level site visibility
  stock?: number;                // v3.32 — canonical, sourced from Cosmos enrichment
}

// v3.34 — A quantity-break offer, resolved from a Stripe price tagged with
// promoId metadata. The site never computes the discounted amount itself; it
// only swaps to `stripePriceId` once `minQty` is met, so Stripe stays the sole
// owner of every amount a customer can be charged.
export interface ProductPromotion {
  id: string;
  minQty: number;
  variantId: string;        // "" = applies to the product's base price
  stripePriceId: string;
  price: number;            // discounted unit price in pounds
}

export interface Product {
  id: string;
  stripePriceId: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  category: string;                     // primary category (legacy + Stripe metadata.category)
  categories?: string[];                // v3.33.4 — full multi-category list (Cosmos source of truth)
  description: string;
  longDescription: string;
  images: string[];                     // derived from photos; kept for legacy callers
  features: string[];
  customisable: boolean;
  customOptions?: string[];
  rating: number;
  reviews: number;
  badge?: string;
  status: ProductStatus;
  options?: ProductOption[];
  variants?: ProductVariant[];
  promotions?: ProductPromotion[];      // v3.34 — quantity-break offers from Stripe
  stock?: number;                       // products without variants; undefined = not tracked
  photos?: ProductPhoto[];              // v3.32 — sourced from Cosmos via enrichFromCosmos
  publishToWebsite?: boolean;           // v3.32 — product-level site visibility
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  image: string;
  date: string;
  readTime: string;
  author: string;
}

export interface Testimonial {
  id: string;
  name: string;
  location: string;
  text: string;
  rating: number;
  product: string;
}

// v3.33.3 — Categories now live in Cosmos and are managed via CC. The static
// list below is kept as a fallback for hard failures (Cosmos unreachable etc).
const FALLBACK_CATEGORIES = [
  "All",
  "3D FDM Printing",
  "Resin Printing",
  "Lithophane Lamps",
  "Miniatures",
  "Kit Party",
  "Agendas & Planners",
] as const;

interface CosmosCategory {
  id: string;
  name: string;
  partitionKey: "category";
}

async function fetchCategoriesFromCosmos(): Promise<string[]> {
  try {
    const container = await getContainer("categories");
    const { resources } = await container.items
      .query<CosmosCategory>(
        "SELECT * FROM c WHERE c.partitionKey = 'category' ORDER BY c.name ASC",
      )
      .fetchAll();
    if (resources.length === 0) return [...FALLBACK_CATEGORIES];
    const names = resources.map((c) => c.name).filter(Boolean);
    return ["All", ...names];
  } catch (err) {
    console.error("[data:fetchCategoriesFromCosmos] failed — using fallback:", err);
    return [...FALLBACK_CATEGORIES];
  }
}

const getCachedCategories = unstable_cache(
  fetchCategoriesFromCosmos,
  ["nss-categories-v1"],
  { revalidate: 60, tags: ["categories"] },
);

export async function getCategories(): Promise<string[]> {
  return getCachedCategories();
}

// Kept for any legacy server-side imports during migration. New code should
// call getCategories().
export const categories = FALLBACK_CATEGORIES;

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function safeJsonArray(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === "string");
    }
    return [];
  } catch {
    return [];
  }
}

function safeJsonStringArray(raw: string | undefined): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const arr = parsed.filter((v): v is string => typeof v === "string");
      return arr.length > 0 ? arr : undefined;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

async function buildVariantsFromPrices(
  stripe: ReturnType<typeof getStripe>,
  productId: string,
  defaultPriceId: string,
): Promise<{
  options?: ProductOption[];
  variants?: ProductVariant[];
  promotions?: ProductPromotion[];
}> {
  const prices = await stripe.prices.list({
    product: productId,
    active: true,
    limit: 100,
  });

  // v3.34 — Promotion prices live on the same product, tagged with promoId.
  // They are never variants and never the default price; they exist only so
  // checkout can swap to them once the quantity threshold is met.
  const promotions: ProductPromotion[] = [];
  for (const price of prices.data) {
    const meta = price.metadata ?? {};
    if (!meta.promoId || price.unit_amount == null) continue;
    const minQty = Number(meta.promoMinQty);
    if (!Number.isFinite(minQty) || minQty < 2) continue;
    promotions.push({
      id: meta.promoId,
      minQty,
      variantId: meta.promoVariantId || "",
      stripePriceId: price.id,
      price: price.unit_amount / 100,
    });
  }

  // Only treat as variants if at least one price has an option_ metadata key.
  const variantPrices = prices.data.filter((p) =>
    Object.keys(p.metadata ?? {}).some((k) => k.startsWith("opt_"))
  );
  if (variantPrices.length === 0) {
    return promotions.length > 0 ? { promotions } : {};
  }

  const optionMap = new Map<string, Set<string>>();
  const variants: ProductVariant[] = [];

  for (const price of variantPrices) {
    if (price.unit_amount == null) continue;
    const meta = price.metadata ?? {};
    const optionValues: Record<string, string> = {};
    for (const [key, value] of Object.entries(meta)) {
      if (!key.startsWith("opt_")) continue;
      const optName = key.slice(4);
      optionValues[optName] = value;
      if (!optionMap.has(optName)) optionMap.set(optName, new Set());
      optionMap.get(optName)!.add(value);
    }
    variants.push({
      id: meta.variantId || price.id,
      stripePriceId: price.id,
      sku: meta.sku || undefined,
      optionValues,
      price: price.unit_amount / 100,
      active: price.active,
      primary: price.id === defaultPriceId,
    });
  }

  const options: ProductOption[] = Array.from(optionMap.entries()).map(([name, values]) => ({
    name,
    values: Array.from(values),
  }));

  return { options, variants, promotions: promotions.length > 0 ? promotions : undefined };
}

interface CosmosVariant {
  id: string;
  stripePriceId?: string;
  publishToWebsite?: boolean;
  stock?: number;
}

interface CosmosProduct {
  id: string;
  stripeProductId?: string;
  publishToWebsite?: boolean;
  stockQuantity?: number;
  variants?: CosmosVariant[];
  photos?: unknown;
  category?: string;                  // legacy mirror
  categories?: string[];              // v3.33.4 — multi-category source of truth
}

// Merge Cosmos-owned fields (publishToWebsite, photos, stock) onto Stripe products.
// Stripe remains source of truth for price/name/description. Failures are non-fatal.
async function enrichFromCosmos(products: Product[]): Promise<Product[]> {
  if (products.length === 0) return products;
  try {
    const container = await getContainer("products");
    const { resources } = await container.items
      .query<CosmosProduct>({
        query: "SELECT * FROM c WHERE c.partitionKey = 'product'",
      })
      .fetchAll();

    const byStripeId = new Map<string, CosmosProduct>();
    for (const c of resources) {
      if (c.stripeProductId) byStripeId.set(c.stripeProductId, c);
    }

    return products.map((p) => {
      const cp = byStripeId.get(p.id);
      if (!cp) return p;

      const variantMetaByPrice = new Map<string, CosmosVariant>();
      const variantMetaById = new Map<string, CosmosVariant>();
      for (const v of cp.variants ?? []) {
        if (v.stripePriceId) variantMetaByPrice.set(v.stripePriceId, v);
        if (v.id) variantMetaById.set(v.id, v);
      }

      const mergedVariants = p.variants?.map((v) => {
        const cv = variantMetaByPrice.get(v.stripePriceId) ?? variantMetaById.get(v.id);
        if (!cv) return v;
        return {
          ...v,
          publishToWebsite: cv.publishToWebsite,
          stock: typeof cv.stock === "number" ? cv.stock : v.stock,
        };
      });

      // v3.33.4 — Cosmos `categories[]` is the source of truth; fall back to Stripe-derived single
      // `category` when Cosmos has no list yet (legacy products mid-migration).
      const cosmosCategories =
        Array.isArray(cp.categories) && cp.categories.length > 0
          ? cp.categories
          : (cp.category ? [cp.category] : undefined);

      return {
        ...p,
        publishToWebsite: cp.publishToWebsite,
        variants: mergedVariants,
        stock: typeof cp.stockQuantity === "number" ? cp.stockQuantity : undefined,
        photos: normalizePhotos(cp.photos as never),
        categories: cosmosCategories ?? p.categories,
        category: cosmosCategories?.[0] ?? p.category,
      };
    });
  } catch (err) {
    console.error("[data:enrichFromCosmos] failed — serving Stripe-only products:", err);
    return products;
  }
}

async function fetchProductsFromStripe(): Promise<Product[]> {
  const stripe = getStripe();
  const list = await stripe.products.list({
    active: true,
    expand: ["data.default_price"],
    limit: 100,
  });

  const products: Product[] = [];
  const createdById = new Map<string, number>();
  for (const sp of list.data) {
    const defaultPrice = sp.default_price;
    if (
      !defaultPrice ||
      typeof defaultPrice === "string" ||
      defaultPrice.unit_amount == null
    ) {
      continue;
    }

    const meta = sp.metadata ?? {};
    const name = sp.name ?? "Untitled";
    const slug = meta.slug && meta.slug.length > 0 ? meta.slug : slugify(name);
    const description = sp.description ?? "";
    const longDescription = meta.longDescription ?? description;
    const originalPriceRaw = meta.originalPrice;
    const originalPrice =
      originalPriceRaw && !Number.isNaN(Number(originalPriceRaw))
        ? Number(originalPriceRaw)
        : undefined;

    const { options, variants, promotions } = await buildVariantsFromPrices(
      stripe,
      sp.id,
      defaultPrice.id,
    );

    createdById.set(sp.id, sp.created ?? 0);
    products.push({
      id: sp.id,
      stripePriceId: defaultPrice.id,
      name,
      slug,
      price: defaultPrice.unit_amount / 100,
      originalPrice,
      category: meta.category && meta.category.length > 0 ? meta.category : "Uncategorised",
      categories: meta.categories && meta.categories.length > 0
        ? meta.categories.split(",").map((s) => s.trim()).filter(Boolean)
        : (meta.category && meta.category.length > 0 ? [meta.category] : ["Uncategorised"]),
      description,
      longDescription,
      images: Array.isArray(sp.images) ? sp.images : [],
      features: safeJsonArray(meta.features),
      customisable: meta.customisable === "true",
      customOptions: safeJsonStringArray(meta.customOptions),
      rating: Number.isFinite(Number(meta.rating)) ? Number(meta.rating) : 5,
      reviews: Number.isFinite(Number(meta.reviews)) ? Number(meta.reviews) : 0,
      badge: meta.badge && meta.badge.length > 0 ? meta.badge : undefined,
      status: meta.status === "coming-soon" ? "coming-soon" : "available",
      options,
      variants,
      promotions,
    });
  }

  // Two products with the same name got the same slug, so the second one could
  // never be opened (every link resolved to the first). The oldest keeps the
  // plain slug; later ones get a short, stable suffix from their Stripe id.
  const bySlug = new Map<string, Product[]>();
  for (const p of products) bySlug.set(p.slug, [...(bySlug.get(p.slug) ?? []), p]);
  for (const group of Array.from(bySlug.values())) {
    if (group.length < 2) continue;
    group.sort((a, b) => (createdById.get(a.id) ?? 0) - (createdById.get(b.id) ?? 0));
    for (const p of group.slice(1)) p.slug = `${p.slug}-${p.id.slice(-6).toLowerCase()}`;
  }

  return enrichFromCosmos(products);
}

const getCachedProducts = unstable_cache(
  fetchProductsFromStripe,
  ["nss-stripe-products-v1"],
  { revalidate: 60, tags: ["products"] }
);

// Public-listing filter: hide products flagged `publishToWebsite: false` AND
// strip unpublished variants from ones that remain. Does NOT mutate cache.
function applyPublishFilter(products: Product[]): Product[] {
  return products
    .filter((p) => p.publishToWebsite !== false)
    .map((p) => {
      if (!p.variants || p.variants.length === 0) return p;
      const visible = p.variants.filter((v) => v.publishToWebsite !== false);
      if (visible.length === p.variants.length) return p;
      return { ...p, variants: visible };
    });
}

/**
 * Fetch active, publish-enabled products. Storefront-facing — callers that
 * need the full catalogue (checkout resolution, etc.) should use the
 * unfiltered accessor `getProductByIdRaw` instead.
 */
export async function getProducts(): Promise<Product[]> {
  const all = await getCachedProducts();
  return applyPublishFilter(all);
}

/**
 * Server-side product lookup by Stripe product id. Returns unfiltered data so
 * checkout can distinguish "product doesn't exist" from "product exists but is
 * unpublished" and emit a clear error in each case.
 */
export async function getProductById(id: string): Promise<Product | null> {
  if (typeof id !== "string" || id.length === 0) return null;
  const all = await getCachedProducts();
  return all.find((p) => p.id === id) ?? null;
}

// Hardcoded fallback used when Cosmos is empty or unreachable. Real reviews
// are operator-curated in CC → Website → Reviews and live in the `reviews`
// container. See getReviews() below.
const FALLBACK_TESTIMONIALS: Testimonial[] = [
  {
    id: "1",
    name: "Sarah M.",
    location: "Manchester",
    text: "The 3D printed piece I ordered was exactly what I needed — perfect fit, great finish, and delivered fast. Abel clearly knows his craft inside and out.",
    rating: 5,
    product: "Custom 3D Printed Object",
  },
  {
    id: "2",
    name: "James K.",
    location: "Edinburgh",
    text: "The resin miniatures for my D&D campaign are incredible. The detail is insane — you can see individual scales on the dragon. Painting them was a joy.",
    rating: 5,
    product: "Custom Gaming Miniature",
  },
  {
    id: "3",
    name: "Priya D.",
    location: "London",
    text: "I've ordered from several personalised gift shops and Never Settle Saga is in a completely different league. The engraved agenda was beautiful and my team loved their branded sets.",
    rating: 5,
    product: "Personalised Laser Engraved Agenda",
  },
  {
    id: "4",
    name: "Tom R.",
    location: "Bristol",
    text: "We booked the kit party for my daughter's birthday and every kid had the best time. Everything was included, the instructions were clear, and the results were amazing.",
    rating: 5,
    product: "DIY Craft Kit",
  },
  {
    id: "5",
    name: "Emily W.",
    location: "Cardiff",
    text: "The resin figurine is a work of art. The detail at that scale is mind-blowing. Already planning my next order — this time painted!",
    rating: 5,
    product: "Resin Figurine",
  },
];

// Legacy export kept for any direct imports during migration. New code should
// call getReviews().
export const testimonials: Testimonial[] = FALLBACK_TESTIMONIALS;

interface CosmosReview {
  id: string;
  name: string;
  location?: string;
  text: string;
  rating?: number;
  product?: string;
  published?: boolean;
}

async function fetchReviewsFromCosmos(): Promise<Testimonial[]> {
  try {
    const container = await getContainer("reviews");
    const { resources } = await container.items
      .query<CosmosReview>(
        "SELECT * FROM c WHERE c.partitionKey = 'review' AND c.published = true ORDER BY c.date DESC",
      )
      .fetchAll();
    if (resources.length === 0) return [...FALLBACK_TESTIMONIALS];
    return resources.map((r) => ({
      id: r.id,
      name: r.name,
      location: r.location ?? "",
      text: r.text,
      rating: typeof r.rating === "number" ? r.rating : 5,
      product: r.product ?? "",
    }));
  } catch (err) {
    console.error("[data:fetchReviewsFromCosmos] failed — using fallback:", err);
    return [...FALLBACK_TESTIMONIALS];
  }
}

const getCachedReviews = unstable_cache(
  fetchReviewsFromCosmos,
  ["nss-reviews-v1"],
  { revalidate: 60, tags: ["reviews"] },
);

export async function getReviews(): Promise<Testimonial[]> {
  return getCachedReviews();
}

export const blogPosts: BlogPost[] = [
  {
    id: "1",
    title: "What Is a Lithophane? The Ancient Art Meeting Modern Tech",
    slug: "what-is-a-lithophane",
    excerpt: "Discover how a centuries-old technique is being reimagined with 3D printing to create stunning illuminated art pieces.",
    category: "Craft Stories",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=600&h=400&fit=crop",
    date: "2026-03-28",
    readTime: "5 min",
    author: "Abel",
  },
  {
    id: "2",
    title: "FDM vs Resin: Which 3D Printing Method Is Right for You?",
    slug: "fdm-vs-resin-printing",
    excerpt: "A practical guide to choosing between FDM and resin printing based on what you need — strength, detail, or cost.",
    category: "Workshop",
    image: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600&h=400&fit=crop",
    date: "2026-03-15",
    readTime: "6 min",
    author: "Abel",
  },
  {
    id: "3",
    title: "10 Personalised Gift Ideas That Actually Mean Something",
    slug: "personalised-gift-ideas",
    excerpt: "Forget generic gifts. Here are 10 ideas that show you truly know someone — and put real thought into it.",
    category: "Gift Guides",
    image: "https://images.unsplash.com/photo-1549465220-1a8b9238f067?w=600&h=400&fit=crop",
    date: "2026-02-20",
    readTime: "7 min",
    author: "Abel",
  },
  {
    id: "4",
    title: "How to Host the Perfect Craft Party with Our Kits",
    slug: "perfect-craft-party",
    excerpt: "Tips and tricks for throwing a creative party that your guests will actually remember. Spoiler: it's easier than you think.",
    category: "Gift Guides",
    image: "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=600&h=400&fit=crop",
    date: "2026-02-05",
    readTime: "5 min",
    author: "Abel",
  },
  {
    id: "5",
    title: "The Rise of Custom Miniatures in Tabletop Gaming",
    slug: "custom-miniatures-tabletop",
    excerpt: "Why more players are choosing custom-printed miniatures over off-the-shelf options — and how resin printing changed the game.",
    category: "Craft Stories",
    image: "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=600&h=400&fit=crop",
    date: "2026-01-18",
    readTime: "5 min",
    author: "Abel",
  },
  {
    id: "6",
    title: "From File to Finish: The Journey of a 3D Print",
    slug: "from-file-to-finish",
    excerpt: "Ever wondered what happens after you hit 'order'? Follow a product from digital design to your doorstep.",
    category: "Workshop",
    image: "https://images.unsplash.com/photo-1581092162384-8987c1d64718?w=600&h=400&fit=crop",
    date: "2026-01-02",
    readTime: "8 min",
    author: "Abel",
  },
];
